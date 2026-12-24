// AI에게 물어보기: 앱 안에 넣어 둔 사용법, 안전 지식, 이 행사장 정보에서 답을 찾는다. 바깥 AI 서비스는 쓰지 않아서 돈이 들지 않고, 질문이 휴대폰 밖으로 나가지 않는다
import { distance, distanceText } from './geo.js';
import { startOf, timeText, minutes } from './duty.js';
import { safety } from './safety.js';
import { GUIDE } from './guide.js';
import { turnOf, reliefAt } from './shift.js';
const tidy = s => s.toLowerCase().replace(/[\s?!.,~“”"']/g, '');
/** [찾는 말, 답, 누구에게(w 근무자, o 총괄)] */
export const HELP = [
  [/긴급.*(해제|취소|잘못)|잘못.*긴급/, '긴급을 누른 사람은 화면에 나온 [긴급 해제]를 누르면 돼요. 상황실에서는 [해결됨]을 누르세요.'],
  [/긴급|응급|사고|비상|119/, '오른쪽 아래 빨간 [긴급]을 누르세요. 상황실에 사이렌이 울리고 가까운 순찰 3명이 길 안내를 받아요. 사람이 다쳤거나 불이 나면 먼저 119에 전화하세요.', 'w'],
  [/긴급|응급|사고|비상|119/, '긴급이 오면 위에 빨간 칸이 떠요. [지도에서 보기]로 가는 길을 보고, 끝나면 [해결됨]을 누르세요. 사람이 다쳤으면 119에 먼저 전화하세요.', 'o'],
  [/화장실.*(교대|가고|부탁)|교대/, '[말하기]를 누르고 “화장실 교대 부탁해요”라고 하세요. 가까운 근무자에게도 떠서, 오는 사람이 있으면 누가 몇 분 뒤에 오는지 알려 드려요.', 'w'],
  [/교대표|밀어내기|교대.{0,4}(만들|짜|시작|순서)/, '[행사장] 칸의 [교대표]에서 포지션과 사람을 고르고, 한 번에 근무할 시간을 적은 뒤 [교대 시작]을 누르세요. “정문 안내소에 김하늘 한솔 이바다, 1시간 근무 30분 휴식”처럼 말해도 돼요.', 'o'],
  [/교대/, '근무자가 교대를 부탁하면 가까운 근무자에게도 떠요. 직접 보내려면 메시지에서 [가까운 사람 보내기]를 누르세요.', 'o'],
  [/실시간영상|영상|cctv|카메라/, '[사진]을 누르고 [실시간 영상]을 고르세요. 앱을 켜 둔 채로 있어야 하고, 내가 켰을 때만 상황실이 봐요.', 'w'],
  [/실시간영상|영상|cctv|카메라/, '근무자가 [사진] → [실시간 영상]을 켜면 상황실 지도 위에 저절로 떠요. 그림이 안 오면 9초쯤 뒤 다른 길로 받아요.', 'o'],
  [/사진/, '[사진]을 누르고 찍기나 앨범을 고르면 상황실로 바로 가요.', 'w'],
  [/포지션.*(등록|바꾸|옮기|넣)|자리.*(등록|바꾸|옮기)/, '지도에서 내 이름을 1초쯤 길게 누르면 묻는 칸이 떠요. 거기 나온 순서대로 [네, 등록할게요] → 이름 적기 → [등록]을 누르면 지금 서 있는 곳에 들어가요. “지금 있는 내 위치를 정문으로 등록해 줘”라고 말해도 돼요.', 'w'],
  [/포지션.*(등록|바꾸|옮기|넣|수정)/, '오른쪽 [+ 포지션]을 누르고 지도를 콕 찍은 뒤 이름을 적으세요. “지금 있는 내 위치를 정문으로 등록해 줘”라고 말해도 돼요. 이미 있는 포지션을 누르면 근무자를 볼 수 있고 [수정]으로 바꿔요.', 'o'],
  [/도면/, '[행사장] 칸에서 [행사장 도면 파일 올리기]로 사진을 올리고 [지도 위에 겹쳐 하나로 보기]를 누르세요. 그다음 [두 곳 눌러 맞추기]로 도면과 지도의 같은 자리를 차례로 누르면 딱 맞아요.', 'o'],
  [/동료|다른근무자.*(말|부르|불러)|무전/, '[말하기]를 누르고 “이바다님, 정문으로 와 주세요”처럼 동료 이름이나 “모두”로 시작해 말하세요. 같은 행사장 근무자 모두와 상황실에 들려요.', 'w'],
  [/한사람|한명에게|개별|개인.*말/, '지도나 [근무자]에서 이름을 누르면 그 사람만 보이고 바로 말하거나 글로 보낼 수 있어요. ✕를 누르면 다시 모두 보여요.', 'o'],
  [/전체.*(말|전달)|모두에게/, '아래 [전체에게 말하기]를 누르고 말하세요. 근무자 모두에게 말풍선과 소리로 가요.', 'o'],
  [/행사장.*(등록|추가|만들|찾)/, '오른쪽 위 [+ 행사장 등록]을 누르고 이름을 찾아 누르세요. “킨텍스 5홀 행사장 등록해 줘”라고 말해도 돼요.', 'o'],
  [/초대|링크|근무자.*(등록|추가|넣)/, '[근무자] 칸에서 [+ 근무자 등록하기]를 누르고 이름과 전화번호를 넣은 뒤 [문자로 링크 보내기]를 누르세요. 파일로 한꺼번에 올릴 수도 있어요.', 'o'],
  [/내보내|삭제|지우/, '[근무자] 칸에서 이름을 누르면 [내보내기]와 [근무자 삭제]가 있어요. 내보내면 기록은 남고, 삭제하면 이름과 기록이 지워져요.', 'o'],
  [/일지/, '맨 위 [일지]를 누르면 오늘 일지가 저절로 정리돼 있어요. 지난 일지는 [지난 업무 일지]에서 날짜를 누르세요.', 'o'],
  [/전체맵|다른근무자.*위치|동료.*위치/, '총괄이 허락한 사람만 오른쪽 위 [전체 맵 보기]가 나와요. 필요하면 상황실에 말해 주세요.', 'w'],
  [/전체맵/, '[근무자] 칸의 [전체 맵 볼 사람 정하기]에서 켜면 끌 때까지 그대로예요.', 'o'],
  [/블루투스|이어폰|ptt|동글|무전기/, '블루투스를 휴대폰에 연결한 뒤 [소리·버튼]에서 [버튼 정하기]를 누르고 쓸 버튼을 한 번 눌러 주세요. 그다음부터는 그 버튼을 누를 때만 말이 들어가고, 근무자가 누르면 모든 근무자와 상황실에 들려요.'],
  [/배터리/, '화면이 켜져 있고 위치를 쓰는 동안 배터리가 더 닳아요. 쉴 때는 [더보기]의 [잠시 쉬기]를 누르세요.'],
  [/쉬|휴식/, '[더보기]에서 [잠시 쉬기]를 누르면 위치가 꺼져요. 다시 누르면 이어져요.', 'w'],
  [/나가|퇴근|끝/, '오른쪽 위 [나가기]를 누르면 근무가 끝나고 위치가 더 보이지 않아요.', 'w'],
  [/개인정보|위치.*(누가|보여|지워)|동의/, '위치는 근무 시작부터 나가기까지만 이 현장 상황실에 보여요. 쉬거나 나가면 바로 지워져요.'],
  [/행사장.*(바꾸|이동|옮기|목록)/, '오른쪽 아래 [행사장]을 누르면 등록한 행사장이 쭉 나와요. 이름을 누르면 그곳으로 가요.', 'o'],
];
/** 낱말이 얼마나 겹치는지로 사용 설명서에서 가장 가까운 것을 찾는다 */
const pairs = s => { const o = new Set(); for (let i = 0; i < s.length - 1; i++) o.add(s.slice(i, i + 2)); return o; }, FILL = /어떻게|해야|하려면|하는|방법|알려|주세요|줘|되나요|되나|돼|하지|하죠|싶어요?|싶은데|이거|그거|지금|나는|내가|좀|기능|있어요?|뭐야|무엇|요$/g;
export function lookup(q) { const t = tidy(q).replace(FILL, ''), a = pairs(t); if (a.size < 2) return null; let best = null; for (const [, list] of GUIDE) for (const [name, how] of list) { const n = pairs(tidy(name)), h = pairs(tidy(how)); let v = 0; for (const x of a) v += n.has(x) ? 1 : h.has(x) ? .35 : 0; v /= a.size; if (v > (best?.v ?? 0)) best = { v, name, how }; } return best?.v >= .5 ? best : null; }
const KINDS = [[/화장실|변소/, 'toilets', '화장실'], [/편의점/, 'convenience', '편의점'], [/약국|병원|응급실/, 'health', '약국·병원'], [/주차/, 'parking', '주차장'], [/은행|현금|atm/, 'bank', '은행'], [/지하철|역/, 'subway', '역'], [/경찰|파출소|소방서/, 'guard', '경찰·소방'], [/식당|밥집|음식점|먹을/, 'food', '식당'], [/카페|커피/, 'cafe', '카페']];
/** "오후 2시 30분 (10분 뒤)" */
export const whenText = (at, t) => { const d = new Date(at), m = Math.max(0, Math.round((at - t) / 6e4)); return `${timeText(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`)}(${m < 1 ? '곧' : m < 60 ? `${m}분 뒤` : `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''} 뒤`})`; };
/** 한 사람의 교대를 말로 */
export function turnText(g, name, t, post, me = true) {
  const v = turnOf(g, name, t); if (!v) return null; const who = me ? '' : `${name}님은 `, w = whenText(v.at, t);
  if (v.post === null) return `${who}지금 쉬는 차례예요. ${w}에 ${post(v.to)}(으)로 ${v.who ? `${v.who}님과 교대하러 ` : ''}${me ? '가 주세요' : '가요'}.`;
  return `${who}지금 ${post(v.post)} 근무예요. ${v.by ? `${v.by}님이 ${w}에 교대하러 와요.` : `${w}에 끝나요.`}${v.to ? ` 그다음은 ${post(v.to)}(으)로 옮겨요.` : v.by ? ' 그다음은 쉬는 차례예요.' : ''}`;
}
/** c: { role, site, posts, places, me, post, workers, pos, faq, notices } → { text, go? } | null */
export function answer(q, c) {
  const t = tidy(q); if (!t) return null; const w = c.role === 'worker', where = /어디|위치|찾|가는길|어떻게가/.test(t);
  // 총괄이 이 행사장에 넣어 둔 질문과 답이 가장 먼저
  const lines = (c.faq ?? '').split('\n').map(l => /^\s*(.+?)\s*[:：=]\s*(.+)$/.exec(l)).filter(Boolean).map(m => ({ k: tidy(m[1]), v: m[2].trim() })).filter(l => l.k), own = lines.filter(l => t.includes(l.k) || l.k.split('/').some(k => k.length > 1 && t.includes(k))).sort((a, b) => b.k.length - a.k.length)[0]; if (own) return { text: own.v };
  // 교대
  const shifts = c.shifts ?? [], postOf = id => (c.posts ?? []).find(p => p.id === id)?.name ?? '포지션', now = c.now ?? Date.now();
  if (/교대|바꿔줄|쉬는시간|언제쉬|몇시까지|다음근무|다음차례/.test(t) && !/교대표.{0,4}(만들|어떻게|짜)|부탁|화장실/.test(t)) {
    const named = [...new Set(shifts.flatMap(g => g.people ?? g.rows.map(r => r.name)))].find(n => t.includes(tidy(n))), who = named ?? (w ? c.me?.name : null), g = who && shifts.find(x => turnOf(x, who, now)); if (g) return { text: turnText(g, who, now, postOf, !named || named === c.me?.name && w) };
    const at = (c.posts ?? []).filter(p => t.includes(tidy(p.name))).sort((a, b) => b.name.length - a.name.length)[0], gp = at && shifts.find(x => reliefAt(x, at.id, now)); if (gp) { const r = reliefAt(gp, at.id, now); return { text: r.next ? `${at.name}은(는) 지금 ${r.now ? `${r.now}님` : '아무도 없고'}, 다음은 ${r.next}님이 ${whenText(r.at, now)}에 와요.` : `${at.name}은(는) 지금 ${r.now ?? '아무도 없는'}님 차례이고, 다음 교대는 정해지지 않았어요.` }; }
    if (/언제|몇시|누가|누구|다음/.test(t)) { if (!w && shifts.length) { const list = shifts.flatMap(g => [...new Set(g.posts ?? g.rows.map(r => r.post))].map(id => [id, reliefAt(g, id, now)])).filter(x => x[1]?.next).sort((a, b) => a[1].at - b[1].at).slice(0, 4); if (list.length) return { text: `다음 교대예요. ${list.map(([id, r]) => `${postOf(id)}: ${r.next}님 ${whenText(r.at, now)}`).join(', ')}` }; } return { text: w ? '아직 교대표가 없거나 내 이름이 들어 있지 않아요. 상황실에 물어보세요.' : '아직 교대표가 없어요. [행사장] 칸의 [교대표]에서 만들어 주세요.' }; }
  }
  const calm = /긴급.{0,6}(언제|어떻게|누르|눌러)|긴급.{0,4}(해제|취소)/.test(t) ? null : safety(t); if (calm) return { text: calm.text, sos: w && calm.sos };
  const start = startOf(c.site, c.post); if (/몇시|언제|시작시간|출근/.test(t) && /근무|시작|출근|일/.test(t)) return { text: start ? `${w ? '내 ' : ''}근무 시작은 ${timeText(start)}예요. 5분 전까지 포지션에 와 주세요.` : '아직 근무 시작 시간이 정해지지 않았어요. 상황실에 물어보세요.' };
  if (w && /(내|나|제)(가)?(포지션|자리|근무지|일할|어디서)|어디서일/.test(t)) return c.post?.lat != null ? { text: `${c.site.name} ${c.post.name}이에요.${c.pos ? ` 지금 있는 곳에서 ${distanceText(distance(c.pos, c.post))}` : ''}`, go: c.post } : { text: '아직 포지션이 정해지지 않았어요. 상황실에 물어보세요.' };
  if (/행사장?(이름|어디|주소)|여기가?어디/.test(t) && c.site) return { text: `지금 행사장은 “${c.site.name}”이에요.${(c.posts ?? []).length ? ` 포지션은 ${c.posts.length}개: ${c.posts.slice(0, 12).map(p => p.name).join(', ')}` : ''}`, go: c.site.center };
  if (/포지션/.test(t) && /몇개|뭐가|무엇|목록|비어|빈/.test(t)) { const empty = (c.posts ?? []).filter(p => c.vacant?.(p)); return { text: /비어|빈/.test(t) ? empty.length ? `근무자가 없는 포지션은 ${empty.length}개예요: ${empty.map(p => p.name).join(', ')}` : '비어 있는 포지션이 없어요.' : `포지션은 ${(c.posts ?? []).length}개예요: ${(c.posts ?? []).map(p => p.name).join(', ')}` }; }
  if (c.fest && /축제|행사/.test(t) && /언제|기간|몇월|어디|무슨|어떤|소개|설명/.test(t)) return { text: `${c.fest.name}: ${c.fest.area ?? ''} ${c.fest.place ?? ''}${c.fest.month ? `, ${c.fest.month}월에 열려요` : ''} (문화체육관광부 2026년 지역축제 자료). 정확한 날짜와 시간은 주최 측에 확인해 주세요.` };
  const spots = [...(c.posts ?? []), ...(c.places ?? [])].filter(p => p.lat != null && tidy(p.name).length > 1), hit = spots.filter(p => t.includes(tidy(p.name))).sort((a, b) => b.name.length - a.name.length)[0];
  if (!w && hit && /누구|누가|근무자/.test(t)) { const who = (c.workers ?? []).filter(x => x.post === hit.id).map(x => x.name); return { text: who.length ? `${hit.name}에는 ${who.join(', ')}님이 있어요.` : `${hit.name}에는 지금 근무자가 없어요.`, go: hit }; }
  if (!w) { const p = (c.workers ?? []).find(x => t.includes(tidy(x.name))); if (p && where) return { text: `${p.name}님은 ${(c.posts ?? []).find(x => x.id === p.post)?.name ?? '포지션 미정'}${p.pos ? '에 있어요.' : '이고, 지금 위치는 안 보여요.'}`, go: p.pos ?? null }; if (/몇명|인원/.test(t)) { const on = (c.workers ?? []).filter(x => x.pos).length; return { text: `${c.site.name}에 지금 위치가 보이는 근무자는 ${on}명, 모두 ${(c.workers ?? []).length}명이에요.` }; } }
  if (hit) return { text: `${hit.name}${c.pos ? `까지 ${distanceText(distance(c.pos, hit))}, 걸어서 ${minutes(distance(c.pos, hit))}분쯤이에요.` : '은(는) 지도에 표시해 드릴게요.'}`, go: hit };
  const k = where || /가까운|근처/.test(t) ? KINDS.find(([re]) => re.test(t)) : null; if (k && c.near) { const v = c.near(k[1])[0]; if (v) return { text: `가까운 ${k[2]}: ${v.name === k[2] ? '' : `${v.name}, `}${distanceText(v.meters)}, 걸어서 ${minutes(v.meters)}분쯤이에요. (지도에 있는 것 가운데 가장 가까운 곳)`, go: v }; return { text: `지도에서 가까운 ${k[2]}${(k[2].charCodeAt(k[2].length - 1) - 0xac00) % 28 ? "을" : "를"} 못 찾았어요. ${w ? '상황실에 물어보세요.' : '[행사장] 칸의 [지도에 장소 이름 넣기]로 넣어 두면 근무자가 물을 때 알려 드려요.'}` }; }
  if (/지시|공지|전달/.test(t) && c.notices?.length) return { text: `가장 새 지시사항: ${c.notices.at(-1).text}` };
  const h = HELP.find(([re, , who]) => re.test(t) && (!who || who === (w ? 'w' : 'o'))); if (h) return { text: h[1] }; const g = lookup(q); return g ? { text: `${g.name}: ${g.how}` } : null;
}
