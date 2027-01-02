// 건물 하나만 골라 보기: 고른 건물은 층 바닥까지 비쳐 보이고, 둘레는 아주 흐리게. 상황실이 고르면 근무자 지도에도 함께 간다(site.one)
import { houseAt, insideOf, okFloor, storeysOf, wider } from './tall.js'; import { holdIn, metres, shapeOf } from './floorcut.js';
const KY = 110540, kx = lat => 111320 * Math.cos(lat * Math.PI / 180);
/** 누른 자리의 건물. shown: 화면에 그려진 것(맨 앞부터), all: 자료 전체(타일에 잘리지 않은 것을 고르려고) → { r, h } | null */
export function pickHouse(shown, all, p) {
  let hit = null; for (const f of shown) if (hit = houseAt([f], p, 250)) break; hit ??= houseAt(all, p, 12); if (!hit) return null;
  const at = insideOf(hit.ring), full = all.map(f => houseAt([f], at, 0)).filter(Boolean).sort((a, b) => size(b.ring).area - size(a.ring).area)[0], best = full && size(full.ring).area > size(hit.ring).area ? full : hit;
  return { r: best.ring.map(q => q.map(n => +n.toFixed(6))), h: Math.round(Math.max(hit.h, best.h) * 10) / 10 };
}
/** 가장 긴 벽에 맞춘 가로·세로(m)와 바닥 넓이 */
export function size(ring) {
  const k = kx(ring[0][1]), l = ring.map(([x, y]) => [(x - ring[0][0]) * k, (y - ring[0][1]) * KY]); let far = 0, a = 0, area = 0;
  for (let i = 1; i < l.length; i++) { const dx = l[i][0] - l[i - 1][0], dy = l[i][1] - l[i - 1][1], d = Math.hypot(dx, dy); if (d > far) { far = d; a = Math.atan2(dy, dx); } area += l[i - 1][0] * l[i][1] - l[i][0] * l[i - 1][1]; }
  const u = l.map(([x, y]) => x * Math.cos(a) + y * Math.sin(a)), v = l.map(([x, y]) => y * Math.cos(a) - x * Math.sin(a)), span = q => Math.max(...q) - Math.min(...q), s = [span(u), span(v)].sort((m, n) => n - m);
  return { w: Math.round(s[0]), d: Math.round(s[1]), area: Math.abs(area) / 2 };
}
/** 지도 자료의 높이로 짐작한 층수 */ export const storeys = storeysOf;
export const oneText = o => { const s = size(o.r); return `${storeys(o.h)}층쯤 · 높이 ${Math.round(o.h)}m · ${s.w}×${s.d}m`; };
/** 이 자리가 고른 건물 안인가(벽에서 near m까지) */ export const inOne = (o, p, near = 3) => !!p && !!houseAt([{ properties: {}, geometry: { type: 'Polygon', coordinates: [o.r] } }], p, near);
/** 상황실이 고른 건물에서 이만큼 안이면, 층을 고른 근무자는 그 건물 안에 있는 것으로 본다. 건물 안에서는 신호가 바깥에 찍힌다 (사용자 말, 2027-01-02) */ export const NEAR = 120;
/** 고른 건물 안으로 들인 자리. 이미 안이거나, 층을 안 골랐거나, 너무 멀면 null */
export function seatIn(o, p) { if (!o || o.flat || !p || !okFloor(p.f) || inOne(o, p, 0) || !inOne(o, p, NEAR)) return null; const s = shapeOf(o.r), q = holdIn(s.ring, metres(s, p)); return { ...p, lat: s.lat + q.y / KY, lng: s.lng + q.x / kx(s.lat) }; }
/** 지도에 그릴 것: 층 바닥, 비치는 벽, 땅 둘레, 건물 안 가게와 장소 이름 */
export function oneShape(o, spots = []) {
  /* 행사장으로 그린 범위(flat): 범위 밖을 덮는 옅은 막과 둘레 선만 */ if (o.flat) return { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { part: 'mask' }, geometry: { type: 'Polygon', coordinates: [[[-179, -80], [179, -80], [179, 80], [-179, 80], [-179, -80]], o.r] } }, { type: 'Feature', properties: { part: 'edge' }, geometry: { type: 'LineString', coordinates: o.r } }] };
  const poly = (ring, properties) => ({ type: 'Feature', properties, geometry: { type: 'Polygon', coordinates: [ring] } }), inn = wider(o.r, -.3), n = storeys(o.h), step = o.h / n;
  return { type: 'FeatureCollection', features: [...Array.from({ length: n }, (_, i) => poly(inn, { part: 'plate', base: i * step, top: i * step + .25, color: i ? '#5b8def' : '#f59e0b' })), poly(o.r, { part: 'wall', base: 0, top: o.h }), { type: 'Feature', properties: { part: 'edge' }, geometry: { type: 'LineString', coordinates: o.r } },
    ...spots.filter(s => inOne(o, s)).slice(0, 40).map(s => ({ type: 'Feature', properties: { part: 'name', name: s.name }, geometry: { type: 'Point', coordinates: [s.lng, s.lat] } }))] };
}
export const boundsOf = r => [[Math.min(...r.map(p => p[0])), Math.min(...r.map(p => p[1]))], [Math.max(...r.map(p => p[0])), Math.max(...r.map(p => p[1]))]];
/** 끌어서 그린 원·네모 → 둘레 점들. a: 누른 화면 자리, b: 놓은 자리, at(px,px): 그 화면 자리의 땅. 화면에서 본 모양 그대로 */
export function dragRing(kind, a, b, at) { if (kind === 'rect') return [[a.x, a.y], [b.x, a.y], [b.x, b.y], [a.x, b.y]].map(q => at(...q)); const c = at(a.x, a.y), e = at(b.x, b.y), k = kx(c.lat), r = Math.hypot((e.lng - c.lng) * k, (e.lat - c.lat) * KY); return Array.from({ length: 40 }, (_, i) => { const w = i / 20 * Math.PI; return { lng: c.lng + r * Math.cos(w) / k, lat: c.lat + r * Math.sin(w) / KY }; }); }
/** 그린 범위의 모서리들 → 둘레를 흐리게 할 범위(닫힌 고리) */
export function flatOf(points) { const r = points.map(p => [+p.lng.toFixed(6), +p.lat.toFixed(6)]); if (r[0].join() !== r.at(-1).join()) r.push([...r[0]]); return { r, h: 0, flat: 1 }; }
