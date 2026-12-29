// 건물 몇 층에 있는지: 야외 지도에서 사람을 그 층 높이만큼 띄우고, 건물에 그 층을 띠로 두른다. 층은 휴대폰이 알 수 없어서 본인이 고른다
import { distance } from './geo.js';
export const STORY = 3.3, TOP = 130, LOW = -9; /** 한 층 높이(m) · 고를 수 있는 가장 높은 층과 낮은 층 */
export const okFloor = f => Number.isInteger(f) && f !== 0 && f >= LOW && f <= TOP;
export const floorText = f => !okFloor(f) ? '' : f < 0 ? `지하 ${-f}층` : `${f}층`;
/** 지도 자료의 높이로 짐작한 층수 */ export const storeysOf = h => Math.max(1, Math.round(h / STORY));
/** 그 층의 바닥과 천장 높이. 지하는 땅바닥에 얇게 */ export const slab = f => f > 0 ? [(f - 1) * STORY, f * STORY] : [0, .6];
/** 화면에서 얼마나 위로 올릴지(px). 눕힌 만큼(pitch) 높이가 보인다 */
export const lift = (f, { zoom, lat, pitch }) => f > 1 ? Math.round((f - 1) * STORY * 512 * 2 ** zoom / (40075016.7 * Math.cos(lat * Math.PI / 180)) * Math.sin(pitch * Math.PI / 180)) : 0;
const ringsOf = g => g?.type === 'Polygon' ? [g.coordinates[0]] : g?.type === 'MultiPolygon' ? g.coordinates.map(p => p[0]) : [];
const within = (r, x, y) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
/** 그 자리의 건물. 실내에서는 위치가 조금 밀리므로 near 미터 안의 가장 가까운 것도 본다 → { ring, h } | null */
export function houseAt(features, p, near = 18, low = false) { /* low: 겹친 건물이면 낮은 쪽 */
  const kx = 111320 * Math.cos(p.lat * Math.PI / 180), ky = 110540; let best = null;
  for (const f of features) { const h = Number(f.properties?.h ?? f.properties?.render_height) || STORY; for (const r of ringsOf(f.geometry)) { if (r.length < 4) continue; let d = Infinity; if (within(r, p.lng, p.lat)) d = 0; else for (let i = 1; i < r.length; i++) { const ax = (r[i - 1][0] - p.lng) * kx, ay = (r[i - 1][1] - p.lat) * ky, bx = (r[i][0] - p.lng) * kx, by = (r[i][1] - p.lat) * ky, l = (bx - ax) ** 2 + (by - ay) ** 2, t = l ? Math.max(0, Math.min(1, -(ax * (bx - ax) + ay * (by - ay)) / l)) : 0; d = Math.min(d, Math.hypot(ax + t * (bx - ax), ay + t * (by - ay))); } if (d <= near && (!best || d < best.d || d === best.d && (low ? h < best.h : h > best.h))) best = { ring: r, h, d }; } }
  return best;
}
/** 벽보다 조금 바깥으로 두른다(미터). 그래야 건물에 묻히지 않는다 */
export function wider(ring, m) { const n = ring.length - 1, cx = ring.slice(0, n).reduce((s, p) => s + p[0], 0) / n, cy = ring.slice(0, n).reduce((s, p) => s + p[1], 0) / n, kx = 111320 * Math.cos(cy * Math.PI / 180), ky = 110540; return ring.map(([x, y]) => { const dx = (x - cx) * kx, dy = (y - cy) * ky, d = Math.hypot(dx, dy) || 1, k = (d + m) / d; return [cx + dx * k / kx, cy + dy * k / ky]; }); }
/** 건물을 못 찾으면 그 자리에 작은 네모를 세운다 */ export function boxAt(p, half = 7) { const x = half / (111320 * Math.cos(p.lat * Math.PI / 180)), y = half / 110540; return [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, b]) => [p.lng + a * x, p.lat + b * y]); }
/** 띠들. list: [{ f, color, house, pos }] → GeoJSON. 층이 건물보다 높으면 위로 이어지는 옅은 벽을 함께 */
export function belts(list, glass = false) {
  const out = [], add = (ring, base, top, color, kind) => out.push({ type: 'Feature', properties: { base, top, color, kind }, geometry: { type: 'Polygon', coordinates: [ring] } });
  const seen = new Set(), plate = (ring, z, color, t) => out.push({ type: 'Feature', properties: { base: z, top: z + t, color, kind: 'plate' }, geometry: { type: 'Polygon', coordinates: [ring] } });
  for (const { f, color, house, pos } of list) { if (!okFloor(f)) continue; const [a, b] = slab(f), r = house?.ring ?? boxAt(pos), h = house?.h ?? 0; if (b > h + .5) add(wider(r, .2), h, b, '#9aa7bd', 'ghost'); if (!glass) { add(wider(r, 1.2), a, b, color, 'belt'); continue; } /* 투명한 건물: 안에 층 바닥을 그리고, 사람이 있는 층은 색 바닥과 옅은 벽으로 */ const inn = wider(r, -.4), key = r[0].join(); if (house && !seen.has(key)) { seen.add(key); for (let k = 1; k * STORY < h - 1; k++) plate(inn, k * STORY, '#8fa1bd', .15); } plate(inn, a + .2, color, .35); add(wider(r, .5), a, b, color, 'haze'); }
  return { type: 'FeatureCollection', features: out };
}
/** 고른 자리에서 이만큼 멀어지면 건물을 나온 것으로 본다 */ export const LEFT = 120; export const gone = (from, now) => !!from && !!now && distance(from, now) > LEFT;
/** 건물 안쪽의 한 점 */
export function insideOf(ring) { const n = ring.length - 1, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c = ring.slice(0, n).reduce((o, p) => [o[0] + p[0] / n, o[1] + p[1] / n], [0, 0]); for (const q of [c, ...ring.slice(0, n).flatMap((a, i) => [2, 3, Math.floor(n / 2)].map(k => mid(a, ring[(i + k) % n])))]) if (within(ring, q[0], q[1])) return { lat: q[1], lng: q[0] }; return { lat: c[1], lng: c[0] }; }
/** 가까운 높은 건물들. min: 가장 낮은 높이(m), 서로 gap 미터 넘게 떨어진 것 → [{ ring, h, at, top }] */
export function talls(features, from, { min = 24, most = 6, gap = 45, far = 1500 } = {}) { const l = []; for (const f of features) { const h = Number(f.properties?.h ?? f.properties?.render_height) || 0; if (h < min) continue; for (const r of ringsOf(f.geometry)) if (r.length > 3) { const at = insideOf(r); l.push({ ring: r, h, at, d: distance(at, from), top: Math.max(1, Math.floor(h / STORY)) }); } } const out = []; for (const b of l.filter(b => b.d <= far).sort((a, b) => a.d - b.d)) { if (out.some(o => distance(o.at, b.at) < gap)) continue; out.push(b); if (out.length >= most) break; } return out; }
/** 화면에서 벽을 눌렀을 때 그 건물의 그 층. at(px): 그만큼 아래 화면 자리의 땅 · up(f, 자리): 그 층이 올라가는 px → { lat, lng, f } | null
    앞벽을 눌렀다고 보고, 건물 안에 드는 가장 높은 층(가장 앞쪽)을 고른다. 땅바닥이 아니라 건물 안에 두므로 지도를 돌려도 빠지지 않는다 */
