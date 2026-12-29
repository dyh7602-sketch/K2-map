// 근무자 미리 배치: 행사 전에 지도에 세워 두는 가짜 사람. 진짜 근무자가 그 자리에 오면 자동으로 사라진다
import { distance } from './geo.js';
import { isStaff } from './beam.js';
import { goingAt } from './sham.js';
export const MOST = 300, NEAR = 50, STAY = 30000, KIND = { g: '경호', s: '스텝' };
export const label = (c, k) => c?.names?.[k] || KIND[k];
/** 지도나 대기 줄에 보일 이름 */
export const called = (c, p) => p.n || `${label(c, p.k)} ${p.no}`;
/** 아직 진짜 근무자로 바뀌지 않은 사람 */
export const still = c => (c?.l ?? []).filter(p => !p.by);
export const placed = p => p.lat != null;
/** 그 무리를 n명으로 맞춘다. 줄일 때는 지도에 안 놓은, 이름 없는 사람부터 뺀다. 놓은 사람은 건드리지 않는다 */
export function setCount(c, k, n, key) {
  const want = Math.max(0, Math.min(MOST, Math.floor(Number(n) || 0))), mine = still(c).filter(p => p.k === k); let l = [...(c?.l ?? [])];
  if (want > mine.length) { const used = new Set(mine.map(p => p.no)); let no = 1; for (let i = mine.length; i < want; i++) { while (used.has(no)) no++; used.add(no); l.push({ id: key(), k, no }); } }
  else { const free = mine.filter(p => !placed(p)).sort((a, b) => !!a.n - !!b.n || b.no - a.no).slice(0, mine.length - want), out = new Set(free.map(p => p.id)); l = l.filter(p => !out.has(p.id)); }
  return { ...c, l, left: still({ l }).filter(p => p.k === k).length - want };
}
/** 행사 중인가: 총괄이 직접 정했으면 그대로, 아니면 행사 시작 날짜부터 */
export const running = (c, x, now) => c?.on ?? (!!x?.from && now >= x.from && (!x.until || now <= x.until));
const same = (a, b) => !!a && !!b && a.replace(/\s/g, '') === b.replace(/\s/g, '');
/** 이 진짜 근무자가 대신하는 미리 배치 한 명 */
export function match(c, w, near = NEAR) {
  const l = still(c).filter(placed); if (!w.pos || (c?.l ?? []).some(p => p.by === w.id)) return null; const far = p => distance(p, w.pos), by = q => q.filter(p => far(p) <= near && (p.f == null || w.pos.f == null || p.f === w.pos.f)).sort((a, b) => far(a) - far(b))[0] ?? null;
  const own = l.filter(p => same(p.n, w.name)); if (own.length) return by(own);
  const k = isStaff(w.name) ? 's' : 'g'; return by(l.filter(p => !p.n && p.k === k && !(p.post && w.post && p.post !== w.post && w.post !== 'self')));
}
/** 진짜 근무자가 30초 넘게 그 자리에 있으면 바꾼다. 바뀐 사람들을 돌려준다 */
export function arrivals(c, people, since, now) {
  const got = []; for (const w of people) { const p = match(c, w); if (!p) { since.delete(w.id); continue; } if (!since.has(w.id)) since.set(w.id, now); else if (now - since.get(w.id) >= STAY) { p.by = w.id; p.at = now; since.delete(w.id); got.push({ w, p }); } } return got;
}
/** 같은 포지션에 여럿이면 겹치지 않게 둘레로 벌린다(미터) */
export function ring(i) { if (!i) return [0, 0]; const r = 1 + Math.floor((i - 1) / 6), a = ((i - 1) % 6) * Math.PI / 3 + (r % 2 ? 0 : Math.PI / 6); return [Math.sin(a) * r * 5, Math.cos(a) * r * 5]; }
/* ---- 가짜 근무: 자리는 저장하지 않고 때로만 셈한다. 그래서 총괄 여럿이 보아도 똑같이 움직인다 ---- */
export const REACH = 10, WALK = 1.1, REST = 8;
const M = 111195, put = (o, x, y) => ({ lat: o.lat + y / M, lng: o.lng + x / (M * Math.cos(o.lat * Math.PI / 180)) }), dice = (id, k) => { let n = 2166136261 ^ k; for (const c of String(id)) n = Math.imul(n ^ c.charCodeAt(0), 16777619); n ^= n >>> 13; n = Math.imul(n, 0x5bd1e995); return ((n ^ n >>> 15) >>> 0) / 4294967296; };
const between = (a, b, k) => ({ lat: a.lat + (b.lat - a.lat) * k, lng: a.lng + (b.lng - a.lng) * k });
/** 지금 서 있을 곳과 걷는 중인지. 포지션 근무자는 자리에서 10m 안, 순찰(way)은 찍어 준 곳을 차례로 돈다 */
export function dutyAt(p, t) {
  const walk = goingAt(p, t); if (walk) return walk; if (p.gate) { const v = visit(p, t); return { ...between(p.gate, p, v.k), go: v.go, left: v.back ? p.gate.lng < p.lng : p.lng < p.gate.lng }; }
  if (p.way?.length > 1) {
    const l = p.way.length > 2 ? p.way : [p.way[0], p.way[1]], legs = l.map((a, i) => { const b = l[(i + 1) % l.length]; return { a, b, s: distance(a, b) / WALK }; }), all = legs.reduce((n, g) => n + g.s + REST, 0); let s = (t / 1000 + dice(p.id, 0) * all) % all;
    for (const g of legs) { if (s < REST) return { lat: g.a.lat, lng: g.a.lng, go: false }; s -= REST; if (s < g.s) return { ...between(g.a, g.b, s / g.s), go: true, left: g.b.lng < g.a.lng }; s -= g.s; } return { lat: l[0].lat, lng: l[0].lng, go: false };
  }
  const T = 20, u = t / 1000 + dice(p.id, 1) * T, k = Math.floor(u / T), /* 방금 놓은 사람은 30초쯤 놓은 자리에 그대로 서 있다 */ k0 = p.set ? Math.floor((p.set / 1000 + dice(p.id, 1) * T) / T) + 1 : -1, spot = n => { if (n <= k0) return { lat: p.lat, lng: p.lng }; while (n > 0 && dice(p.id, n + 9) < .45) n--; /* 절반쯤은 그 자리에 그대로 선다 */ const r = Math.sqrt(dice(p.id, n + 7001)) * ((p.up ? 5 : REACH) - 2), a = dice(p.id, n + 9001) * Math.PI * 2; return put(p, Math.cos(a) * r, Math.sin(a) * r); };
  const a = spot(k - 1), b = spot(k), d = distance(a, b), f = d < .2 ? 1 : Math.min(1, (u - k * T) * WALK / d); return { ...between(a, b, f), go: f < 1, left: b.lng < a.lng };
}

