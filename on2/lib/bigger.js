// 고른 건물만 크게: 지도는 그대로 두고 건물(층 바닥, 벽, 안에 있는 사람)만 가운데를 중심으로 키운다. 지하는 건물 아래에 칸으로 그린다
import { STORY, rise } from './tall.js';
export const MOST = 5;
/** 건물 가운데(둘레 상자의 가운데) */ export const middle = r => { const x = r.map(q => q[0]), y = r.map(q => q[1]); return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2]; };
export const growPt = ([x, y], [cx, cy], k) => [cx + (x - cx) * k, cy + (y - cy) * k];
const deep = (q, c, k) => typeof q[0] === 'number' ? growPt(q, c, k) : q.map(v => deep(v, c, k));
/** GeoJSON의 자리와 높이를 k배로 */
export function growAll(shape, c, k) { return k === 1 ? shape : { ...shape, features: shape.features.map(f => ({ ...f, properties: { ...f.properties, ...(f.properties.base != null && { base: f.properties.base * k }), ...(f.properties.top != null && { top: f.properties.top * k }) }, geometry: { ...f.geometry, coordinates: deep(f.geometry.coordinates, c, k) } })) }; }
/** 지하 한 층이 화면에서 내려가는 px. 진짜 높이는 너무 얇아서 알아볼 만큼은 준다 */ export const cellStep = (map, p, k = 1) => Math.max(20, rise(map, p, 2) * k);
/** 사람 그림을 옮길 px → [x, y]. home: 그 사람이 든 건물이 키운 건물이면 { c, k } */
export function shift(map, p, f, home = null) {
  let q = p, dx = 0, dy = 0; const k = home?.k ?? 1; if (k !== 1) { const g = growPt([p.lng, p.lat], home.c, k), a = map.project([p.lng, p.lat]), b = map.project(g); q = { lng: g[0], lat: g[1] }; dx = Math.round(b.x - a.x); dy = Math.round(b.y - a.y); }
  return [dx, dy, f > 0 ? rise(map, q, f, (f - 1) * STORY * k) : f < 0 ? Math.round(f * cellStep(map, q, k)) : 0];
}
/** 지하 칸 그림. list: [{ ring(화면에 보이는 크기), f, k }] → SVG 속 */
export function cellar(map, list) {
  const by = new Map(); for (const x of list) if (x.f < 0) { const key = x.ring[0].join(), o = by.get(key) ?? { ...x, low: 0, on: new Set() }; o.low = Math.min(o.low, x.f); o.on.add(x.f); by.set(key, o); }
  let out = ''; const n = v => v.toFixed(1); for (const { ring, k, low, on } of by.values()) {
    const c = middle(ring), step = cellStep(map, { lng: c[0], lat: c[1] }, k), l = ring.map(q => map.project(q)), path = up => `M${l.map(q => `${n(q.x)} ${n(q.y + up)}`).join('L')}Z`, h = -low * step;
    out += `<path d="${l.slice(1).map((b, i) => { const a = l[i]; return `M${n(a.x)} ${n(a.y)}L${n(b.x)} ${n(b.y)}L${n(b.x)} ${n(b.y + h)}L${n(a.x)} ${n(a.y + h)}Z`; }).join('')}" fill="#334155" fill-opacity=".1"/>`;
    for (let f = -1; f >= low; f--) out += `<path d="${path(-f * step)}" fill="${on.has(f) ? '#f59e0b' : '#64748b'}" fill-opacity="${on.has(f) ? .5 : .16}" stroke="#334155" stroke-width="1.5" stroke-dasharray="5 4"/>`;
    const left = l.reduce((a, b) => b.x < a.x ? b : a), right = l.reduce((a, b) => b.x > a.x ? b : a); for (const q of [left, right]) out += `<path d="M${n(q.x)} ${n(q.y)}v${n(h)}" stroke="#334155" stroke-width="2" stroke-dasharray="5 4"/>`;
    for (const f of on) out += `<text x="${n(right.x + 6)}" y="${n(right.y - f * step + 4)}">지하 ${-f}층</text>`;
  } return out;
}
