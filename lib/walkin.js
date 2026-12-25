// 실내에서 내 위치: 지붕 아래에서는 GPS가 수십 미터씩 흔들린다. 그래서 걸음과 나침반으로 옮기고, GPS는 천천히 바로잡는 데만 쓴다
import { distance } from './geo.js';
const G = Math.PI / 180, M = 111195, NORTH = -8.5; // 우리나라에서는 나침반 북쪽이 진짜 북쪽보다 8.5도쯤 서쪽이다
const put = (p, x, y) => ({ lat: p.lat + y / M, lng: p.lng + x / (M * Math.cos(p.lat * G)) }), gap = (a, b) => [(b.lng - a.lng) * M * Math.cos(a.lat * G), (b.lat - a.lat) * M];
/** 휴대폰을 눕히거나 세워 들어도 앞쪽이 어디인지(진짜 북쪽에서 0~360). 모르면 null */
export function aheadOf(e, screen = 0) {
  if (Number.isFinite(e.webkitCompassHeading)) return (e.webkitCompassHeading + screen + NORTH + 360) % 360; if (!e.absolute || !Number.isFinite(e.alpha)) return null;
  const a = e.alpha * G, b = (e.beta ?? 0) * G, c = (e.gamma ?? 0) * G, tall = Math.abs(screen) % 180 === 0, x = (tall ? -Math.sin(a) * Math.cos(b) : 0) - (Math.cos(a) * Math.sin(c) + Math.sin(a) * Math.sin(b) * Math.cos(c)), y = (tall ? Math.cos(a) * Math.cos(b) : 0) - (Math.sin(a) * Math.sin(c) - Math.cos(a) * Math.sin(b) * Math.cos(c));
  if (!tall) return (360 - e.alpha + screen + NORTH + 720) % 360; return Math.hypot(x, y) < .15 ? null : (Math.atan2(x, y) / G + NORTH + 360) % 360;
}
/** 걸음 세기. feed(흔들림의 크기, 때) → 이번에 센 걸음의 길이(미터)들. 한두 번 흔든 것은 걸음이 아니다 */
export function stepper() {
  let g = null, s = 0, top = 0, low = 0, up = false, last = 0, was = 0, wait = [];
  return { feed(mag, t) { if (!Number.isFinite(mag)) return []; if (g === null || t - was > 1000) { g = mag; s = 0; up = false; wait = []; } const dt = Math.min(.1, Math.max(.001, (t - was) / 1000)); was = t; g += (mag - g) * Math.min(1, dt / .9); s += (mag - g - s) * Math.min(1, dt / .045);
    if (!up) { low = Math.min(low, s); if (s > .75) { up = true; top = s; } return []; } top = Math.max(top, s); if (s > 0) return []; up = false; const size = top - low, every = t - last; low = 0; if (every < 270) return []; last = t; if (size > 28) { wait = []; return []; }
    const len = Math.min(.85, Math.max(.45, .46 * size ** .25)); if (every > 1300) { wait = [len]; return []; } if (wait === null) return [len]; wait.push(len); /* 손에 든 채 만지작거린 것을 걸음으로 세지 않는다 */ if (wait.length < 5) return []; const out = wait; wait = null; return out; } };
}
/** 실내에서의 자리. gps(): 위성 신호, step(): 한 걸음, anchor(): 손으로 지정. 쓸 때가 아니면 null을 돌려준다(바깥과 차는 원래 방식) */
export function walkIn() {
  let pos = null, v = 0, off = null, held = 0, stepAt = 0, seen = 0, from = 0, last = 0, odd = 0, raw = null, home = null, quick = 0, bias = 0, sx = 0, sy = 0, path = [], inside = false;
  const clear = () => { pos = null; off = null; home = null; held = odd = quick = 0; path = []; }, sensed = t => t - seen < 2000, out = () => ({ lat: pos.lat, lng: pos.lng, accuracy: Math.round(Math.sqrt(v)) });
  /** 나침반이 틀어졌거나 휴대폰을 비스듬히 들었는지: 걸음으로 간 쪽과 신호로 간 쪽을 견줘 천천히 바로잡는다 */
  function learn(p, acc, t) { path = [...path.filter(q => t - q.t < 90000), { t, x: sx, y: sy, lat: p.lat, lng: p.lng, acc }]; if (acc > 30) return; const need = inside ? Math.max(40, acc * 2.2) : Math.max(18, acc * 2.2), a = path.findLast(q => Math.hypot(sx - q.x, sy - q.y) > need && q.acc <= 30); if (!a) return; const [gx, gy] = gap(a, p), px = sx - a.x, py = sy - a.y, far = Math.hypot(gx, gy), mine = Math.hypot(px, py); if (far < mine * .55 || far > mine * 1.9) return; let d = (Math.atan2(gx, gy) - Math.atan2(px, py)) / G - bias; d = ((d % 360) + 540) % 360 - 180; bias += d * (inside ? .03 : acc <= 12 ? .22 : .07); }
  return { get bias() { return bias; }, get on() { return !!pos; }, get held() { return !!home; }, /** 걸음을 느끼는 기기가 4초 넘게 서 있다 */ still: t => sensed(t) && t - stepAt > 4000, /** 걸음을 느낄 수 있는 기기인지, 마지막 걸음의 때 */ sensing: t => t - seen < 60000, get stepped() { return stepAt; }, alive(t) { seen = t; }, clear,
    /** 여기가 진짜 내 자리다. 그때 신호가 얼마나 빗나갔는지 외워서 뒤에도 그만큼 바로잡는다 */
    anchor(p, t) { pos = home = { lat: p.lat, lng: p.lng }; v = 4; held = from = last = t; odd = 0; off = raw && t - raw.t < 20000 && distance(raw, p) < 250 ? gap(raw, p) : null; return out(); },
    gps(p, t, indoor) {
      const acc = Math.max(5, p.accuracy ?? 50); /* 빠르기를 안 알려 주는 기기: 정확한 신호가 세 번 이어 빨리 옮겨 갔으면 차다 */ { const s = (t - (raw?.t ?? t)) / 1000; if (s > .4) quick = p.speed == null && acc < 20 && s < 10 && distance(raw, p) / s > 4 ? quick + 1 : 0; } raw = { lat: p.lat, lng: p.lng, t }; /* 차를 탔거나 건물에서 멀리 나왔다 */ if (!home || p.speed > 3 && acc < 40 || quick >= 3 || !indoor && acc <= 15 && (t - held > 60000 || distance(home, p) > 60) || t - last > 6e5) { clear(); return null; } inside = indoor; learn(p, acc, t);
      const dt = Math.min(5, (t - last) / 1000); last = t; const at = off ? put(p, ...off) : p, d = distance(pos, at), R = (indoor ? Math.max(acc, 10) * 2.4 : Math.max(acc, 6) * 1.3) ** 2, still = sensed(t) && t - stepAt > 2500;
      /* 신호가 15초 넘게 줄곧 먼 곳이면 신호가 맞다. 지정한 것을 풀고 신호대로 돌아간다 */ if (d > Math.max(35, acc * 2)) { odd ||= t; if (t - odd > 15000) { clear(); return null; } } else odd = 0;
      if (!sensed(t)) v += dt * 1.6; if (still) return out(); const k = v / (v + R), [x, y] = gap(pos, at); pos = put(pos, x * k, y * k); v = Math.max(3, v * (1 - k)); return out();
    },
    step(len, deg, t) { stepAt = seen = t; if (!pos || !Number.isFinite(deg)) return null; sx += Math.sin(deg * G) * len; sy += Math.cos(deg * G) * len; const go = (deg + bias) * G; pos = put(pos, Math.sin(go) * len, Math.cos(go) * len); v += .35; return out(); } };
}
/** 서 있는 동안의 신호를 모아 가운데를 잡는다. 신호가 흔들려도 혼자 돌아다니지 않고, 오래 서 있을수록 맞아 간다 */
export function settle() {
  let n = 0, la = 0, lo = 0, near = []; return { reset() { n = la = lo = 0; near = []; }, take(raw, now) { const w = 1 / Math.max(5, raw.accuracy ?? 50) ** 2; if (!n) { n = 3 * w; la = now.lat * n; lo = now.lng * n; } near = [...near.slice(-4), raw]; const mid = { lat: la / n, lng: lo / n }, last = { lat: near.reduce((a, q) => a + q.lat, 0) / near.length, lng: near.reduce((a, q) => a + q.lng, 0) / near.length };
    /* 다섯 번 줄곧 먼 곳을 가리키면 옮겨 간 것이다 */ if (near.length === 5 && near.every(q => distance(q, mid) > Math.max(20, (raw.accuracy ?? 50) * 1.3))) { n = 5 * w; la = last.lat * n; lo = last.lng * n; return { ...last, accuracy: raw.accuracy }; } la += raw.lat * w; lo += raw.lng * w; n += w; const top = 60 * w; if (n > top) { la *= top / n; lo *= top / n; n = top; } return { lat: la / n, lng: lo / n, accuracy: raw.accuracy }; } };
}