/** 건물 층(up)에 세운 사람이 지금 있는 층. tour면 위아래 세 층을 오르내린다(한 층에 12초 머물고 3초에 걸쳐 옮긴다). 옮기는 중에는 소수로 */
export function floorAt(p, t, on = true) {
  if (!p.up) return null; if (p.gate && on) { const v = visit(p, t); return v.k < 1 ? null : v.f; } if (!p.tour || !on || p.up < 1) return p.up; const lo = Math.max(1, p.up - 3), hi = Math.min(p.top ?? 130, p.up + 3), n = hi - lo; if (n < 1) return p.up; const S = 15, u = t / 1000 + dice(p.id, 3) * S * n * 2, k = Math.floor(u / S), at = i => { const m = ((i % (n * 2)) + n * 2) % (n * 2); return lo + (m <= n ? m : n * 2 - m); }, f = (u - k * S) / 3; return f >= 1 ? at(k) : at(k - 1) + (at(k) - at(k - 1)) * f;
}
/** 밖에서 건물로 걸어 들어가 층을 올라갔다가 다시 나온다 → { k: 0 밖 ~ 1 안, f: 층, go } */
export function visit(p, t) { const w = Math.max(3, distance(p.gate, p) / WALK), c = Math.max(1, (p.up - 1) * .8), stay = 12, all = 2 * w + 2 * c + stay + 5; let s = (t / 1000 + dice(p.id, 5) * all) % all; if (s < w) return { k: s / w, f: 1, go: true }; s -= w; if (s < c) return { k: 1, f: 1 + (p.up - 1) * s / c, go: true }; s -= c; if (s < stay) return { k: 1, f: p.up, go: false }; s -= stay; if (s < c) return { k: 1, f: p.up - (p.up - 1) * s / c, go: true }; s -= c; if (s < w) return { k: 1 - s / w, f: 1, go: true, back: true }; return { k: 0, f: 1, go: false }; }
