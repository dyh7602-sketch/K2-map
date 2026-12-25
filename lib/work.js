// 근무 중 오간 말에서 답을 찾는다: 전파사항, 지시, 무전, 함께 기억한 것, 들어올 차량. "오늘 들어오는 차 번호 뭐지?", "시장님 언제 와?"
import { platesIn } from './cars.js';
const sq = s => String(s ?? '').toLowerCase().replace(/[\s?!.,~“”"'()·:]/g, '');
const JOSA = /(해요|하나요|하지|합니까|했어|해|에서는|에서|으로는|으로|에게|한테|까지|부터|이라고|라고|이랑|하고|에는|에|은|는|이|가|을|를|의|로|와|과|도|만|야|요|지)$/, STOP = /^(뭐|뭐야|뭐지|몇|몇번|번|몇시|시|언제|어디|어디로|누구|누가|알려|알려줘|말해|말해줘|줘|좀|그|이|저|지금|오늘|있어|있지|있나|있대|있대요|있어요|있나요|있을까|있는지|됐대|한대|된대|간대|왔대|돼|되|되지|해|혹시|어떻게|무엇|무슨|어떤|얼마|와|와요|오|오지|온대|온다고|가|찾아|찾아줘|보여|보여줘|나|내|우리|했어|했지|검색|검색해|내용|관련|대해|대한|거|것|중에|상황실|전파|근무자)$/;
const CARWORD = /^(차|차량|자동차|번호|번호판|차번호|차량번호|들어오|들어오는|들어올|들어온|들어와|들어와요|들어오지|오는|올|입차|입차할|몇대|대)$/;
export const keysOf = q => [...new Set(q.toLowerCase().replace(/[?!.,~“”"'()]/g, ' ').split(/\s+/).filter(Boolean).map(w => { let v = w; if (!STOP.test(v) && !CARWORD.test(v)) { v = v.replace(JOSA, ''); if (v.length < 2) v = w; } return v.replace(/(.{2,})님$/, '$1'); }).filter(w => w.length > 1 && !STOP.test(w)))];
export const isCarAsk = q => { const t = sq(q); return /(차량?|자동차)(의)?(번호|넘버)|번호판|(들어오|오)(는|기로한|기로된|게되는)차|(들어올|올|입차할|도착할)차|(무슨|어떤|어느)차|차(량)?(가|는|이|은)?(뭐|무엇|몇대|언제|어떻게)/.test(t) && !/(등록|추가|넣어|올려|저장|기억해|기억시|들어왔|입차했|입차완료|지워|삭제|빼)/.test(t) && !/(주차요금|주차비|남았|남은|안들어온|아직|몇대)/.test(t); };
/** items: [{ text, at, from }] 새것이 이긴다. → { hits: [{ plate, ...item }], missed } | null */
export function findCars(q, items) {
  if (!isCarAsk(q)) return null; const by = new Map(); for (const i of [...items].sort((a, b) => b.at - a.at)) for (const p of platesIn(i.text)) if (![...by.keys()].some(k => k === p || k.slice(-4) === p.slice(-4) && (k.length === 4 || p.length === 4))) by.set(p, { ...i, plate: p }); if (!by.size) return null;
  const all = [...by.values()], keys = keysOf(q).filter(w => !CARWORD.test(w)), near = keys.length ? all.filter(h => keys.some(k => sq(h.text).includes(sq(k)))) : []; return { hits: (near.length ? near : all).slice(0, 12), missed: keys.length && !near.length ? keys.join(' ') : '' };
}
/** 물음의 낱말이 들어 있는 말. sure 이상만 */
export function findWork(q, items, { names = [], sure = .6 } = {}) {
  const keys = keysOf(q); if (!keys.length) return []; const known = new Set(names.map(sq)), got = items.map(i => { const t = sq(i.text), hit = keys.filter(k => t.includes(sq(k))), strong = hit.filter(k => !known.has(sq(k)) && !CARWORD.test(k) && !/^(시간|자리|위치|일정|계획)$/.test(k)); return { i, s: hit.length / keys.length, strong: strong.length }; }).filter(x => x.strong && x.s >= sure);
  const top = Math.max(0, ...got.map(x => x.s)), seen = new Set(); return got.filter(x => x.s >= top - .01).sort((a, b) => b.i.at - a.i.at).map(x => x.i).filter(i => { const k = sq(i.text); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 4);
}
export const isQuestion = q => /[?？]|(뭐|몇|언제|어디|누구|누가|얼마|왜|어떻게|알려|말해|무엇|무슨|어떤|있어|있지|있나|이지|였지|했지|됐지|되지|맞아|맞지|찾아)/.test(q);
