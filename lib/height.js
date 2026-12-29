// 휴대폰이 알려 주는 높이로 건물 몇 층인지 어림한다. 휴대폰 높이는 몇 층씩 틀릴 수 있어서 "약 몇 층"이고, 사람이 고치면 그것이 맞다
import { STORY, storeysOf, okFloor } from './tall.js';
import { distance } from './geo.js';
/** 안드로이드가 주는 높이(타원체)와 바다 높이의 차이(m). 우리나라에서만 맞는 어림 */ export const geoid = p => 23.2 + 1.9 * (p.lng - 127) - .6 * (p.lat - 37.5);
/** 땅 높이 그림(무료 공개 자료)의 한 점 → m */ export const metresOf = (r, g, b) => r * 256 + g + b / 256 - 32768;
const Z = 12; /** 땅 높이 그림에서 이 자리: 칸 번호와 그 안의 점 */
export function cellAt(p) { const n = 2 ** Z, x = (p.lng + 180) / 360 * n, s = Math.sin(p.lat * Math.PI / 180), y = (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n; return { z: Z, x: Math.floor(x), y: Math.floor(y), px: Math.floor(x % 1 * 256), py: Math.floor(y % 1 * 256) }; }
const mid = l => l.slice().sort((a, b) => a - b)[l.length >> 1];
/** 길에 있을 때의 높이를 외워 둔다. 같은 휴대폰끼리 견주면 기계마다 다른 것이 지워진다(이 기기 밖으로 나가지 않는다) */
export function street() { let l = []; return { feed(alt, acc, p, t) { if (!Number.isFinite(alt) || !(acc <= 15)) return; l.push({ alt, lat: p.lat, lng: p.lng, t }); if (l.length > 60) l.shift(); }, at(p, t) { const near = l.filter(q => t - q.t < 72e5 && distance(q, p) < 200).map(q => q.alt); return near.length >= 4 ? mid(near) : null; } }; }
/** 높이 신호 → 층. ground: 그 신호와 같은 잣대의 땅 높이, h: 건물 높이(m) → { f, off(층 오차) } | null */
export function guesser() {
  let l = [], key = ''; return { clear() { l = []; }, feed(alt, acc, ground, h, id, t) {
    if (id !== key) { key = id; l = []; } if (!Number.isFinite(alt) || !(acc <= 10) /* 높이 신호가 10m 넘게 틀리면 층을 어림하지 않는다(1층이 16층으로 나왔다) */ || ground == null) return null; l.push({ alt, acc, t }); l = l.filter(q => t - q.t < 60000).slice(-15); if (l.length < 4) return null;
    const z = mid(l.map(q => q.alt)) - ground - 1.2, f = Math.min(storeysOf(h) + 1, Math.floor(z / STORY) + 1); return z < 6 || !okFloor(f) ? null : { f, off: Math.max(1, Math.round(mid(l.map(q => q.acc)) / STORY)) };
  } };
}
