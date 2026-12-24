// 온이가 행사장마다 함께 기억하는 것: "시장님 차량 번호 12가 3456 기억해 줘" → 누가 물어도 답한다
const sq = s => String(s ?? '').toLowerCase().replace(/[\s?!.,~“”"'()·:]/g, '');
const KEEP = /\s*(?:이?라고|다고|을|를|이거|이것|좀|꼭|잘)?\s*(?:기억|메모|외워|적어|기록|저장|등록|입력)\s*(?:을|를)?\s*(?:해|하고|시켜)?\s*(?:놔|놓아|둬|두어|뒀다가|줘|주세요|있어|놔줘|놓고|두고)?\s*(?:줘|주세요|라|요)?\s*[.!~]*\s*$/;
/** 기억해 달라는 말이면 그 내용, 아니면 null */
export function memoIn(said) {
  const t = said.trim(); if (/[?？]\s*$|(기억|메모|기록)\s*(나|하고\s*있|했|된|한\s*(거|것)|사항|들)|(알려|보여|말해)\s*(줘|주세요)\s*[.!]*$/.test(t) || !/(기억\s*(해|좀|시켜)|메모\s*(해|좀)|외워\s*(놔|둬|줘)|잊지\s*(마|말))/.test(t) && !(/(지시\s*사항|숙지|공통\s*사항|차량\s*번호)/.test(t) && /(저장|등록|입력)\s*(해|시켜)\s*(줘|놔|둬|주세요)/.test(t) && t.length > 14)) return null;
  const head = /^(?:이것?\s*(?:좀\s*)?)?(?:기억|메모)\s*(?:해|좀\s*해)\s*(?:줘|놔|둬|주세요)?\s*[,.:]\s*(.+)$/.exec(t), body = (head ? head[1] : t.replace(/\s*잊지\s*(마|말)[^]*$/, '').replace(KEEP, '')).replace(/^(?:그리고|그럼|자|저기|이거|이것)\s+/, '').replace(/[,\s]+$/, '').replace(/\s*(?:이?라고|이야|이에요|예요|입니다)$/, '').trim(); return body.length > 2 ? body.slice(0, 200) : null;
}
/** 다른 사람이 온이와 나눈 이야기를 묻는 말: 알려 주지 않는다. "내가 너랑 한 얘기"는 아니다 */
export const isPrivate = (q, names = []) => { const t = sq(q); return /(너|온이|오니)(랑|하고|와|한테|에게)/.test(t) && /(대화|얘기|이야기|무슨말|뭐라고|뭐라|물어|물었|질문|말했|말한)/.test(t) && !/^(내가|나는|난|나랑|우리)|(내가|제가|우리가?)(아까|전에|어제)?(너|온이|오니)/.test(t) && (names.some(n => n && t.includes(sq(n))) || /(다른|어떤|딴)(근무자|사람|직원)|근무자(가|들|는)|누가|누구|그사람|걔|상황실|총괄/.test(t)); };
/** "오늘 행사 전체 일정이나 지시사항이 어떻게 되지?" */
export const isAllInfo = q => { const t = sq(q); return /(지시사항|숙지|전파사항|전달사항|공지|공통사항|공통지시)/.test(t) && /(뭐|어떻게|알려|말해|있어|있지|무엇|정리|되지|되나|보여줘)/.test(t) && !/(추가|등록|넣어|올려|적어|기억)/.test(t) || /(전체|공통|행사)(의)?(일정|시간계획|시간표)/.test(t) && /(뭐|어떻게|알려|말해|있어|보여|되지|정리)/.test(t); };
export const memoDrop = t => /(기억|메모|기록).{0,6}(지워|삭제|잊어|빼)|잊어\s*(버려|줘)/.test(t) ? t.replace(/\s*(?:에\s*대한|의)?\s*(?:기억|메모|기록)?(?:한\s*(?:거|것))?\s*(?:을|를|은|는)?\s*(?:지워|삭제|잊어|빼)[^]*$/, '').trim() : null;
export const memoAll = t => /(기억|메모|기록)(한|하고있는|해둔|해놓은|된)?(거|것|내용|사항|들|목록)?.{0,4}(다|모두|전부|목록)?.{0,3}(보여|알려|뭐있|말해)/.test(sq(t)) && !/(대화|오간|일지|행사기록|지난)/.test(sq(t));
const JOSA = /(에서는|에서|으로는|으로|에게|한테|까지|부터|이라고|라고|이랑|하고|에는|이지|이야|인가|에|은|는|이|가|을|를|의|로|와|과|도|만|야|요|지)$/, STOP = /^(뭐|뭐야|뭐지|뭐였지|몇|몇번|번|번이|번이지|몇시|시|언제|어디|누구|누가|알려|알려줘|말해|말해줘|줘|좀|그|이|저|지금|오늘|있어|있지|돼|되|해|혹시|어떻게|무엇|무슨|어떤|얼마|와|와요|오|오지|가|기억|기록|메모|찾아|보여|보여줘|나|내|우리)$/, WEAK = /^(번호|차량|차|시간|자리|이름|위치|계획|일정|전화|전화번호|연락처)$/;
const wordsOf = q => [...new Set(q.toLowerCase().replace(/[?!.,~“”"'()]/g, ' ').split(/\s+/).filter(Boolean).map(w => { let v = w; if (!STOP.test(v)) { v = v.replace(JOSA, ''); if (v.length < 2) v = w; } return v.replace(/(.{2,})님$/, '$1'); }).filter(w => w.length > 1 && !STOP.test(w)))];
/** 물음에 맞는 기억. names: 포지션·근무자 이름(그것만 물으면 원래 답을 쓴다) */
export function memoFind(q, memos, names = []) {
  if (!memos?.length || !/[?？]|(뭐|몇|언제|어디|누구|누가|얼마|알려|말해|보여|번호|이지|였지|있지|있어|맞아|기억|시간|계획)/.test(q)) return []; const words = wordsOf(q); if (!words.length) return []; const known = new Set(names.map(sq));
  const scored = memos.map(m => { const t = sq(m.text), hit = words.filter(w => t.includes(sq(w))), strong = hit.filter(w => !WEAK.test(w) && !known.has(sq(w))); return { m, n: hit.length, s: hit.reduce((a, w) => a + (WEAK.test(w) ? .5 : 1), 0) / words.reduce((a, w) => a + (WEAK.test(w) ? .5 : 1), 0), strong: strong.length }; }).filter(x => x.s >= .5 && (x.strong || x.n > 1));
  const top = Math.max(0, ...scored.map(x => x.s)); return scored.filter(x => x.s >= top - .01).sort((a, b) => b.m.at - a.m.at).slice(0, 4).map(x => x.m);
}
