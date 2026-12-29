// 원형 경기장: 지도에는 납작한 고리로만 있다. 관람석을 안쪽은 낮고 바깥쪽은 높은 계단으로 세우고, 그 안 어디(층·출입구·무대 앞)에 사람이 있는지 셈한다. 높이는 크기로 어림한 것이다
import { distance } from './geo.js';
const STEPS = 6, AROUND = 72, box = r => { const x = r.map(p => p[0]), y = r.map(p => p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
const sizeOf = (r, k) => { const b = box(r); return [(b[2] - b[0]) * k, (b[3] - b[1]) * 110540]; };
/** 1이면 동그라미, 네모난 안뜰은 0.78 */ const round = (r, k) => { let A = 0, P = 0; for (let i = 1; i < r.length; i++) { const x = (r[i - 1][0] - r[0][0]) * k, y = (r[i - 1][1] - r[0][1]) * 110540, u = (r[i][0] - r[0][0]) * k, v = (r[i][1] - r[0][1]) * 110540; A += x * v - u * y; P += Math.hypot(u - x, v - y); } return P ? 2 * Math.PI * Math.abs(A) / P / P : 0; };
/** 안이 뚫린 큰 고리만. 건물이 지도 조각에서 잘렸으면 큰 쪽을 쓴다 → [{ c, k, H, rin[], rout[] }] */
export function arenas(features, from, far = 700) {
  const k = 111320 * Math.cos(from.lat * Math.PI / 180), out = [];
  for (const f of features) { const g = f.geometry, polys = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : []; for (const [o, ...holes] of polys) {
    const hole = holes.sort((a, b) => b.length - a.length)[0]; if (!hole || o.length < 8) continue; const [w, h] = sizeOf(o, k), [a, b] = sizeOf(hole, k); if (Math.min(w, h) < 100 || Math.min(a, b) < 45 || round(hole, k) < .8) continue; const q = box(hole), c = { lat: (q[1] + q[3]) / 2, lng: (q[0] + q[2]) / 2 }; if (distance(c, from) > far) continue;
    const ray = (ring, t) => { const dx = Math.sin(t), dy = Math.cos(t); let best = 0; for (let i = 1; i < ring.length; i++) { const ax = (ring[i - 1][0] - c.lng) * k, ay = (ring[i - 1][1] - c.lat) * 110540, ex = (ring[i][0] - ring[i - 1][0]) * k, ey = (ring[i][1] - ring[i - 1][1]) * 110540, d = dx * ey - dy * ex; if (Math.abs(d) < 1e-9) continue; const r = (ax * ey - ay * ex) / d, u = (ax * dy - ay * dx) / d; if (r > 0 && u >= 0 && u <= 1) best = Math.max(best, r); } return best; };
    const rin = [], rout = []; for (let i = 0; i < AROUND; i++) { const t = i / AROUND * Math.PI * 2; rin.push(ray(hole, t)); rout.push(ray(o, t)); } /* 야구장처럼 외야가 트인 곳은 가운데값으로 메운다 */ const mid = l => [...l].sort((x, y) => x - y)[l.length >> 1], mi = mid(rin), mo = mid(rout); for (let i = 0; i < AROUND; i++) { rin[i] ||= mi; if (rout[i] < rin[i] + 8) rout[i] = Math.max(rin[i] + 8, Math.min(mo, rin[i] + 25)); }
    const had = out.findIndex(x => distance(x.c, c) < 90), one = { c, k, size: Math.max(w, h), H: Math.round(Math.max(14, Math.min(32, Math.min(w, h) * .11))), rin, rout }; if (had < 0) out.push(one); else if (one.size > out[had].size) out[had] = one; } }
  return out.sort((a, b) => distance(a.c, from) - distance(b.c, from));
}
/** 방향 t(0=북, 시계방향)에서 안쪽(0)과 바깥쪽(1) 사이 v 자리. v<0이면 운동장 안(-1이 한가운데) */
export function seat(a, t, v) { const i = ((t / (Math.PI * 2) % 1 + 1) % 1) * AROUND, n = Math.floor(i), w = i - n, at = l => l[n % AROUND] * (1 - w) + l[(n + 1) % AROUND] * w, r = v < 0 ? at(a.rin) * (1 + v) : at(a.rin) + (at(a.rout) - at(a.rin)) * v; return { lat: a.c.lat + r * Math.cos(t) / 110540, lng: a.c.lng + r * Math.sin(t) / a.k }; }
/** 그 자리 관람석 바닥의 높이(m) */ export const deck = (a, v) => v < 0 || v > 1 ? 0 : 2 + (a.H - 2) * Math.floor(Math.min(.999, v) * STEPS) / STEPS;
/** 관람석 1·2·3층의 자리(v) */ export const TIER = [.18, .5, .84];
/** 계단 모양 관람석 → GeoJSON */
export function bowls(list) { const ring = (a, v) => { const l = []; for (let i = 0; i <= AROUND; i++) { const p = seat(a, i % AROUND / AROUND * Math.PI * 2, v); l.push([p.lng, p.lat]); } return l; }; return { type: 'FeatureCollection', features: list.flatMap(a => Array.from({ length: STEPS }, (_, i) => ({ type: 'Feature', properties: { top: 2 + (a.H - 2) * (i + (i ? 0 : .3)) / STEPS, color: ['#93c5fd', '#7fb4f5', '#a5b4fc', '#8f9df2', '#c4b5fd', '#a78bfa'][i] }, geometry: { type: 'Polygon', coordinates: [ring(a, (i + 1) / STEPS), ring(a, i / STEPS).reverse()] } }))) }; }
/** 콘서트처럼 세운다: 층마다 네 구역 순찰, 바깥 출입구 넷, 무대 앞과 운동장 둘레 → [{ n, lat, lng, way?, up?, z? }] */
export function staffing(a) {
  const out = [], Q = ['북', '동', '남', '서'], arc = (from, to, v, n = 7) => Array.from({ length: n }, (_, i) => seat(a, from + (to - from) * i / (n - 1), v)), back = l => [...l, ...l.slice(1, -1).reverse()], P = Math.PI;
  TIER.forEach((v, f) => Q.forEach((q, i) => { const m = i * P / 2, l = back(arc(m - .62, m + .62, v)); out.push({ n: `${q}쪽 관람석`, k: 'g', ...l[0], way: l, up: f + 1, z: deck(a, v) }); }));
  Q.forEach((q, i) => out.push({ n: `${q} 출입구`, k: 's', ...seat(a, i * P / 2 + .06, 1.05) }));
  out.push({ n: '무대 앞 1', k: 'g', ...seat(a, -.22, -.45) }, { n: '무대 앞 2', k: 'g', ...seat(a, .22, -.45) }); /* 밖에서 걸어 들어와 관람석으로 올라갔다가 나오는 사람 */ [0, 1, 2].forEach(i => { const t = i * P / 2 + P / 4, v = TIER[2 - i]; out.push({ n: `입장 ${i + 1}`, k: 'g', ...seat(a, t, v), up: 3 - i, z: deck(a, v), gate: seat(a, t, 1.5) }); }); const loop = arc(0, P * 2 * 11 / 12, -.12, 12); out.push({ n: '운동장 순찰', k: 's', ...loop[0], way: loop }); return out;
}
