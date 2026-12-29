// [동선]: 한 사람의 동선을 최근 10분·30분·1시간 또는 하루(08~22시)로 자르고, 3분 넘게 머문 곳과 무전을 보낸 곳을 찾는다
import { distance } from './geo.js';
export const SPANS = [['10', '최근 10분'], ['30', '최근 30분'], ['60', '최근 1시간'], ['all', '전체 08~22시']];
/** 보는 동안의 처음과 끝 시각 */
export function spanOf(span, now) { if (span === 'all') { const d = new Date(now), a = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 8).getTime(), b = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 22).getTime(); return [a, b]; } return [now - (Number(span) || 30) * 6e4, now]; }
/** 그 동안의 길. 처음 자리는 그 앞에 있던 마지막 점으로 잇는다 */
export function cutRoute(trail, span, now) { const [a, b] = spanOf(span, now), l = (trail ?? []).filter(p => p.at > 0), out = l.filter(p => p.at >= a && p.at <= b), before = l.filter(p => p.at < a).at(-1); return before && out.length ? [{ ...before, at: a }, ...out] : out; }
/** 한 자리(near m 안)에 min 넘게 머문 곳 → [{ lat, lng, from, to }]. until: 아직 그 자리에 있으면 지금까지 */
export function stopsOf(trail, { min = 18e4, near = 15, until = 0 } = {}) {
  const l = (trail ?? []).filter(p => p.at > 0), out = []; let i = 0;
  while (i < l.length) { let j = i; while (j + 1 < l.length && distance(l[j + 1], l[i]) <= near) j++; const to = l[j + 1]?.at ?? Math.max(l[j].at, until); if (to - l[i].at >= min) { const g = l.slice(i, j + 1); out.push({ lat: g.reduce((s, p) => s + p.lat, 0) / g.length, lng: g.reduce((s, p) => s + p.lng, 0) / g.length, from: l[i].at, to }); } i = j + 1; }
  return out;
}
/** 그 머문 동안 가까이(near m) 있던 다른 사람 이름. others: [{ name, trail, until }] */
export function withAt(stop, others, near = 20) { const names = []; for (const o of others) { const l = (o.trail ?? []).filter(p => p.at > 0); if (l.some((p, k) => { const end = l[k + 1]?.at ?? Math.max(p.at, o.until ?? 0); return p.at <= stop.to && end >= stop.from && distance(p, stop) <= near; })) names.push(o.name); } return [...new Set(names)]; }
/** 무전을 보낸 때 있던 자리. msgs: [{ at, … }] → [{ lat, lng, m }] (길이 있는 동안 것만) */
export function radioOn(trail, msgs) { const l = (trail ?? []).filter(p => p.at > 0); if (!l.length) return []; const a = l[0].at, out = []; for (const m of msgs) { if (!(m.at >= a)) continue; let p = l[0]; for (const q of l) { if (q.at <= m.at) p = q; else break; } out.push({ lat: p.lat, lng: p.lng, m }); } return out; }
