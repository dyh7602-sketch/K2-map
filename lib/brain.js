// 온이의 기억과 설명: 쓰는 법을 차례차례, 다시 묻기, 앞 이야기 잇기
import { GUIDE } from './guide.js';
const tidy = s => s.toLowerCase().replace(/[\s?!.,~“”"'·()]/g, ''), pairs = s => { const o = new Set(); for (let i = 0; i < s.length - 1; i++) o.add(s.slice(i, i + 2)); return o; };
const FILL = /(어떻게|어떡해|방법|사용법|쓰는법|하는법|기능|이거|이건|저거|그거|있는데|사용|쓰는|쓰려면|하려면|하고싶|해야|돼요|되나요|되나|하나요|하는거야|거야|거예요|뭐야|뭐예요|무엇|알려줘|알려주세요|가르쳐|설명|해줘|주세요|좀|천천히|차례차례|차근차근|쉽게|자세히|에대해|대해서|온지기|앱에서|앱)/g;
export const HOW = /(어떻게|어떡해|방법|사용법|쓰는\s*법|하는\s*법|기능|뭐야|뭐예요|뭐하는|가르쳐|설명|차례|천천히|하려면|쓰려면)/;
/** 문장을 차례로 나눈다 */
export function steps(text) { const p = text.split(/(?<=[.!?요])\s+(?=[^\s])/).flatMap(s => s.split(/(?<=(?:누르고|고르고|적고|넣고|켜고|넣은 뒤|적은 뒤|누른 뒤)),?\s+(?=\[)/)).map(s => s.trim()).filter(Boolean); return p.length < 2 || /^\d+\./m.test(text) ? text : p.map((s, i) => `${i + 1}. ${s}`).join('\n'); }
/** 이용 방법에서 가장 가까운 기능들. 사람마다 달리 물어도 찾게 이름과 설명을 함께 본다 */
export function find(q) { const t = tidy(q).replace(FILL, ''), a = pairs(t); if (!t) return []; const out = []; for (const [group, list] of GUIDE) for (const [name, how] of list) { const nt = tidy(name), n = pairs(nt), hp = pairs(tidy(how)); let v = 0; for (const x of a) v += n.has(x) ? 1 : hp.has(x) ? .35 : 0; v = a.size ? v / a.size : 0; if (t.length > 1 && nt.includes(t)) v += .5; if (nt.length > 1 && t.includes(nt)) v += .4; if (nt.length > 2 && tidy(q).includes(nt)) v += 1 + nt.length / 100; if (v > .3) out.push({ name, how, group, v }); } return out.sort((x, y) => y.v - x.v); }
/** 쓰는 법을 물으면 차례차례 답한다. 모르면 null */
export function howTo(q, { sure = .42 } = {}) {
  const t = tidy(q); if (/(무슨|어떤|모든|전체|다른|할수있는)(기능|거|것|일)|뭐(를)?(할수있|해줄수)|기능(목록|이뭐|뭐가|전부|다)|사용(방법|법)(을)?(다|전부|모두)?(알려|설명|가르)?(줘|주세요)?$/.test(t) && t.replace(FILL, '').length < 8) return { text: `이런 것들을 할 수 있어요.\n${GUIDE.map(([g, l], i) => `${i + 1}. ${g}: ${l.slice(0, 3).map(x => x[0]).join(', ')}`).join('\n')}\n궁금한 것의 이름을 말하면 차례차례 알려 드릴게요!`, slow: true, how: true };
  const list = find(q), best = list[0]; if (!best || best.v < sure) return null; const more = list.slice(1, 4).filter(x => x.v > best.v * .7).map(x => x.name);
  return { text: `“${best.name}” 쓰는 법이에요.\n${steps(best.how)}${more.length ? `\n비슷한 기능: ${more.join(', ')}` : ''}`, slow: true, how: true, topic: best.name };
}
export const isAgain = q => /^(다시|한번더|또|또한번|한번만더|못들었어|뭐라고|방금뭐라고|다시말해|다시한번)(말해|알려|설명|이야기|얘기|해)?(줘|주세요|했어|해줘|했지|줄래)?(요)?$/.test(tidy(q));
export const isRecall = q => /(아까|전에|방금|어제|그제|지난번|며칠전|처음에).{0,14}(뭐|말|물어|물었|얘기|이야기|대화|했던|했지|기억)|(기억나|기억해\?|기억하고있)|(우리|나랑|너랑).{0,8}(얘기|이야기|대화).{0,8}(뭐|했|기억)/.test(q.replace(/\s+/g, ' ')) && !/근무자|상황실/.test(q);
const when = (t, now) => { const d = new Date(t), g = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5), h = d.getHours(); return `${g === 0 ? '오늘' : g === 1 ? '어제' : `${d.getMonth() + 1}월 ${d.getDate()}일`} ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${d.getMinutes() ? ` ${d.getMinutes()}분` : ''}`; };
/** 나눈 이야기에서 찾는다. chats: [{ q, a, at }] */
export function recall(q, chats, now) {
  const past = chats.filter(c => c.a?.text && !c.a.recalled); if (!past.length) return { text: '아직 나눈 이야기가 없어요! 지금부터 기억할게요!', cheer: true, recalled: true };
  const key = pairs(tidy(q).replace(/(아까|전에|방금|어제|그제|지난번|며칠전|처음에|무슨|어떤|우리|나랑|너랑|내가|나는|제가|네가|뭐라고|뭐|물어본|물어봤|물었|말한|말했|했던|했지|얘기|이야기|대화|기억나|기억해|기억|거|것|다시|알려줘|이어서|이어가|해줘|했지|했어|요|지$)/g, '')), day = /어제/.test(q) ? 1 : /그제/.test(q) ? 2 : null;
  let list = past; if (day !== null) { const d = new Date(now - day * 864e5).toDateString(), of = past.filter(c => new Date(c.at).toDateString() === d); if (!of.length) return { text: `${day === 1 ? '어제' : '그제'}는 나눈 이야기가 없어요.`, recalled: true }; list = of; }
  if (key.size) { const hit = list.map(c => { const p = pairs(tidy(`${c.q}${c.a.text}`)); let v = 0; for (const x of key) if (p.has(x)) v++; return { c, v: v / key.size }; }).filter(x => x.v >= .5).sort((a, b) => b.v - a.v || b.c.at - a.c.at)[0]; if (hit) return { text: `네, 기억해요! ${when(hit.c.at, now)}에 “${hit.c.q}”라고 하셨고, 저는 이렇게 답했어요.\n${hit.c.a.text}`, cheer: true, recalled: true, from: hit.c }; return { text: '그 이야기는 찾지 못했어요. 다른 말로 다시 물어봐 주세요!', recalled: true }; }
  return { text: `네, 이런 이야기를 나눴어요.\n${list.slice(-5).map((c, i) => `${i + 1}. ${when(c.at, now)}: ${c.q}`).join('\n')}\n번호나 내용을 말하면 이어서 이야기할게요!`, cheer: true, recalled: true, listed: list.slice(-5).map(c => c.q) };
}
/** 앞 이야기에 이어 말한 것을 온전한 물음으로 바꾼다: "그럼 내일은?", "그 사람 전화번호는?" */
export function resume(q, chats, names = []) {
  const last = chats.filter(c => c.a?.text).at(-1); if (!last) return q; const t = q.trim(), prev = last.a.from?.q ?? last.q;
  const no = /^(\d)\s*번/.exec(t); if (no && last.a.listed?.[no[1] - 1]) return last.a.listed[no[1] - 1];
  if (/^(그럼|그러면|그리고)?\s*(오늘|내일|모레)(은|는)?\s*[?요]*$/.test(t) && /날씨|비|눈|기온|우산/.test(prev)) return `${/오늘|내일|모레/.exec(t)[0]} 날씨 어때?`;
  if (/^(그|이|저)\s*(사람|분|근무자)|^걔/.test(t)) { const n = names.filter(x => `${prev} ${last.a.text}`.includes(x)).sort((a, b) => b.length - a.length)[0]; if (n) return t.replace(/^(?:(?:그|이|저)\s*(?:사람|분|근무자)|걔)(?:은|는|이|가)?/, `${n} `); }
  if (/^(그건|그거|이건|이거|그 기능)/.test(t) && HOW.test(t) && last.a.topic) return `${last.a.topic} 어떻게 해?`; return q;
}
/** 들린 말이 온이가 하던 말의 메아리인지 */
export function echo(heard, said) { const a = pairs(tidy(heard)), b = pairs(tidy(said)); if (!a.size) return true; let v = 0; for (const x of a) if (b.has(x)) v++; return a.size > 2 && v / a.size >= .7; }
