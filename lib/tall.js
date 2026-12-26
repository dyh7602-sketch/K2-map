// 건물 몇 층에 있는지: 야외 지도에서 사람을 그 층 높이만큼 띄우고, 건물에 그 층을 띠로 두른다. 층은 휴대폰이 알 수 없어서 본인이 고른다
import { distance } from './geo.js';
export const STORY = 3.3, TOP = 130, LOW = -9; /** 한 층 높이(m) · 고를 수 있는 가장 높은 층과 낮은 층 */
export const okFloor = f => Number.isInteger(f) && f !== 0 && f >= LOW && f <= TOP;
export const floorText = f => !okFloor(f) ? '' : f < 0 ? `지하 ${-f}층` : `${f}층`;
/** 그 층의 바닥과 천장 높이. 지하는 땅바닥에 얇게 */ export const slab = f => f > 0 ? [(f - 1) * STORY, f * STORY] : [0, .6];
/** 화면에서 얼마나 위로 올릴지(px). 눕힌 만큼(pitch) 높이가 보인다 */
export const lift = (f, { zoom, lat, pitch }) => f > 1 ? Math.round((f - 1) * STORY * 512 * 2 ** zoom / (40075016.7 * Math.cos(lat * Math.PI / 180)) * Math.sin(pitch * Math.PI / 180)) : 0;
const ringsOf = g => g?.type === 'Polygon' ? [g.coordinates[0]] : g?.type === 'MultiPolygon' ? g.coordinates.map(p => p[0]) : [];
const within = (r, x, y) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
/** 그 자리의 건물. 실내에서는 위치가 조금 밀리므로 near 미터 안의 가장 가까운 것도 본다 → { ring, h } | null */
export function houseAt(features, p, near = 18) {
  const kx = 111320 * Math.cos(p.lat * Math.PI / 180), ky = 110540; let best = null;
  for (const f of features) { const h = Number(f.properties?.h ?? f.properties?.render_height) || STORY; for (const r of ringsOf(f.geometry)) { if (r.length < 4) continue; let d = Infinity; if (within(r, p.lng, p.lat)) d = 0; else for (let i = 1; i < r.length; i++) { const ax = (r[i - 1][0] - p.lng) * kx, ay = (r[i - 1][1] - p.lat) * ky, bx = (r[i][0] - p.lng) * kx, by = (r[i][1] - p.lat) * ky, l = (bx - ax) ** 2 + (by - ay) ** 2, t = l ? Math.max(0, Math.min(1, -(ax * (bx - ax) + ay * (by - ay)) / l)) : 0; d = Math.min(d, Math.hypot(ax + t * (bx - ax), ay + t * (by - ay))); } if (d <= near && (!best || d < best.d || d === best.d && h > best.h)) best = { ring: r, h, d }; } }
  return best;
}
/** 벽보다 조금 바깥으로 두른다(미터). 그래야 건물에 묻히지 않는다 */
export function wider(ring, m) { const n = ring.length - 1, cx = ring.slice(0, n).reduce((s, p) => s + p[0], 0) / n, cy = ring.slice(0, n).reduce((s, p) => s + p[1], 0) / n, kx = 111320 * Math.cos(cy * Math.PI / 180), ky = 110540; return ring.map(([x, y]) => { const dx = (x - cx) * kx, dy = (y - cy) * ky, d = Math.hypot(dx, dy) || 1, k = (d + m) / d; return [cx + dx * k / kx, cy + dy * k / ky]; }); }
/** 건물을 못 찾으면 그 자리에 작은 네모를 세운다 */ export function boxAt(p, half = 7) { const x = half / (111320 * Math.cos(p.lat * Math.PI / 180)), y = half / 110540; return [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, b]) => [p.lng + a * x, p.lat + b * y]); }
/** 띠들. list: [{ f, color, house, pos }] → GeoJSON. 층이 건물보다 높으면 위로 이어지는 옅은 벽을 함께 */
export function belts(list) {
  const out = [], add = (ring, base, top, color, kind) => out.push({ type: 'Feature', properties: { base, top, color, kind }, geometry: { type: 'Polygon', coordinates: [ring] } });
  for (const { f, color, house, pos } of list) { if (!okFloor(f)) continue; const [a, b] = slab(f), r = house?.ring ?? boxAt(pos), h = house?.h ?? 0; if (b > h + .5) add(wider(r, .2), h, b, '#9aa7bd', 'ghost'); add(wider(r, 1.2), a, b, color, 'belt'); }
  return { type: 'FeatureCollection', features: out };
}
/** 고른 자리에서 이만큼 멀어지면 건물을 나온 것으로 본다 */ export const LEFT = 120; export const gone = (from, now) => !!from && !!now && distance(from, now) > LEFT;
