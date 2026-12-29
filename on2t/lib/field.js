// 근무자가 현장에서 편하게 하는 말을 앱 스스로 알아듣는다(AI 없이). 사람이 다친 일이 늘 먼저다
import { safety } from './safety.js';
import { dutyOf } from './duties.js';
import { distance, distanceText } from './geo.js';
import { minutes } from './duty.js';
const sq = s => String(s ?? '').replace(/[\s?!.,~“”"']/g, '');
const LINE = /^\s*(.+?)\s*[:：=]\s*(.+)$/, NOTE = /^(숙지|숙지사항|주의|주의사항|꼭알아둘것|유의사항|준수사항)$/;
/** 총괄이 적어 둔 숙지 사항: [온이에 넣을 답]에 “숙지 사항: …”으로 적은 줄 */
export const notesOf = faq => String(faq ?? '').split('\n').map(l => LINE.exec(l)).filter(m => m && m[1].split('/').some(k => NOTE.test(sq(k)))).map(m => m[2].trim());
/** 숙지 사항을 뺀 나머지 답 → [{ k, v }] */
export const factsOf = faq => String(faq ?? '').split('\n').map(l => LINE.exec(l)).filter(m => m && !m[1].split('/').some(k => NOTE.test(sq(k)))).map(m => ({ k: m[1].split('/')[0].trim(), keys: m[1], v: m[2].trim() }));
/** "숙지 사항에 안전모 꼭 쓰기 넣어 줘" → "안전모 꼭 쓰기" */
export function noteIn(t) { const m = /^(?:근무자\s*)?(?:숙지|주의|유의)\s*사항\s*(?:에다가?|에|으로|로)\s*(.+?)\s*(?:(?:을|를|이라고|라고|고)\s*)?(?:넣어|추가|올려|적어|등록|써)\s*(?:해)?\s*(?:줘|주세요|놔|둬)?[.!]*$/.exec(t.trim()); return m && m[1].length > 1 && !/^(뭐|무엇|어떻게)/.test(m[1]) ? m[1].replace(/[:：=\n]/g, ' ').slice(0, 160) : null; }
/** 뜻이 같은 말: [묻는 말, 총괄이 적은 낱말] */
const SAME = [
  [/밥|점심|저녁|아침먹|식사|도시락|간식|끼니|먹을거/, /밥|점심|저녁|식사|도시락|간식|식권/], [/주차비|주차요금|주차.{0,3}(얼마|돈|유료|무료|비용)/, /주차.{0,4}(요금|비|료|유료|무료)/], [/(주차|차를?).{0,4}(어디|대라|대야|대면|세워|댈)|주차장/, /주차장|주차(?!.{0,4}(요금|비))/],
  [/(주웠|주운|주웟|습득|분실|잃어버린(물건|지갑|폰|가방)|놓고갔|두고갔)/, /분실|습득|잃어버린|유실/], [/모이|모여|집합|집결|모임/, /집합|모이|모임|집결/], [/대피|비상구|비상문|비상통로|탈출/, /비상구|대피|비상문/], [/나가는(문|곳|길)|출구/, /출구|나가는|비상구/],
  [/와이파이|wifi|비번|인터넷/i, /와이파이|wifi/i], [/화장실/, /화장실/], [/다시들어|재입장|나갔다(가)?(와|오|들어)/, /재입장|다시들어/], [/강아지|애완|반려|개(를|랑)?데리|고양이/, /반려|강아지|애완/], [/유모차|휠체어/, /유모차|휠체어/], [/담배|흡연/, /담배|흡연/],
  [/표(를|가|는|값)?.{0,4}(어디|얼마|사|없)|티켓|입장료|입장권/, /표|티켓|입장료|입장권|매표/], [/복장|옷.{0,4}(뭐|어떻게)|조끼|유니폼/, /복장|옷|조끼|유니폼/], [/채널|주파수/, /채널|무전/], [/의무실|구급|약.{0,3}(어디|있)/, /의무실|구급|응급/], [/퇴근|끝나|마치|해산|종료/, /퇴근|해산|종료|끝나는|마감/], [/출근|시작/, /출근|시작/], [/물품|창고|장비/, /물품|창고|장비/], [/셔틀|버스/, /셔틀|버스/], [/전화번호|연락처/, /연락처|전화/],
];
/** 낱말이 똑같지 않아도 뜻이 같은 답을 찾는다 → 글 | null */
export function factFor(said, faq) { const t = sq(said); let best = null; for (const f of factsOf(faq)) { const k = sq(f.keys); let n = f.keys.split('/').map(sq).filter(x => x.length > 1 && t.includes(x)).reduce((s, x) => s + x.length * 2, 0); for (const [ask, have] of SAME) if (ask.test(t) && have.test(k)) n += 3; if (n > (best?.n ?? 0)) best = { n, v: f.v }; } return best?.v ?? null; }
const got = (n, a, b) => { const c = n.charCodeAt(n.length - 1) - 0xac00; return `${n}${c >= 0 && c < 11172 && c % 28 ? a : b}`; };
const list = l => l.map((x, i) => `${i + 1}. ${x}`).join('\n');
/** c: { faq, briefs:[글], post, posts, me:{pos}, mates:[{name,pos,post}], start, shift(글), told:[{text,at}], site } → { text, sos?, send?, open?, slow? } | { as: 바꿔 물을 말 } | null */
export function fieldTalk(said, c) {
  const raw = said.trim(), t = sq(raw); if (t.length < 2) return null;
  /* 1. 사람이 다치거나 위험한 일 */
  if (/쓰러지|쓰러(졌|져|진|질)|기절|정신을?(잃|못차)|의식|숨을?(안|못)쉬|경련|발작/.test(t)) return safety('쓰러졌');
  if (/(애|아이|아기|꼬마|어린이|아들|딸|손자|손녀).{0,8}(잃|없어졌|안보|못찾|혼자|울고|길을)|(엄마|아빠|부모|보호자)(를|을|가)?.{0,6}(잃|찾|없|안보)/.test(t)) return { ...safety('미아'), send: '미아가 생겼어요' };
  /* 보내 달라거나 시키는 말은 원래 하던 대로 */ if (/(전해|보내|전달해|불러|갖다|가져다|안내해|넣어|등록|지워|꺼줘|켜줘|일정|스케줄|바꿔)/.test(t)) return null;
  /* 손님이 묻는 말은 그 물음으로 바꿔서 답한다 */ const g = /^(?:손님|관람객|고객|어떤\s*분|사람들?)(?:이|들이|분이|께서)?\s*(.+?)(?:을|를|이|가|은|는)?\s*(?:어디냐고|얼마냐고|언제냐고)?\s*(?:물어보|물어봐|묻|찾으|찾는|찾아)[가-힣\s]*$/.exec(raw); if (g && sq(g[1]).length > 1) { const v = factFor(g[1], c.faq); if (v) return { text: v, slow: true }; return { as: `${g[1].trim()} 어디야` }; }
  /* 2. 꼭 알아 둘 것 */
  if (/숙지|주의사항|주의할|유의|조심할|조심해야|명심|꼭(알|지켜|해야)|알아(야|둬야|둘)|지켜야|챙겨야/.test(t) && !/방법|어떻게/.test(t)) { const n = notesOf(c.faq), b = c.briefs ?? []; if (n.length || b.length) return { text: [n.length ? `꼭 알아 둘 것이에요.\n${list(n)}` : '', b.length ? `${n.length ? '\n' : ''}오늘 전파사항이에요.\n${list(b)}` : ''].filter(Boolean).join('\n'), slow: true, open: 'info' }; const d = dutyOf(c.post?.name ?? ''); return { text: `총괄이 올린 숙지 사항은 아직 없어요. 대신 ${c.post?.name ?? '근무자'}에서 보통 챙기는 일이에요.\n${list(d.list.slice(0, 4))}`, slow: true }; }
  /* 3. 지금 할 일 */
  if (/(뭐|뭘|무엇을?|무슨일)(를|을)?(하면|해야|할까|하지|하고있|해요|해$)/.test(t) && t.length < 16) { const d = dutyOf(c.post?.name ?? ''), n = notesOf(c.faq); return { text: `${c.post ? `지금은 ${got(c.post.name, '을', '를')} 지키면 돼요.` : '아직 포지션이 정해지지 않았어요. 상황실의 안내를 기다려 주세요.'}\n${list(d.list.slice(0, 3))}${n.length ? `\n\n꼭 알아 둘 것\n${list(n.slice(0, 4))}` : ''}`, slow: true }; }
  /* 4. 총괄이 적어 둔 답 */
  { const v = factFor(raw, c.faq); if (v && !/^(교대|날씨)/.test(t)) return { text: v, slow: true }; }
  if (/(차|주차).{0,5}(어디|대라|대야|대면|세워|댈)/.test(t)) { const l = (c.posts ?? []).filter(p => /주차/.test(p.name)); if (l.length) return { text: `주차는 ${l.map(p => p.name).join(', ')} 쪽으로 안내하세요.${c.me?.pos && l[0].lat != null ? ` ${l.map(p => p.lat != null ? `${p.name} ${distanceText(distance(c.me.pos, p))}` : '').filter(Boolean).join(', ')} 거리예요.` : ''}`, slow: true }; }
  /* 5. 가까운 동료, 그 자리의 근무자 */
  if (/(옆|근처|주변|가까운|가까이).{0,6}(누가|누구|동료|근무자|사람)|(동료|근무자).{0,4}(가까|근처|누구)/.test(t)) { const l = (c.mates ?? []).filter(m => m.pos && c.me?.pos).map(m => ({ m, d: distance(m.pos, c.me.pos) })).sort((a, b) => a.d - b.d).slice(0, 3); return { text: l.length ? `가까운 동료예요.\n${list(l.map(({ m, d }) => `${m.name}님${m.post ? ` (${m.post})` : ''} · ${distanceText(d)}${d > 60 ? `, 걸어서 ${minutes(d)}분` : ''}`))}\n“${l[0].m.name}님, 여기로 와 주세요”라고 [말하기]로 부르면 들려요.` : '동료 위치가 지금은 보이지 않아요. 필요하면 상황실에 물어보세요.', ...(l.length ? {} : { send: '가까운 동료가 누구인지 알려 주세요' }) }; }
  { const p = (c.posts ?? []).filter(q => t.includes(sq(q.name))).sort((a, b) => b.name.length - a.name.length)[0]; if (p && /(누가|누구|담당|근무자)/.test(t) && !/(길|가는|어떻게가)/.test(t)) { const w = (c.mates ?? []).filter(m => m.post === p.name); if (w.length) return { text: `${p.name}에는 ${w.map(m => `${m.name}님`).join(', ')}이 있어요.` }; if (!c.mates?.length) return { text: `${p.name}에 누가 있는지는 상황실이 알아요. 물어볼까요?`, send: `지금 ${p.name}에 누가 있나요?` }; } }
  /* 6. 모자란 물건 */
  { const m = /^(?:여기\s*|지금\s*)?(?:마실\s*)?(생수|물|얼음|장갑|조끼|우산|우비|휴지|물티슈|비닐|봉투|쓰레기봉투|전단지?|안내\s*책자|팸플릿|의자|테이블|마스크|핫팩|손전등|건전지|배터리|테이프|안내판|바리케이드|콘|입장권|팔찌|명찰|무전기)(?:이|가|도|을|를|은|는)?\s*(?:다\s*|거의\s*|좀\s*|하나도\s*)*(?:떨어|없|부족|모자|필요|바닥)/.exec(raw); if (m && !(m[1] === '배터리' && !/무전/.test(t))) { const say = `${got(m[1] === '물' ? '생수' : m[1], '이', '가')} 부족해요`; return { text: `상황실에 “${say}”라고 보낼까요?`, send: say }; } }
  if (/(배터리|밧데리|충전).{0,6}(없|부족|다됐|다닳|얼마안|떨어|나가|나갔|빨리)/.test(t)) return { text: '이렇게 하면 오래 가요.\n1. 화면 밝기를 낮추세요.\n2. 위쪽 [소리 선택]를 켜 두고 화면은 꺼 두어도 말은 들려요.\n3. 10% 아래면 상황실에 충전기를 부탁하세요.', send: '휴대폰 배터리가 얼마 없어요. 충전기 부탁해요', slow: true };
  if (/화장실/.test(t) && /(급|가고싶|가야|마려|다녀)/.test(t)) return { text: '자리를 비우기 전에 교대를 부탁하세요. 상황실과 가까운 동료에게 보낼까요?', send: '화장실 교대 부탁해요' };
  /* 7. 방금 온 말 */
  if (/(방금|아까|좀전|조금전|마지막).{0,8}(뭐|무슨|온|왔|한말|라고)/.test(t) && !/내가|제가|네가|니가|온이/.test(t)) { const l = c.told ?? []; return { text: l.length ? `상황실에서 온 말이에요.\n${list(l.slice(-3).reverse().map(x => x.text))}` : '상황실에서 온 말은 아직 없어요. 지난 말은 위쪽 [지난 말]에서 볼 수 있어요.' }; }
  /* 8. 끝나는 시간, 가도 되는지 */
  if (/(이제|나|저).{0,4}(가도|퇴근해도|끝내도)(돼|되|될|괜찮)|퇴근해도/.test(t)) return { text: '근무를 끝내도 되는지는 상황실이 정해요. 물어볼까요?\n허락받으면 오른쪽 위 [나가기]를 누르세요.', send: '이제 근무를 끝내도 될까요?' };
  if (/(언제|몇시).{0,4}(끝나|퇴근|마치|까지)|끝나는시간|퇴근시간/.test(t)) return c.shift ? { text: c.shift } : { text: '끝나는 시간이 아직 올라오지 않았어요. 상황실에 물어볼까요?', send: '근무가 몇 시에 끝나나요?' };
  if (/상황실|총괄/.test(t) && /(연락|말하|통화|얘기|이야기|알리)/.test(t) && !/(누구|이름|번호)/.test(t)) return { text: '아래 [말하기]를 누른 채 말하면 상황실에 바로 들려요. 글로 보내려면 저에게 “상황실에 ○○라고 전해 줘”라고 하세요.\n지금 “연락 부탁드려요”라고 보낼까요?', send: '총괄님, 연락 부탁드려요' };
  if (/(다음|교대할|교대해줄)(사람|근무자|차례)/.test(t) || /(누가|누구).{0,3}교대/.test(t)) return { text: c.shift ?? '교대표가 아직 없거나 내 이름이 들어 있지 않아요. 상황실에 물어볼까요?', ...(c.shift ? {} : { send: '제 다음 교대는 누구인가요?' }) };
  /* 9. 기계가 말썽일 때 */
  if (/(소리|음성|목소리).{0,5}(안|못|작|끊|꺼)/.test(t)) return { text: '이렇게 해 보세요.\n1. 휴대폰 옆 단추로 소리를 키우세요. 무음도 풀어 주세요.\n2. 위쪽 [소리 선택]에서 [음성과 말풍선 함께]를 고르세요.\n3. 이어폰을 쓰면 뺐다가 다시 이어 보세요.', open: 'sound', slow: true };
  if (/(위치|지도|자리|gps).{0,8}(이상|틀|안맞|다르|엉뚱|안잡|안떠|안보)/i.test(t)) return { text: '하늘이 보이는 곳에서 10초쯤 기다리면 맞춰져요. 그래도 틀리면 아래를 누르고 지도에서 내가 있는 곳을 눌러 주세요.', open: 'fix', slow: true };
  if (/(외국|영어|중국|일본|베트남|태국)(인|사람|분|말|어).{0,14}(모르|못알|뭐라|말걸|물어|왔)/.test(t)) return { text: '통역을 열어 드릴게요. 상대방 말을 고르고, 서로 번갈아 말하면 들려줘요.', open: 'interp' };
  return null;
}
