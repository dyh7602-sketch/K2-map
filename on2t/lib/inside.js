// 관리자가 건물 안에 넣은 근무자: 건물 안에서만 움직이고, 정말 밖으로 나갔을 때만 GPS 자리로 돌아간다
import { distance } from './geo.js';
const KY = 110540, kx = lat => 111320 * Math.cos(lat * Math.PI / 180);
const within = (r, x, y) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
/** 벽까지: { in, d(m), at: 벽에서 가장 가까운 점 } */
export function wallTo(ring, p) {
  const k = kx(p.lat); let best = { d: Infinity, at: null };
  for (let i = 1; i < ring.length; i++) { const ax = (ring[i - 1][0] - p.lng) * k, ay = (ring[i - 1][1] - p.lat) * KY, bx = (ring[i][0] - p.lng) * k, by = (ring[i][1] - p.lat) * KY, l = (bx - ax) ** 2 + (by - ay) ** 2, t = l ? Math.max(0, Math.min(1, -(ax * (bx - ax) + ay * (by - ay)) / l)) : 0, x = ax + t * (bx - ax), y = ay + t * (by - ay), d = Math.hypot(x, y); if (d < best.d) best = { d, at: { lat: p.lat + y / KY, lng: p.lng + x / k } }; }
  return { in: within(ring, p.lng, p.lat), ...best };
}
/** 건물 밖이면 벽 안쪽으로 */
export function clampIn(ring, p, seed) {
  const w = wallTo(ring, p); if (w.in) return { lat: p.lat, lng: p.lng }; const a = w.at;
  for (const s of [1, 3, 8]) { const d = distance(a, seed) || 1, q = { lat: a.lat + (seed.lat - a.lat) * Math.min(1, s / d), lng: a.lng + (seed.lng - a.lng) * Math.min(1, s / d) }; if (within(ring, q.lng, q.lat)) return q; }
  return { lat: seed.lat, lng: seed.lng };
}
/** 저장소에 실을 만큼 줄인 건물 테두리 */
export function slim(ring, most = 60) { const step = Math.max(1, Math.ceil((ring.length - 1) / most)), l = ring.slice(0, -1).filter((_, i) => i % step === 0).map(([x, y]) => [+x.toFixed(6), +y.toFixed(6)]); return [...l, l[0]]; }
/** put: { lat, lng, ring }. fix(신호, 때) → 건물 안의 자리, 또는 null(정말 나갔다) */
export function keeper(put, was = null) {
  let base = was, out = [];
  return { get base() { return base; }, fix(p, t) {
    const acc = p.accuracy ?? 50; /* 넣은 순간의 신호가 얼마나 빗나갔는지 기억해서, 그 뒤로 움직인 만큼만 따라간다 */ base ??= { lat: p.lat, lng: p.lng };
    const w = wallTo(put.ring, p), far = !w.in && acc <= 35 && w.d > Math.max(20, acc) && distance(base, p) > Math.max(25, acc) || !w.in && acc <= 60 && w.d > 150 && distance(base, p) > 100;
    if (!far) out = []; else { out.push(t); if (out.length >= 4 && t - out[0] >= 8000) return null; }
    return clampIn(put.ring, { lat: put.lat + p.lat - base.lat, lng: put.lng + p.lng - base.lng }, put);
  } };
}
/** 층 높이: 층을 아는 순간의 높이를 바닥으로 삼아, 몇 층 달라졌는지 어림한다. 휴대폰이 높이를 5m 안으로 알 때만, 15초 이어질 때만 → 새 층 또는 null */
export function climber(story = 3.3) {
  let zero = null, want = null, since = 0; const near = [];
  return { reset() { zero = want = null; near.length = 0; }, feed(alt, acc, floor, t) {
    if (!Number.isFinite(alt) || !(acc <= 5) || !floor) return null; near.push(alt); if (near.length > 5) near.shift(); if (near.length < 3) return null; const z = near.slice().sort((a, b) => a - b)[near.length >> 1];
    if (!zero || zero.f !== floor) { zero = { f: floor, z }; want = null; return null; } const up = Math.round((z - zero.z) / story); if (!up || Math.abs(z - zero.z) < story * .8) { want = null; return null; }
    let f = zero.f + up; if (zero.f > 0 && f <= 0) f--; else if (zero.f < 0 && f >= 0) f++; if (want !== f) { want = f; since = t; return null; } if (t - since < 15000) return null; zero = { f, z }; want = null; return f;
  } };
}
