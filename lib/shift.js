// 교대 계산: 포지션보다 사람이 많을 때 차례로 돌아가며 근무하고 쉰다
// 묶음 g = { id, site, posts: [포지션 번호], people: [이름], work: 한 번에 근무하는 분, from: 시작 시각, mode: 'push' 밀어내기 | 'swap' 한 자리씩 }
// 시간표 g = { id, site, rows: [{ post, name, from: '09:00', to: '13:00' }] }
import { startAt } from './duty.js';
const MIN = 6e4, squash = s => String(s ?? '').replace(/\s/g, '');
/** 몇 분마다 바뀌고 몇 분 쉬는지. 근무 시간과 사람 수로 정해진다 */
export function beat({ posts, people, work }) { const P = posts.length, N = people.length; if (!P) return { error: '포지션을 골라 주세요.' }; if (N <= P) return { error: `포지션이 ${P}개면 사람은 ${P + 1}명부터 교대할 수 있어요.` }; if (!(work >= P && work <= 1440)) return { error: '한 번에 몇 분 근무할지 적어 주세요.' }; const step = work / P; return { step, rest: step * (N - P) }; }
/** k번째 교대 뒤의 자리: at[포지션 차례] = 사람 차례, idle = 쉬는 사람(먼저 나올 사람부터) */
export function slots(g, k) {
  const P = g.posts.length, N = g.people.length; let at = Array.from({ length: P }, (_, i) => i); const idle = Array.from({ length: N - P }, (_, i) => P + i);
  for (let i = 0, n = Math.max(0, k) % (P * N); i < n; i++) { const come = idle.shift(); if (g.mode === 'swap') { const p = i % P; idle.push(at[p]); at[p] = come; } else { idle.push(at[P - 1]); at = [come, ...at.slice(0, -1)]; } } return { at, idle };
}
export const stepOf = (g, t) => g.rows ? null : Math.max(0, Math.floor((t - g.from) / (beat(g).step * MIN)));
export const timeOf = (g, k) => g.from + k * beat(g).step * MIN;
const spell = (r, t) => { const a = startAt(r.from, t); let b = startAt(r.to, t); if (a === null) return null; if (b === null) b = a + 288e5; while (b <= a) b += 864e5; while (b - a > 864e5) b -= 864e5; return { ...r, a, b }; };
/** 지금 그 포지션에 있는 사람과, 다음에 올 사람 */
export function reliefAt(g, post, t) {
  if (g.rows) { const all = g.rows.filter(r => r.post === post).map(r => spell(r, t)).filter(Boolean).sort((x, y) => x.a - y.a), cur = all.find(r => r.a <= t && r.b > t), next = all.find(r => r.a > t && r.name !== cur?.name); return { now: cur?.name ?? null, next: next?.name ?? null, at: next?.a ?? null }; }
  const i = g.posts.indexOf(post); if (i < 0) return null; const k = stepOf(g, t), cur = slots(g, k).at[i]; for (let n = k + 1; n <= k + g.posts.length * g.people.length; n++) { const w = slots(g, n).at[i]; if (w !== cur) return { now: g.people[cur], next: g.people[w], at: timeOf(g, n) }; } return null;
}
/** 한 사람의 지금과 다음: { post 지금 자리(쉬면 null), at 바뀌는 때, by 내 자리에 올 사람, to 다음 자리(쉬면 null), who 내가 교대해 줄 사람 } */
export function turnOf(g, name, t) {
  const same = x => squash(x) === squash(name);
  if (g.rows) { const mine = g.rows.filter(r => same(r.name)).map(r => spell(r, t)).filter(Boolean).sort((x, y) => x.a - y.a), cur = mine.find(r => r.a <= t && r.b > t); if (cur) { const by = reliefAt(g, cur.post, t); return { post: cur.post, at: by?.at && by.at <= cur.b + 36e5 ? by.at : cur.b, by: by?.at && by.at <= cur.b + 36e5 ? by.next : null, to: null, who: null }; } const next = mine.find(r => r.a > t); return next ? { post: null, at: next.a, by: null, to: next.post, who: reliefAt(g, next.post, t)?.now ?? null } : null; }
  const me = g.people.findIndex(same); if (me < 0) return null; const k = stepOf(g, t), s = slots(g, k), i = s.at.indexOf(me);
  for (let n = k + 1; n <= k + g.posts.length * g.people.length; n++) { const v = slots(g, n), j = v.at.indexOf(me); if (j === i) continue; const was = slots(g, n - 1); return { post: i < 0 ? null : g.posts[i], at: timeOf(g, n), by: i < 0 ? null : g.people[v.at[i]], to: j < 0 ? null : g.posts[j], who: j < 0 ? null : g.people[was.at[j]] }; } return null;
}
/** 앞으로의 교대표 n줄: { at, moves: [{ post, name }], rest: [이름] } */
export function table(g, t, n = 8) {
  if (g.rows) return g.rows.map(r => spell(r, t)).filter(Boolean).sort((a, b) => a.a - b.a).map(r => ({ at: r.a, moves: [{ post: r.post, name: r.name }], rest: [] })).slice(0, 60);
  const k = stepOf(g, t); return Array.from({ length: n }, (_, i) => { const s = slots(g, k + i); return { at: timeOf(g, k + i), moves: s.at.map((p, j) => ({ post: g.posts[j], name: g.people[p] })), rest: s.idle.map(p => g.people[p]) }; });
}
const NUM = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 삼십: 30, 사십: 40, 오십: 50, 이십: 20, 십: 10, 십오: 15 }, N = '(\\d+|한|두|세|네|다섯|여섯|일곱|여덟|삼십|사십|오십|이십|십오|십)', num = s => NUM[s] ?? Number(s);
/** "1시간 30분", "두 시간", "삼십 분", "1시간 반" → 분 */
export function minutesIn(s) { const h = new RegExp(`${N}\\s*시간(\\s*반)?`).exec(s), m = new RegExp(`${N}\\s*분`).exec(s); return h || m ? (h ? num(h[1]) * 60 + (h[2] ? 30 : 0) : 0) + (m ? num(m[1]) : 0) : null; }
const SPAN = `((?:${N}\\s*시간(?:\\s*반)?)?\\s*(?:${N}\\s*분)?)`;
/** "정문 안내소에 김하늘 한솔 이바다, 1시간 근무 30분 휴식 밀어내기" */
export function shiftAsked(text, posts, names) {
  const said = squash(text), order = list => list.map(x => [said.indexOf(squash(x.name ?? x)), x]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const w = new RegExp(`${SPAN}\\s*(?:씩)?\\s*(?:동안)?\\s*(?:근무|일하|서고|교대)`).exec(text), r = new RegExp(`${SPAN}\\s*(?:씩)?\\s*(?:동안)?\\s*(?:휴식|쉬|쉴)`).exec(text), w2 = new RegExp(`근무\\s*${SPAN}`).exec(text), r2 = new RegExp(`휴식\\s*${SPAN}`).exec(text), pick = (a, b) => (a?.[1].trim() && minutesIn(a[1])) || (b?.[1].trim() && minutesIn(b[1])) || null;
  const found = order(posts).filter((p, _, all) => !all.some(q => q !== p && squash(q.name).includes(squash(p.name)) && !said.replaceAll(squash(q.name), '').includes(squash(p.name))));
  return { posts: found.map(p => p.id), people: order([...new Set(names)]), work: pick(w, w2), rest: pick(r, r2), mode: /한\s*자리씩|자리\s*고정|맞교대/.test(text) ? 'swap' : 'push' };
}
