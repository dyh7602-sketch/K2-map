// 근무자 미리 배치: 행사 전에 지도에 세워 두는 가짜 사람. 진짜 근무자가 그 자리에 오면 자동으로 사라진다
import { distance } from './geo.js';
import { isStaff } from './beam.js';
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