export function wallAt(ring, h, at, up) {
  const top = Math.max(1, Math.floor(h / STORY + .3)); let hit = null; for (let f = 1; f <= top; f++) { let q = at(0), n = 0; /* 높이만큼 내려간 땅. 자리마다 배율이 달라 두 번 맞춘다 */ for (let i = 0; i < 3; i++) { n = up(f, q); q = at(n); } if (within(ring, q.lng, q.lat)) hit = { lat: q.lat, lng: q.lng, f }; }
  if (!hit) return null; /* 벽에 붙지 않게 안쪽으로 조금 */ const c = insideOf(ring), d = distance(c, hit), k = d > 1 ? Math.min(.5, 4 / d) : 0, q = { lat: hit.lat + (c.lat - hit.lat) * k, lng: hit.lng + (c.lng - hit.lng) * k }; return within(ring, q.lng, q.lat) ? { ...q, f: hit.f, top } : { ...hit, top };
}
/** 그 자리에서 f층이 화면 위로 올라가는 px. 멀리 있는 것은 작게(원근) */
export function rise(map, p, f, z = null) { const tall = z ?? (f - 1) * STORY; if (!(tall > 0)) return 0; const b = map.getBearing() * Math.PI / 180, m = 20, a = map.project([p.lng, p.lat]), c = map.project([p.lng + m * Math.cos(b) / (111320 * Math.cos(p.lat * Math.PI / 180)), p.lat - m * Math.sin(b) / 110540]), s = Math.hypot(c.x - a.x, c.y - a.y) / m; return Math.round(tall * s * Math.sin(map.getPitch() * Math.PI / 180)); }
