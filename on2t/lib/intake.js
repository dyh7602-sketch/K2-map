// 온이에 올린 파일을 읽고 무엇에 쓸지 정한다: 근무자 명단, 안전 계획서(행사 이름·장소·날짜·포지션), 그 밖의 글. 모두 이 기기 안에서만 읽는다
import { tablesOf, crewRows } from './crewfile.js';
import { docText, overview } from './docs.js';
import { placeQueries } from './venues.js';
const PLAN = /계획|매뉴얼|지침|안내서|개요|운영안|제안서|시나리오/, sq = s => String(s ?? '').replace(/\s/g, '');
const SPOT = /^(제?\d+)?([동서남북정후중앞뒷옆]{1,3}문\d*|.{0,9}(입구|출구|출입구|게이트|주차장|안내소|안내데스크|종합안내|의무실|응급의료소|본부석?|상황실|통제소|매표소|검표소|무대|객석|체험관|체험장|판매장|판매구역|부스|푸드존|먹거리존|대기실|대기줄|화장실|하역장|창고|홀|광장|삼거리|사거리|교차로|횡단보도|순찰|초소|전시관|전시장|행사장입구|포토존|미아보호소|흡연구역|물품보관소)\s?[A-Za-z0-9가-하]?)$/;
const NOT = /^(합계|소계|총계|계|구분|비고|인원|배치|장소|위치|구역|포지션|담당|성명|이름|연락처|번호|업무|임무|내용|시간|\d+|-+)$/;
/** 표와 글에서 포지션 이름: "정문 | 3명", "주차장 A: 2명", 배치 칸 */
export function postsIn(tables, text, crew = []) {
  const out = [], add = s => { const n = String(s ?? '').replace(/\(.*?\)/g, ' ').replace(/^[\s\d.)①-⑳•·○●□■\-]+(?=[가-힣A-Za-z])/, '').replace(/[:：,]\s*$/, '').replace(/\s+/g, ' ').trim(); if (n.length < 2 || n.length > 16 || NOT.test(sq(n)) || out.some(o => sq(o) === sq(n))) return; out.push(n); };
  for (const c of crew) add(c.post);
  for (const rows of tables) { let at = -1; for (const r of rows) { const head = r.findIndex(c => /^(배치(장소|구역|위치)?|근무(지|장소|위치)|포지션|초소|배치포지션|담당구역)$/.test(sq(c))); if (head >= 0 && r.some((c, i) => i !== head && /^(인원|배치인원|인원수|업무|임무|담당업무|주요임무|성명|이름|근무자|비고|시간|근무시간|번호|연번|no\.?|구분|연락처|전화번호|담당|담당자)$/i.test(sq(c)))) { at = head; continue; } if (at >= 0 && r[at] && r.filter(Boolean).length > 1) for (const c of r[at].split(/\s*[,/]\s*/)) add(c); else if (!r.some(c => /[:：]$/.test(c ?? ''))) for (const c of r) if (c && SPOT.test(sq(c)) && r.some(d => /^\d{1,3}\s*(명|인)$/.test(d ?? ''))) add(c); } }
  for (const m of text.matchAll(/(?:^|[\n,·|])\s*[-•○]?\s*([가-힣A-Za-z0-9 ]{2,14}?)\s*[:：(|]?\s*\d{1,3}\s*(?:명|인)(?=[\s),·|\n]|$)/g)) if (SPOT.test(sq(m[1]))) add(m[1]);
  return out.slice(0, 40);
}
/** "2027. 5. 1.(토) ~ 5. 5.(수)", "2027년 4월 25일부터 5일" → { from, to } (그날 0시, 23:59) */
export function daysIn(s, now = Date.now()) {
  if (!s) return null; let y = null, last = null; const got = []; for (const m of s.matchAll(/(?:(20\d\d|'\d\d)\s*[.년\-/]\s*)?(?<!\d)(\d{1,2})\s*[.월\-/]\s*(\d{1,2})(?!\d|\s*[:시])/g)) { if (m[1]) y = +m[1].replace("'", '20'); const mo = +m[2], d = +m[3]; if (mo < 1 || mo > 12 || d < 1 || d > 31) continue; got.push([mo, d]); last = m.index + m[0].length; }
  if (!got.length) return null; const n = new Date(now), told = y !== null; y ??= new Date(n.getFullYear(), got.at(-1)[0] - 1, got.at(-1)[1], 23, 59).getTime() < now - 30 * 864e5 ? n.getFullYear() + 1 : n.getFullYear(); if (got.length === 1) { const m = /^\s*일?\s*\.?\s*(?:\([^)]*\))?\s*[~\-–]\s*(\d{1,2})\s*(?:일|\.|\()/.exec(s.slice(last)); if (m && +m[1] >= got[0][1] && +m[1] < 32) got.push([got[0][0], +m[1]]); }
  const [a, b] = [got[0], got.at(-1)], cross = b[0] < a[0] ? 1 : 0; /* 해를 넘기는 행사: 적힌 해는 시작한 해, 짐작한 해는 끝나는 해 */ return { from: new Date(cross && !told ? y - 1 : y, a[0] - 1, a[1]).getTime(), to: new Date(cross && told ? y + 1 : y, b[0] - 1, b[1], 23, 59, 59).getTime() };
}
/** 지도에서 찾아볼 말들: 이름부터, 그다음 괄호 안 주소 */
export function placeWords(s) {
  if (!s) return []; const inside = [...s.matchAll(/\(([^)]{4,60})\)/g)].map(m => m[1].trim()), main = s.replace(/\([^)]*\)/g, ' ').split(' / ')[0].replace(/\s+/g, ' ').trim(), road = [main, ...inside].flatMap(t => /((?:[가-힣]+(?:특별시|광역시|도|시|군|구|읍|면)\s+)+[가-힣0-9]+(?:로|길|동|리)\s*\d*(?:번길)?\s*\d*(?:-\d+)?)/.exec(t)?.[1] ?? []);
  return [...new Set([...placeQueries({ place: main, area: '' }).slice(0, 1), ...road, main, ...inside].map(x => x.trim()).filter(x => x.length > 1))].slice(0, 5);
}
export async function intake(bytes, name, known = [], now = Date.now()) {
  const tables = await tablesOf(bytes), { text, cut } = await docText(bytes, name), facts = Object.fromEntries(overview([{ name, text }])), plan = PLAN.test(name) || Object.keys(facts).length >= 3 || Object.keys(facts).length === 2 && !!facts['장소'];
  let crew = crewRows(tables, known); if (plan) crew = crew.filter(c => /^01/.test(c.phone) && /^[가-힣]{2,5}$|^[A-Za-z .]{3,20}$/.test(c.name) && !/(소방서|경찰서|병원|보건소|시청|구청|군청|센터|지구대|파출소)$/.test(c.name));
  const title = (facts['행사 이름'] ?? '').split(' / ')[0].trim() || name.replace(/\.\w+$/, '').replace(/[_\-]+/g, ' ').replace(/\s*(안전|관리|실행|운영|세부)*\s*(계획서?|매뉴얼|안내서|개요).*$/, '').trim();
  return { file: name, photo: !!bytes.photo, cutPages: !!bytes.cutPages, kind: plan ? 'plan' : crew.length ? 'crew' : 'text', crew, posts: postsIn(tables, plan ? text : '', crew), title: title.slice(0, 30), place: placeWords(facts['장소']), days: plan ? daysIn(facts['날짜와 시간'], now) : null, facts, text, cut };
}
/** 파일을 올리며, 또는 올린 뒤에 한 말 → 'crew' 근무자만, 'all' 모두, 'doc' 서류로만 저장 */
export function wants(said) {
  const t = sq(said); if (!t) return null; if (/(어떻게|방법|하려면|안돼|안되|왜)/.test(t)) return null;
  if (/(서류|파일|계획서)(로|로만|만)?(저장|보관|넣어|기억)/.test(t) && !/(근무자|명단|등록)/.test(t)) return 'doc';
  if (/(근무자|명단|이름|사람|직원|요원|인원).{0,14}(등록|넣어|올려|추가)/.test(t) && !/(지도|행사장).{0,8}만들/.test(t)) return 'crew';
  if (/(지도|행사장|포지션|축제장).{0,12}(만들|등록|넣어|세팅|잡아)/.test(t) || /^(이대로|이걸로|그대로|이거)?(다|모두|전부|싹|알아서|자동으로)?(만들어|세팅|넣어|해)(줘|주세요)/.test(t)) return 'all';
  if (/^(이대로|그대로|이거)?(다|모두|전부)?등록(해|시켜)?(줘|주세요|하자)?/.test(t)) return 'ok'; return /^(네|응|어|그래|좋아|맞아|오케이|ok|예)(요|그렇게해줘|해줘|맞아)?$/i.test(t) ? 'ok' : null;
}
