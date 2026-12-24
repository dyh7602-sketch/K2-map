// 물어보기: 앱 안에 넣어 둔 사용법과 이 행사장 정보에서 답을 찾는다. 바깥 AI 서비스는 쓰지 않아서 돈이 들지 않고, 질문이 휴대폰 밖으로 나가지 않는다
import { distance, distanceText } from './geo.js';
import { startOf, timeText, minutes } from './duty.js';
const tidy = s => s.toLowerCase().replace(/[\s?!.,~“”"']/g, '');
/** [찾는 말, 답, 누구에게(w 근무자, o 총괄)] */
export const HELP = [
  [/긴급.*(해제|취소|잘못)|잘못.*긴급/, '긴급을 누른 사람은 화면에 나온 [긴급 해제]를 누르면 돼요. 상황실에서는 [해결됨]을 누르세요.'],
  [/긴급|응급|사고|비상|119/, '오른쪽 아래 빨간 [긴급]을 누르세요. 상황실에 사이렌이 울리고 가까운 순찰 3명이 길 안내를 받아요. 사람이 다쳤거나 불이 나면 먼저 119에 전화하세요.', 'w'],
  [/긴급|응급|사고|비상|119/, '긴급이 오면 위에 빨간 칸이 떠요. [지도에서 보기]로 가는 길을 보고, 끝나면 [해결됨]을 누르세요. 사람이 다쳤으면 119에 먼저 전화하세요.', 'o'],
  [/화장실.*(교대|가고|부탁)|교대/, '[말하기]를 누르고 “화장실 교대 부탁해요”라고 하세요. 가까운 근무자에게도 떠서, 오는 사람이 있으면 누가 몇 분 뒤에 오는지 알려 드려요.', 'w'],
  [/교대/, '근무자가 교대를 부탁하면 가까운 근무자에게도 떠요. 직접 보내려면 메시지에서 [가까운 사람 보내기]를 누르세요.', 'o'],
  [/실시간영상|영상|cctv|카메라/, '[사진]을 누르고 [실시간 영상]을 고르세요. 앱을 켜 둔 채로 있어야 하고, 내가 켰을 때만 상황실이 봐요.', 'w'],
  [/실시간영상|영상|cctv|카메라/, '근무자가 [사진] → [실시간 영상]을 켜면 상황실 지도 위에 저절로 떠요. 그림이 안 오면 9초쯤 뒤 다른 길로 받아요.', 'o'],
  [/사진/, '[사진]을 누르고 찍기나 앨범을 고르면 상황실로 바로 가요.', 'w'],
  [/포지션.*(등록|바꾸|옮기|넣)|자리.*(등록|바꾸|옮기)/, '지도에서 내 이름을 길게 누르세요. 지금 서 있는 곳에 포지션 이름을 넣을 수 있어요.', 'w'],
  [/포지션.*(등록|바꾸|옮기|넣|수정)/, '오른쪽 [+ 포지션]을 누르고 자리를 찍으세요. 이미 있는 포지션을 누르면 근무자를 볼 수 있고 [수정]으로 바꿔요.', 'o'],
  [/초대|링크|근무자.*(등록|추가|넣)/, '[근무자] 칸에서 [+ 근무자 등록하기]를 누르고 이름과 전화번호를 넣은 뒤 [문자로 링크 보내기]를 누르세요. 파일로 한꺼번에 올릴 수도 있어요.', 'o'],
  [/내보내|삭제|지우/, '[근무자] 칸에서 이름을 누르면 [내보내기]와 [근무자 삭제]가 있어요. 내보내면 기록은 남고, 삭제하면 이름과 기록이 지워져요.', 'o'],
  [/일지/, '맨 위 [일지]를 누르면 오늘 일지가 저절로 정리돼 있어요. 지난 일지는 [지난 업무 일지]에서 날짜를 누르세요.', 'o'],
  [/전체맵|다른근무자.*위치|동료.*위치/, '총괄이 허락한 사람만 오른쪽 위 [전체 맵 보기]가 나와요. 필요하면 상황실에 말해 주세요.', 'w'],
  [/전체맵/, '[근무자] 칸의 [전체 맵 볼 사람 정하기]에서 켜면 끌 때까지 그대로예요.', 'o'],
  [/블루투스|이어폰|ptt|동글|무전기/, '블루투스를 휴대폰에 연결한 뒤 [소리·버튼]에서 [버튼 정하기]를 누르고 쓸 버튼을 한 번 눌러 주세요. 그다음부터는 그 버튼을 누를 때만 말이 들어가요.'],
  [/배터리/, '화면이 켜져 있고 위치를 쓰는 동안 배터리가 더 닳아요. 쉴 때는 [더보기]의 [잠시 쉬기]를 누르세요.'],
  [/쉬|휴식/, '[더보기]에서 [잠시 쉬기]를 누르면 위치가 꺼져요. 다시 누르면 이어져요.', 'w'],
  [/나가|퇴근|끝/, '오른쪽 위 [나가기]를 누르면 근무가 끝나고 위치가 더 보이지 않아요.', 'w'],
  [/개인정보|위치.*(누가|보여|지워)|동의/, '위치는 근무 시작부터 나가기까지만 이 현장 상황실에 보여요. 쉬거나 나가면 바로 지워져요.'],
  [/행사장.*(바꾸|이동|옮기|목록)/, '오른쪽 아래 [행사장]을 누르면 등록한 행사장이 쭉 나와요. 이름을 누르면 그곳으로 가요.', 'o'],
];
/** c: { role, site, posts, places, me, post, workers, pos, faq, notices } → { text, go? } | null */
export function answer(q, c) {
  const t = tidy(q); if (!t) return null; const w = c.role === 'worker', where = /어디|위치|찾|가는길|어떻게가/.test(t);
  // 총괄이 이 행사장에 넣어 둔 질문과 답이 가장 먼저
  const lines = (c.faq ?? '').split('\n').map(l => /^\s*(.+?)\s*[:：=]\s*(.+)$/.exec(l)).filter(Boolean).map(m => ({ k: tidy(m[1]), v: m[2].trim() })).filter(l => l.k), own = lines.filter(l => t.includes(l.k) || l.k.split('/').some(k => k.length > 1 && t.includes(k))).sort((a, b) => b.k.length - a.k.length)[0]; if (own) return { text: own.v };
  const start = startOf(c.site, c.post); if (/몇시|언제|시작시간|출근/.test(t) && /근무|시작|출근|일/.test(t)) return { text: start ? `${w ? '내 ' : ''}근무 시작은 ${timeText(start)}예요. 5분 전까지 포지션에 와 주세요.` : '아직 근무 시작 시간이 정해지지 않았어요. 상황실에 물어보세요.' };
  if (w && /(내|나|제)(가)?(포지션|자리|근무지|일할|어디서)|어디서일/.test(t)) return c.post?.lat != null ? { text: `${c.site.name} ${c.post.name}이에요.${c.pos ? ` 지금 있는 곳에서 ${distanceText(distance(c.pos, c.post))}` : ''}`, go: c.post } : { text: '아직 포지션이 정해지지 않았어요. 상황실에 물어보세요.' };
  const spots = [...(c.posts ?? []), ...(c.places ?? [])].filter(p => p.lat != null && tidy(p.name).length > 1), hit = spots.filter(p => t.includes(tidy(p.name))).sort((a, b) => b.name.length - a.name.length)[0];
  if (!w && hit && /누구|누가|근무자/.test(t)) { const who = (c.workers ?? []).filter(x => x.post === hit.id).map(x => x.name); return { text: who.length ? `${hit.name}에는 ${who.join(', ')}님이 있어요.` : `${hit.name}에는 지금 근무자가 없어요.`, go: hit }; }
  if (!w) { const p = (c.workers ?? []).find(x => t.includes(tidy(x.name))); if (p && where) return { text: `${p.name}님은 ${(c.posts ?? []).find(x => x.id === p.post)?.name ?? '포지션 미정'}${p.pos ? '에 있어요.' : '이고, 지금 위치는 안 보여요.'}`, go: p.pos ?? null }; if (/몇명|인원/.test(t)) { const on = (c.workers ?? []).filter(x => x.pos).length; return { text: `${c.site.name}에 지금 위치가 보이는 근무자는 ${on}명, 모두 ${(c.workers ?? []).length}명이에요.` }; } }
  if (hit) return { text: `${hit.name}${c.pos ? `까지 ${distanceText(distance(c.pos, hit))}, 걸어서 ${minutes(distance(c.pos, hit))}분쯤이에요.` : '은(는) 지도에 표시해 드릴게요.'}`, go: hit };
  if (/지시|공지|전달/.test(t) && c.notices?.length) return { text: `가장 새 지시사항: ${c.notices.at(-1).text}` };
  const h = HELP.find(([re, , who]) => re.test(t) && (!who || who === (w ? 'w' : 'o'))); return h ? { text: h[1] } : null;
}
