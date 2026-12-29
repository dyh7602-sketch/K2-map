// 어느 건물이든 안에 들어가면 저절로 건물 안에 머문다: 실내에서는 신호가 벽 밖으로 튀거나 훌쩍 뛴다. 그럴 때 그림이 길이나 옆 건물로 나가지 않게 한다.
// 상황실이 손으로 넣지 않아도 된다(넣은 것은 inside.js keeper가 맡는다). 정말 나가면 몇 초 안에 신호 그대로 돌아온다
import { distance } from './geo.js';
import { clampIn, wallTo } from './inside.js';
import { insideOf } from './tall.js';
const IN = 8000, OUT = 8000, WALK = 2.6; /* 안팎을 정하는 데 걸리는 때(ms)와 실내에서 걷는 빠르기(m/s) */
/** 붙어 있는 두 건물(이어진 홀, 지도 칸에서 잘린 큰 건물) */ const joined = (a, b) => { const by = (r, q) => q.some(([lng, lat]) => { const w = wallTo(r, { lat, lng }); return w.in || w.d < 2; }); return by(a, b) || by(b, a); };
export function roofed() {
  let ring = null, seed = null, since = 0, n = 0, left = 0, m = 0, pos = null, at = 0; const clear = () => { ring = seed = pos = null; since = left = n = m = 0; };
  return { get ring() { return ring; }, clear,
    /** p: { lat, lng, accuracy, speed }, find(p) → 그 자리의 건물 둘레 또는 null, still: 걸음을 느끼는 휴대폰이 서 있다고 할 때 → 건물 안의 자리 | null(밖) */
    fix(p, t, find, still = false) {
      const acc = p.accuracy ?? 50; if (p.speed > 4 && acc < 40) { clear(); return null; } /* 차를 탔다 */
      if (!ring) { /* 벽에서 넉넉히 들어온 자리가 이어져야 안이다. 문 앞에 선 사람을 안으로 넣지 않는다 */ const r = acc <= 45 ? find(p) : null, w = r && wallTo(r, p); if (!w?.in || w.d < Math.max(3, Math.min(8, acc * .35))) { since = n = 0; return null; } if (!n++) since = t; if (n < 4 || t - since < IN) return null; ring = r; seed = insideOf(r); pos = { lat: p.lat, lng: p.lng }; at = t; left = m = 0; return pos; }
      let w = wallTo(ring, p); if (!w.in) { const r = find(p); if (r && r !== ring && joined(ring, r)) { ring = r; seed = insideOf(r); w = wallTo(ring, p); } }
      const clearOut = !w.in && w.d > (acc <= 12 ? Math.max(4, acc * .5) : acc) /* 흐린 신호는 더 멀리 가야 믿는다 */ && !(still && w.d < 60); if (!clearOut) left = m = 0; else { if (!m++) left = t; if (m >= 4 && t - left >= (w.d > 40 && acc <= 25 ? OUT / 2 : OUT)) { clear(); return null; } }
      /* 벽 안쪽으로 당기고, 사람이 걷는 만큼만 옮긴다. 20초 넘게 소식이 없었으면 바로 */ const to = clampIn(ring, p, seed), d = distance(pos, to), dt = (t - at) / 1000, k = dt > 20 || !d ? 1 : Math.min(1, WALK * Math.max(.3, dt) / d); at = t; const q = { lat: pos.lat + (to.lat - pos.lat) * k, lng: pos.lng + (to.lng - pos.lng) * k }; return pos = clampIn(ring, q, seed);
    } };
}
