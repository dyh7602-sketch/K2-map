import { distance, distanceText } from './geo.js';
import { t, kindName } from './i18n.js';

const DRIVE = 20 / 3.6, SLOW = 10 / 3.6, STOP_WAIT = 180000, AGAIN = 1800000;

/** 시속 20km가 넘으면 운전. 신호 대기로 멈춘 것과 구분하려고 느려진 지 3분이 지나야 걷기로 바꾼다 */
export function nextMode(prev, speed, now) {
  if (speed >= DRIVE) return { mode: 'drive', slowSince: null };
  if (prev?.mode !== 'drive') return { mode: 'walk', slowSince: null };
  if (speed > SLOW) return { mode: 'drive', slowSince: null };
  const since = prev.slowSince ?? now;
  return now - since >= STOP_WAIT ? { mode: 'walk', slowSince: null } : { mode: 'drive', slowSince: since };
}
/** 알릴 거리: 걷기 150m, 운전은 15초 앞(300m~1km) */
export const alertDistance = (mode, speed) => mode === 'walk' ? 150 : Math.min(1000, Math.max(300, speed * 15));

const CELL = .02, cell = v => Math.floor(v / CELL);
/** 전국 자료를 구역으로 나눠 가까운 곳만 뒤진다 */
export function spotIndex(spots) {
  const grid = new Map();
  for (const s of spots) { const k = `${cell(s.lat)},${cell(s.lng)}`; (grid.get(k) ?? grid.set(k, []).get(k)).push(s); }
  return (here, meters) => {
    const out = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++)
      for (const s of grid.get(`${cell(here.lat) + i},${cell(here.lng) + j}`) ?? []) { const m = distance(here, s); if (m <= meters) out.push({ ...s, meters: m, spot: s }); }
    return out.sort((a, b) => a.meters - b.meters);
  };
}
const bearing = (a, b) => Math.atan2((b.lng - a.lng) * Math.cos(a.lat * Math.PI / 180), b.lat - a.lat) * 180 / Math.PI;
const apart = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);

export function createWatcher(spots) {
  const near = spotIndex(spots), told = new Map();
  let mode = null, last = null, course = null;
  return {
    get mode() { return mode?.mode ?? 'walk'; },
    /** 새 위치를 넣으면 지금 알려야 할 곳(많아야 하나)을 돌려준다 */
    move(here, now) {
      if (here.accuracy > 100) return [];
      const step = last ? distance(last, here) : 0;
      const speed = Number.isFinite(here.speed) && here.speed >= 0 ? here.speed : last && now > last.at ? step / ((now - last.at) / 1000) : 0;
      if (last && step >= 8) course = bearing(last, here);
      if (!last || step >= 8) last = { lat: here.lat, lng: here.lng, at: now };
      mode = nextMode(mode, speed, now);
      const driving = mode.mode === 'drive';
      if (driving && course === null) return [];
      const hit = near(here, alertDistance(mode.mode, speed)).find(s =>
        (driving ? apart(bearing(here, s), course) < 40 : s.walk) && !(now - told.get(s.spot) < AGAIN));
      if (!hit) return [];
      told.set(hit.spot, now);
      return [hit];
    },
  };
}

export function alertText({ meters, kind, name, year, count, deaths }) {
  const far = distanceText(meters), k = kindName(kind);
  const spoken = far.endsWith('km') ? t('kilometers', { n: far.slice(0, -2) }) : /\dm$/.test(far) ? t('meters', { n: far.slice(0, -1) }) : far;
  return {
    title: t('alertTitle', { far, kind: k }),
    detail: t('alertDetail', { name, year, count }) + (deaths ? t('deaths', { n: deaths }) : ''),
    speech: t('alertSpeech', { far: spoken, kind: k }),
  };
}
