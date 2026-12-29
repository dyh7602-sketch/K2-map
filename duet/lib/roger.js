// 전체 무전을 가상(연습용) 근무자가 알아듣는다: 이름을 부른 사람만 움직이고 대답한다. 진짜 근무자에게는 쓰지 않는다
import { answer } from './sham.js'; import { fix } from './hear.js'; import { distance } from './geo.js';
const flat = s => String(s ?? '').replace(/[\s.,!?~·]/g, ''), bare = n => flat(String(n ?? '').replace(/^순찰\s*\d*\s*/, ''));
const MOVE = /이동|가주|가세|가요|가서|가줘|가봐|가라|가도록|가십|가시|갑니다|옮겨|옮기|배치|지원|와주|오세|와줘|복귀|집합|집결|모여|모이|투입|교대하러/, NOT = /하지마|하지말|말고|말아|마세요/, ALL = /모두|전원|다들|전체|모든|여러분/, SOME = /(한|두|세|네|다섯|[1-5])(?:명|분|사람)|누가|아무나|가까운(?:사람|분|근무자)/, NUM = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5 };
/** crew: [{ id, name, post(포지션 번호), pos }], posts: [{ id, name, lat, lng }] → { named, list: [{ id, say, go }] }. 아무도 부르지 않은 말이면 모두 ‘네, 알겠습니다’ */
export function roger(text, crew, posts = []) {
  const t = flat(fix(String(text ?? ''), [...crew.map(p => p.name), ...posts.map(p => p.name)]).text), taken = new Array(t.length).fill(false), found = [];
  const mark = (key, v) => { if (key.length < 2) return false; let hit = false; for (let i = t.indexOf(key); i >= 0; i = t.indexOf(key, i + 1)) { if (taken.slice(i, i + key.length).some(Boolean)) continue; for (let k = i; k < i + key.length; k++) taken[k] = true; found.push({ i, end: i + key.length, ...v }); hit = true; } return hit; };
  const keys = [...posts.map(p => ({ k: flat(p.name), v: { place: p } })), ...crew.flatMap(p => [...new Set([flat(p.name), bare(p.name)])].map(k => ({ k, v: { who: [p] } })))].sort((a, b) => b.k.length - a.k.length); for (const { k, v } of keys) mark(k, v);
  /* 성을 빼고 부른 이름은 한 사람뿐일 때만 */ for (const p of crew) { const n = bare(p.name); if (!/^[가-힣]{3}$/.test(n) || found.some(f => f.who?.includes(p))) continue; const g = n.slice(1); if (crew.filter(q => bare(q.name).endsWith(g)).length === 1 && !posts.some(q => flat(q.name).includes(g))) mark(g, { who: [p] }); }
  found.sort((a, b) => a.i - b.i);
  /* “정문 근무자”는 그곳 사람들, “정문에서”는 떠나는 곳 */ const marks = found.flatMap(f => { if (!f.place) return [f]; const rest = t.slice(f.end); if (/^(?:에있는|쪽|담당)?(?:근무자|담당자?|사람|분들|요원)/.test(rest)) { const who = crew.filter(p => p.post === f.place.id); return who.length ? [{ ...f, place: null, who }] : []; } return /^(?:쪽)?에서/.test(rest) ? [] : [f]; });
  const go = new Map(), names = []; let wait = [], last = null; const move = MOVE.test(t) && !NOT.test(t);
  for (const f of marks) { if (f.who) { for (const p of f.who) { if (!names.includes(p)) names.push(p); wait.push(p); } } else { if (wait.length) for (const p of wait) go.set(p, f.place); wait = []; last = f.place; } }
  if (last && wait.length === names.length) for (const p of wait) go.set(p, last); /* “정문으로 이바다 가 주세요” */
  const toward = p => { const pl = go.get(p); return pl && (move || !NOT.test(t) && new RegExp(`${flat(pl.name)}(?:쪽)?(?:으?로|까지)`).test(t)) ? pl : null; }, reply = p => { const to = toward(p); if (to) return to.id === p.post ? { id: p.id, say: `네, 지금 ${to.name}에 있습니다`, go: null } : { id: p.id, say: `네, 알겠습니다. ${to.name} 쪽으로 이동하겠습니다`, go: to }; const own = posts.find(x => x.id === p.post)?.name ?? '', r = answer(NOT.test(t) || go.get(p) ? '' : t, { posts: [], post: own }); return { id: p.id, say: r.say, go: null }; };
  if (names.length) return { named: true, list: names.map(reply) };
  if (last && move) { if (ALL.test(t)) return { named: true, list: crew.map(p => { go.set(p, last); return reply(p); }) }; const m = SOME.exec(t); if (m) { const n = NUM[m[1]] ?? (+m[1] || 1), l = crew.filter(p => p.pos && p.post !== last.id).sort((a, b) => distance(a.pos, last) - distance(b.pos, last)).slice(0, n); if (l.length) return { named: true, list: l.map(p => { go.set(p, last); return reply(p); }) }; } }
  return { named: false, list: crew.map(p => ({ id: p.id, say: '네, 알겠습니다', go: null })) };
}
