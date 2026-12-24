// 말로 시키기: 한 문장을 앱이 할 일로 바꾼다. 묻는 말이거나 모르는 말이면 null (답은 lib/ask.js가 찾는다)
import { relay } from './relay.js';
import { findPost, findSite, phoneText, solvedText, calledIn } from './staff.js';
import { shiftAsked } from './shift.js';
import { platesIn, carsSaid } from './cars.js';
const sq = s => String(s ?? '').replace(/\s/g, ''), batchim = c => { const n = c.charCodeAt(0) - 0xac00; return n >= 0 && n < 11172 ? n % 28 : -1; };
const ASKS = /어떻게|방법|하려면|려면|뭐야|뭔가요|무엇|무슨|왜|언제|몇\s*(시|분|명|개)|누가|누구|어디(서|에서|야|예요|에요|에 ?있|지|죠|$|\?)|인가요?|되나|될까|되는\s*거|가능|할 수|있나|있어\?|야\?|요\?$/;
const DO = /(해|줘|주세요|주라|달라|줄래|하자|할래|할게|켜|꺼|끄기|보기|보여|열어|연결|이동|가자|가줘|등록|추가|표시|보내|전해|전달|바꿔|바꾸|고쳐|넣어|정해|맞춰|시작|나갈|나가기|쉴래|쉬기|풀어|해제|만들|찍어|돌려|눌러|찾아|지워|빼)/;
/** 이름 끝의 조사를 뗀다: "정문이라고", "안내소로", "매표소를" */
export function bareName(s) {
  let t = s.trim().replace(/[“”"'.,!]/g, '').trim();
  t = t.replace(/\s*(?:이라고|라고|이라는|라는)$/, ''); const last = t.at(-1), prev = t.at(-2) ?? '';
  if (/으로$/.test(t) && batchim(t.at(-3) ?? '') > 0) t = t.slice(0, -2); else if (last === '로' && t.length > 2 && !/(통|도|대|경|진입|회전|활주|산책)로$/.test(t)) t = t.slice(0, -1); else if (last === '을' && batchim(prev) > 0 && t.length > 2 || last === '를' && batchim(prev) === 0) t = t.slice(0, -1);
  else if (last === '에' && t.length > 2) t = t.slice(0, -1);
  return t.trim().slice(0, 20);
}
const strip = (text, res) => { let t = ` ${text.trim()} `; for (const re of res) t = t.replace(re, ' '); return t.replace(/\s+/g, ' ').trim(); };
const VERB = /\s*(?:새로\s*)?(?:포지션|근무자|근무지|행사장|장소|건물|이름|자리|위치)?(?:으로|(?<![통도대경])로|을|를|에|이름)?\s*(?:새로\s*|좀\s*|빨리\s*|바로\s*)*(?:등록|추가|표시|저장|설정|지정|만들어|만들기|만들|넣어|넣기|찍어|찍기|정해|해)\s*(?:해|하|좀)?\s*(?:줘|주세요|줄래|주라|달라|줘요|볼래|놔|둬|자|요|주십시오)*[.!~]*\s*$/;
const HERE = /(?:지금|현재|내가|내|나의|제가|제|여기|이곳|요기|이 ?자리|서|있는|선|현|위치한|장소|위치|자리|곳|지점)(?:가|에|를|을|는|은|의|에서|에다가|에다|다가)?(?=\s|$)/g;
/** "지금 있는 내 장소 정문이라고 표시해줘" → 정문 */
export function hereName(text) { const t = text.replace(/현위치/g, '현 위치').replace(/내위치/g, '내 위치').replace(/[,.]/g, ' ').replace(VERB, ' '); return bareName(strip(t, [HERE, HERE, /\s(?:포지션|이름)(?:은|는|을|를|이|으로)?(?=\s)/g, /\s좀(?=\s)/g])); }
/** "오후 2시 반", "9시 30분", "14:00" → "14:00" */
export function clockIn(text) { const c = /(\d{1,2}):(\d{2})/.exec(text), W = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10, 열한: 11, 열두: 12 }, m = c ?? /(열한|열두|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|\d{1,2})\s*시(?!간)\s*(?:(\d{1,2})\s*분|(반))?/.exec(text); if (!m) return null; let h = W[m[1]] ?? +m[1]; const min = m[3] ? 30 : +(m[2] ?? 0); if (/오후|저녁|밤/.test(text) && h < 12) h += 12; if (/오전|아침|새벽/.test(text) && h === 12) h = 0; return h < 24 && min < 60 ? `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}` : null; }
const quote = s => s.trim().replace(/^[,:\s]+|[,\s]+$/g, '').replace(/(?:이?라고|다고|달라고|하라고|라고)$/, m => m === '달라고' ? '주세요' : m === '하라고' ? '해 주세요' : m === '다고' ? '다' : '').trim();
const TELL = /\s*(?:좀\s*)?(?:말해|말씀해|말 ?좀 ?해|전해|전달|전달해|공지|공지해|알려|보내|지시|지시해|무전해|방송해|해)\s*(?:줘|주세요|줄래|달라|주라|줘요|놔|둬)?[.!~]*\s*$/;
const TABS = [[/메시지|메세지|대화/, 'talk'], [/파일|사진함|받은사진|받은영상|보관함|저장(된|한)(영상|사진)|들어온(영상|사진)/, 'files'], [/지시사항|지시칸/, 'notice'], [/승인|허가/, 'gate'], [/행사장칸|행사장메뉴|행사장목록/, 'place'], [/근무자(목록|명단|칸|들)?(을|를)?(다|모두|전체)?(보|열)/, 'crew']];
/** 말 속에 나온 포지션 모두. “VIP 주차장”이 있으면 “주차장”은 따로 치지 않는다 */
export function postsIn(text, posts) { let t = sq(text).toLowerCase(); const out = []; for (const p of [...posts].sort((a, b) => b.name.length - a.name.length)) { const n = sq(p.name).toLowerCase(); if (n && t.includes(n)) { out.push(p); t = t.replaceAll(n, '#'); } } return out; }
/** c: { role: 'worker'|'owner', site, sites, posts, workers, soon: 초대한 이름들, me } */
/** "올림픽공원 지도 보여줘", "벡스코로 지도 옮겨줘" → { q: '올림픽공원' }. 장소 이름이 없으면 q가 비어 있다 */
const MAP = /(지도|(?<=\s|^)맵)/, SHOW = /(보여|보이게|열어|띄워|펼쳐|펴|옮겨|이동|가\s*(?:줘|자|주세요|볼래|보자)|넘어가|찾아|만들|그려|잡아|맞춰|켜|바꿔|연결)/;
export function mapAsked(raw) {
  if (!SHOW.test(raw) || /도면|일지|보고서|문자|링크|메시지/.test(raw)) return null; const map = MAP.test(raw), goes = /(?:으로|로)\s*(?:지도|맵)(?:를|을)?\s*(?:좀\s*)?(?:옮겨|이동)/.test(raw) || /(?:으로|로)\s*(?:좀\s*)?(?:가\s*(?:줘|자|주세요|보자)|이동|옮겨|넘어가)/.test(raw); if (!map && !goes) return null;
  let q = raw.replace(/[?!.,~"“”]/g, ' ').replace(/^\s*(?:온\s*(?:에이아이|ai|지기)|자|야|저기|그럼|그러면|그거|그)(?:야|아)?\s+/i, ' ').replace(/(?:3d|일반|입체)\s*(?=지도)/i, ' ').replace(/(?:의\s*)?(?:지도|맵)(?:를|을|로|에서|에|도|만)?(?=\s|$)/g, ' ').replace(/(?:지도|맵)(?=\s*(?:보여|열어|띄워|펼쳐))/g, ' ');
  q = q.replace(/\s*(?:보여|보이게|열어|띄워|펼쳐|펴|옮겨|이동|넘어가|찾아|만들어|만들|그려|잡아|맞춰|켜|바꿔|연결|가\s*(?=줘|자|주세요|볼래|보자)).*$/, ' ').replace(/(?<=\s|^)(?:좀|한번|빨리|바로|다시|나한테|저한테|화면에|크게|새로|어디야|어디에 있어|어디 있어|어디)(?=\s|$)/g, ' ').replace(/\s*(?:쪽|근처|부근|주변|있는 ?곳|행사장)(?:으로|로|을|를|에)?\s*$/, '').replace(/\s+/g, ' ').trim();
  if (goes || /(?:으로|을|를)$/.test(q)) q = bareName(q); if (/(화장실|약국|편의점|주차장?|카페|식당|은행|병원)$/.test(q) && !/\s/.test(q)) return null; return { q: q.slice(0, 30), make: /만들|그려/.test(raw), map };
}
export function command(text, c) {
  const raw = text.trim(), t = sq(raw), w = c.role === 'worker'; if (!t) return null;
  const who = () => [...(c.workers ?? [])].filter(x => x.name && t.includes(sq(x.name))).sort((a, b) => t.indexOf(sq(a.name)) - t.indexOf(sq(b.name)) || b.name.length - a.name.length)[0] ?? null, on = !/꺼|끄|그만|숨|안보이|취소/.test(t);
  if (solvedText(raw) || /긴급.{0,4}(해제|취소|풀어)/.test(t) && !ASKS.test(raw)) return { do: 'solve', who: w ? null : who() };
  /* “나래한테 정문으로 오라고 전해줘” */ const to = relay(raw, c.workers ?? [], c.posts ?? []); if (to) return !w && to.all ? { do: 'all', text: to.text } : !w && to.list.length === 1 && !to.post && !to.none.length ? { do: 'tell', who: to.list[0], text: to.text } : { do: 'relay', ...to };
  if (/숙지|전파사항|전달사항/.test(t)) { const m = /(?:숙지\s*(?:내용|사항)?|전파\s*사항|전달\s*사항)\s*(?:에다가|에다|에|으로|로|은|는)?\s*[:,]?\s*(.*)$/.exec(raw), adds = /추가|등록|올려|넣어|적어|전해|전파해|알려/.test(t) && !/^(보여|열어|알려|읽어)/.test(sq(m[1])), body = quote(m[1].replace(TELL, '').replace(/\s*(?:이라고|라고|을|를)?\s*(?:추가|등록|올려|넣어|적어|전파해).*$/, '')); if (adds && body) return { do: 'brief', text: body }; if (/보여|열어/.test(t)) return { do: 'brief', text: '' }; if (!ASKS.test(raw) && m[1].trim().length > 3 && !/알려|읽어/.test(t)) return { do: 'brief', text: body || m[1].trim() }; return null; }
  const came = carsSaid(raw, c.cars ?? []); if (came.length) return { do: 'carIn', cars: came };
  if (!w && /차|번호판|주차/.test(t) && !/공지|전체에게|근무자/.test(t)) { const plates = platesIn(raw); if (plates.length) { const drop = /지워|빼|취소|안온|안와/.test(t); return { do: drop ? 'carDrop' : 'cars', plates, label: /vip|브이아이피|귀빈/i.test(t) ? 'VIP' : /구급|응급/.test(t) ? '구급차' : /공연|출연|가수/.test(t) ? '출연자' : /납품|화물|하역/.test(t) ? '화물' : '', posts: postsIn(raw, c.posts ?? []) }; } }
  const sh = !w && /(근무|일하|서고).{0,14}(휴식|쉬|쉴)|(휴식|쉬).{0,14}근무|밀어내기|교대(표|조)?.{0,6}(만들|짜|시작|정해|돌려)/.test(t) && (!ASKS.test(raw) || /\d.*근무/.test(raw)) ? shiftAsked(raw, c.posts ?? [], [...(c.workers ?? []).map(x => x.name), ...(c.soon ?? [])]) : null; if (sh) return { do: 'shift', ...sh };
  if (ASKS.test(raw) && !/(알려|보여)\s*(줘|주세요)/.test(raw) || !DO.test(t)) return null;
  if (/(음성|소리)(으로)?만/.test(t)) return { do: 'hear', on: true, only: true };
  if (/음성|소리|읽어/.test(t) && /켜|듣|들려|읽어|바꿔/.test(t) && !/보고|일지|이전|다시/.test(t)) return { do: 'hear', on }; if (/글(로|자로)만|소리.{0,3}(꺼|끄)|음성.{0,3}(꺼|끄)/.test(t)) return { do: 'hear', on: false };
  if (/3d|입체|쓰리디/i.test(t) || /일반지도|평면/.test(t)) return { do: 'solid', on: /3d|입체|쓰리디/i.test(t) && on }; if (/장소이름|가게이름|건물이름/.test(t) && /켜|꺼|끄|보여|숨/.test(t)) return { do: 'names', on };
  if (/(사용|이용)(법|방법|설명)|설명서|기능.{0,3}(목록|보여)/.test(t)) return { do: 'open', what: 'guide' };
  if (/^(이제|앞으로|우리)?(말로|음성으로|목소리로)(하자|대화하자|대화할래|답해줘|말해줘|얘기하자|해줘)/.test(t)) return { do: 'aiVoice', on: true }; if (/^(이제|앞으로|우리)?(글로|글자로)(하자|대화하자|대화할래|답해줘|얘기하자|해줘)/.test(t)) return { do: 'aiVoice', on: false }; if (/마이크/.test(t) && /(연결|켜|허용|확인)/.test(t)) return { do: 'mic' }; if (/(ai|에이아이|네|너의?|온지기)목소리|말(로|하지)?(는거)?(그만|하지마)|조용히/i.test(t) && /(꺼|끄|켜|그만|하지마|조용)/.test(t)) return { do: 'aiVoice', on: /켜/.test(t) };
  if (w && /포지션/.test(t) && /(지워|삭제|없애)/.test(t)) return { do: 'dropMine' };
  if (!w && /지도/.test(t) && /(만들|그려|띄워|펼쳐|잡아|맞춰)/.test(t) && !/도면/.test(t)) { const m = mapAsked(raw); return m?.q && !/(내|나|제|저|현재|지금)\s*(위치|자리|주변|근처)|근무자|사람들|여기|이곳|포지션|우리|^(나|내|현재|지금)$/.test(raw.replace(m.q, x => /내|나|근무자|여기|이곳|우리|위치|사람|포지션/.test(x) ? x : '')) ? { do: 'placeMap', q: m.q, make: m.make } : { do: 'makeMap' }; }
  const here = /여기|이곳|이자리|현위치|현재위치|내위치|지금위치|내자리|내장소|지금있는|내가있는|서있는|지금내/.test(t), makes = /등록|추가|표시|저장|넣어|만들|찍어|정해|지정|이라고|라고해/.test(t);
  if (here && makes && !/행사장(으로|을|를|을새로)?(등록|만들|추가)|전해|전달|말해|에게|한테/.test(t)) { const place = /장소이름|건물|가게/.test(t), name = hereName(raw); return { do: 'here', name: name.replace(/^(?:장소|건물)\s*/, ''), place }; }
  if (w) {
    if (/긴급|비상벨|상황발생/.test(t) && /눌러|보내|울려|알려/.test(t)) return { do: 'sos' };
    if (/실시간영상|라이브/.test(t)) return { do: 'cast', on }; if (/사진|영상|카메라/.test(t) && !/상황실에/.test(t)) return { do: 'photo' };
    if (/쉴래|쉬기|잠시쉬|휴식(할|하|시작)/.test(t)) return { do: 'rest', on: true }; if (/다시근무|근무다시|휴식(끝|그만)/.test(t)) return { do: 'rest', on: false }; if (/나가기|나갈게|나갈래|퇴근(할|하|해)|근무(끝|종료)/.test(t)) return { do: 'leave' };
    if (/전체(맵|지도)/.test(t)) return { do: 'fullMap', on }; if (/행사장/.test(t) && /열어|보여|보기|이동|연결/.test(t)) return { do: 'mySite' };
    if (/길.{0,4}(안내)?.{0,3}(지워|꺼|그만|끝)/.test(t)) return { do: 'noWay' };
    if (/(가는|가까운|빠른)?길.{0,4}(알려|안내|찾아|보여)|(으로|로|까지|한테|에게)(안내|데려)/.test(t)) return { do: 'way', text: raw };
    const m = /^(?:상황실|총괄|팀장)(?:님)?(?:에게|한테|에|께)?\s+(.+)$/.exec(raw); if (m && TELL.test(m[1])) { const body = quote(m[1].replace(TELL, '')); if (body) return { do: 'say', text: body }; }
    if (/화장실|교대/.test(t) && /부탁|불러|요청|해줘/.test(t)) return { do: 'say', text: /화장실/.test(t) ? '화장실 교대 부탁해요' : '교대 부탁해요' };
    const call = calledIn(raw, c.workers ?? [], c.posts ?? []); if (call && TELL.test(raw)) { const n = call.worker?.name ?? '', rest = raw.replace(/^(?:모두|모든 ?근무자|전체|전원|다들)(?:에게|들에게|한테|께)?\s*/, '').replace(n ? new RegExp(`^${[...sq(n)].join('\\s*')}(?:님|씨)?(?:에게|한테)?\\s*`) : /^$/, ''), body = quote(rest.replace(TELL, '')); if (body) return { do: 'radio', who: n, text: body }; }
    return who() ? null : placeMap(raw, here);
  }
  // ---- 총괄 ----
  if (/(배운|익힌|습득한|학습한)(것|거|내용|일)/.test(t) && /(보여|열어|알려|확인)/.test(t)) return { do: 'learned' };
  if (/(승인|허가|허락)/.test(t) && /(해|줘|시켜)/.test(t) && !/(칸|열어|보여|거두|취소|다시)/.test(t)) return { do: 'approve', text: raw };
  { const m = /^(?:새\s*)?(\S{2,10}?)(?:님|씨)?(?:을|를)?\s*(?:새로운\s*)?총괄(?:로|으로)?\s*(?:초대|등록|추가|넣)/.exec(raw) ?? /총괄(?:로|으로|에|을|를)?\s*(\S{2,10}?)(?:님|씨)?(?:을|를)?\s*(?:초대|등록|추가|넣)/.exec(raw); if (m) return { do: 'coInvite', name: /^(새|새로|한명|다른|함께)$/.test(m[1]) ? '' : m[1] }; }
  if (/일지/.test(t) && /(pdf|피디에프|내려받|다운)/i.test(t)) return { do: 'press', what: 'jPdf' }; if (/일지/.test(t) && /(카톡|카카오|보내|공유)/.test(t)) return { do: 'press', what: 'jShare' }; if (/일지/.test(t) && /저장/.test(t)) return { do: 'press', what: 'jSave' };
  if (/근무자/.test(t) && /(파일|명단|엑셀|서류)/.test(t) && /(올려|올리|넣|등록)/.test(t)) return { do: 'open', what: 'crewFile' };
  if (/(서류|계획서|매뉴얼)/.test(t) && /(올려|올리|넣|등록|추가)/.test(t) && !/근무자/.test(t)) return { do: 'press', what: 'docFile' };
  if (/(근무자|사람|등록된|모두|전부)/.test(t) && /(모두|전부|다|싹)/.test(t) && /(내보내|나가게|퇴장)/.test(t)) return { do: 'press', what: 'wipePeople' };
  if (/포지션/.test(t) && /(모두|전부|다|싹)/.test(t) && /(지워|삭제|없애)/.test(t)) return { do: 'press', what: 'dropAll' }; if (/(지워|삭제|없애)/.test(t) && !/(이름|메시지|기록|차)/.test(t)) { const p = findPost(raw, c.posts ?? []); if (p && !who()) return { do: 'dropPost', post: p }; }
  if (/회사/.test(t) && /(목록|명단|등록칸|화면|관리)/.test(t) && /(보여|열어)/.test(t)) return { do: 'press', what: 'company' };
  if (/총괄/.test(t) && /위치/.test(t) && /(보이|보여|숨|감|안보|가려|공개|못보)/.test(t) && !/(어디|어떻게|방법|\?|뭐|누구)/.test(raw)) return { do: 'chiefShow', on: !/(숨|감[춰추]|안보|못보|보이지않|가려|비공개|안보이)/.test(t) };
  if (/(보관|저장)(기간|을|하는기간)?/.test(t) && /(개월|달|년|일)(동안|으로|간|까지|만|정도)?/.test(t) && /해|바꿔|늘려|줄여|보관|저장/.test(t) && !/(며칠|얼마|어떻게|몇)/.test(t)) { const N = { 한: 1, 두: 2, 세: 3, 석: 3, 네: 4, 여섯: 6, 일: 1, 이: 2 }, m = /(\d+|한|두|세|석|네|여섯|일|이)(개월|달|년|일)/.exec(t); if (m) { const n = N[m[1]] ?? +m[1], days = m[2] === '년' ? n * 365 : m[2] === '일' ? n : n === 1 ? 30 : n === 3 ? 90 : n * 30; if (days > 0) return { do: 'keep', days: Math.min(730, days) }; } }
  if (/행사/.test(t) && /(끝내|종료|마무리|마감)/.test(t) && /(줘|해|하자|할게|내자)/.test(t) && !/(어떻게|언제|끝나는날)/.test(t)) return { do: 'endEvent' };
  if (/(문자|초대|링크)/.test(t) && /(모두|전부|다|싹|한번에|한꺼번에|명단|근무자들)/.test(t) && /(보내|날려|돌려|발송)/.test(t)) return { do: 'sendAll' };
  if (/(실시간)?영상/.test(t) && /(저장|녹화|담)/.test(t) && /(꺼|켜|하지마|그만|시작|멈춰)/.test(t)) return { do: 'reel', on: !/(꺼|하지마|그만|멈춰)/.test(t) };
  const all = /^(?:전체|모두|모든\s*근무자|전원|다들|근무자들?|전\s*근무자)(?:들)?\s*(?:에게|한테|께|들에게|들한테)\s*(.+)$/.exec(raw); if (all && TELL.test(all[1])) { const body = quote(all[1].replace(TELL, '')); if (body) return { do: 'all', text: body }; }
  if (/전체관리|모든행사장/.test(t)) return { do: 'whole' };
  if (/알려/.test(t) && /(근무자|사람|인원).{0,6}(위치|현황|상태|업무)/.test(t)) return null;
  const p = who(), post = findPost(raw, c.posts ?? []);
  if (/오간(말|대화|내용)|주고받은|나눈(말|대화)|대화(내용|기록)|한말(을)?(보|정리|모)/.test(t)) return { do: 'diary', who: p };
  if (p) {
    const n = [...sq(p.name)].join('\\s*'), body = new RegExp(`${n}(?:님|씨)?\\s*(?:에게|한테|께)\\s*(.+)$`).exec(raw)?.[1];
    if (/전체(맵|지도)/.test(t)) return { do: 'viewer', who: p, on }; if (/내보내/.test(t)) return { do: 'out', who: p }; if (/삭제|지워/.test(t)) return { do: 'drop', who: p };
    if (post && /이동|보내|옮겨|배치|가라고|가게|으로가|로가/.test(t)) return { do: 'move', who: p, post };
    if (body && TELL.test(body)) { const say = quote(body.replace(TELL, '')); if (say) return { do: 'tell', who: p, text: say }; }
    if (/말할|말하기|불러|연결|통화|무전/.test(t)) return { do: 'talk', who: p }; if (/보여|찾아|보기|가줘|이동/.test(t) && !/알려/.test(t)) return { do: 'see', who: p }; if (/알려/.test(t)) return null; // 위치나 하는 일을 묻는 말
  }
  const hm = clockIn(raw); if (hm && /(시작|출근|근무시간)/.test(t) && /해|정|맞|바꿔|등록|넣/.test(t)) return { do: 'start', hm, post };
  const re = /^(.*?)\s*(?:포지션)?\s*(?:이름)?(?:을|를)?\s+(\S.*?)(?:으로|로)\s*(?:이름)?\s*(?:을|를)?\s*(?:바꿔|바꾸|고쳐|변경)/.exec(raw);
  if (/행사장이름|근무지이름/.test(t) && /바꿔|바꾸|고쳐|변경|정해/.test(t)) { const m = /이름(?:을|를)?\s*(.+?)(?:으로|로|라고)?\s*(?:바꿔|바꾸|고쳐|변경|정해)/.exec(raw); if (m) return { do: 'renameSite', name: bareName(m[1]) }; }
  if (re) { const from = findPost(re[1], c.posts ?? []); if (from) return { do: 'renamePost', post: from, name: bareName(re[2]) }; }
  if (/근무자/.test(t) && /등록|추가|넣어|만들/.test(t)) { if (/파일|서류|엑셀/.test(t)) return { do: 'open', what: 'crewFile' }; const tel = /01\d[\d\s.-]{7,12}\d/.exec(raw), phone = tel ? phoneText(tel[0]) : ''; let rest = raw.replace(tel?.[0] ?? '\0', ' ').replace(VERB, ' '); if (post) rest = rest.replace(new RegExp(`${[...sq(post.name)].join('\\s*')}(?:에|으로|로)?`, 'i'), ' '); const name = bareName(strip(rest, [/\s(?:새|새로운|근무자)(?:로|를|을|으로|는|은|에)?(?=\s)/g, /\s(?:전화번호|번호|포지션)(?:는|은|에|로)?(?=\s)/g])).replace(/(?:님|씨)$/, ''); return { do: 'crew', name: /^[가-힣A-Za-z0-9 ]{2,20}$/.test(name) ? name : '', phone, post }; }
  if (/도면/.test(t) && /올려|올리|등록|넣|겹|합/.test(t)) return { do: 'open', what: 'plan' };
  if (/행사장|전시장|근무지|축제|경기장/.test(t) && /등록|추가|만들|찾아/.test(t)) return { do: 'newSite', q: strip(raw.replace(VERB, ' '), [/\s(?:새|새로운|새로|행사장|근무지)(?:을|를|으로|로)?(?=\s)/g, /\s(?:찾아|찾아서|좀)(?=\s)/g]).replace(/\s*(?:행사장|근무지)$/, '').replace(/(?<=[가-힣])(?:을|를)$/, m => m) };
  const x = findSite(raw, c.sites ?? []); if (x && !/일지|보고서/.test(t) && /연결|이동|넘어|가줘|가자|열어|보여|바꿔|전환|띄워/.test(t) && !post) { const m = MAP.test(raw) ? mapAsked(raw) : null, a = sq(m?.q), b = sq(x.name); /* 이름이 조금만 겹치는 다른 곳이면 그곳 지도를 찾는다 */ if (!m?.q || b.includes(a) || a.includes(b)) return { do: 'goSite', site: x }; return { do: 'placeMap', q: m.q, make: false }; }
  if (/일지|보고서/.test(t) && /정리|작성|써|만들|요약/.test(t)) return { do: 'report', site: x };
  if (/일지/.test(t)) return { do: 'open', what: 'journal' }; if (/보고/.test(t) && /읽어/.test(t)) return { do: 'open', what: 'brief' }; if (/소리|블루투스/.test(t)) return { do: 'open', what: 'sound' }; if (/기록/.test(t) && /남겨|적어|해줘/.test(t)) { const m = /^(.+?)(?:이?라고|다고)?\s*(?:을|를)?\s*(?:일지에\s*)?기록/.exec(raw); if (m) return { do: 'record', text: m[1] }; }
  for (const [r, tab] of TABS) if (r.test(t) && /보여|열어|보기|가줘/.test(t)) return { do: 'open', what: tab }; if (/내위치/.test(t)) return { do: 'open', what: 'me' }; if (/행사장(보기|보여|으로가)/.test(t)) return { do: 'open', what: 'site' };
  if (/포지션|자리/.test(t) && makes) { const n = bareName(strip(raw.replace(VERB, ' '), [/\s(?:새|빈|새로운)(?=\s)/g, /\s(?:포지션|자리)(?:을|를|으로|에)?(?=\s)/g])); return { do: 'post', name: n }; }
  if (post && /보여|찾아/.test(t)) return { do: 'seePost', post };
  return placeMap(raw, here);
}
function placeMap(raw, here) { const m = mapAsked(raw); if (!m) return null; if (here || /내\s*(주변|근처)/.test(raw)) return m.map ? { do: 'placeMap', q: '', me: true } : null; if (/^(전체|전부|모두|모든)$/.test(m.q)) return { do: 'whole' }; return m.q.length > 1 ? { do: 'placeMap', q: m.q, make: false } : m.map ? { do: 'placeMap', q: '' } : null; }
