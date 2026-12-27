// 채팅창에서 고른 말을 업무 일지에 넣기: 그대로 옮기지 않고, 같은 사람과 이어서 나눈 말은 한 줄로 짧게 정리한다. 없는 일은 지어내지 않는다
import { polish, termOf } from './report.js';
import { isSpecial } from './journal.js';
const EMPTY = /^(네|넵|예|응)?[\s,.!]*((확인|알겠|수고|감사)(했어요|했습니다|습니다|어요|하셨습니다|합니다)?)?[.!~\s]*$/, SENT = /^(사진|영상)을 보냈어요$/, HOT = /민원|소란|파손|이상 징후|유실물|위해요소|우려|부상|응급|화재|미아|폭행/, GAP = 9e5;
export const MOVED = '대화:';
/** 목소리만 있고 아직 글이 없는 말. 이 글은 일지에 넣지 않는다 */ export const wordless = t => /목소리로 말했어요[.\s]*$/.test(String(t ?? ''));
/** 일지로 옮긴 말의 번호들. 저절로 쓰는 일지에 두 번 나오지 않게 한다 */
export const movedIds = records => new Set((records ?? []).flatMap(r => String(r.raw ?? '').startsWith(MOVED) ? r.raw.slice(MOVED.length).split(' ').filter(Boolean) : []));
const hot = m => !!(m.urgent || m.text && (isSpecial(m.text) || HOT.test(termOf(m.text) ?? '')));
/** 긴 말은 중요한 마디(사고·민원·숫자·조치)만 남긴다. 낱말을 새로 지어내지 않는다 */
const CHAT = /^(네|예|아|어|음|저기|저|그|근데|그런데|그래서|그리고|일단|지금|혹시|진짜|아니|있잖아요?|제가 보니까|제 생각에는?)[\s,]+/, weigh = s => (termOf(s) ? 6 : 0) + (/\d/.test(s) ? 2 : 0) + (/완료|조치|요청|필요|출동|통제|안내|이동|점검|도착|발생|확인|신고/.test(s) ? 3 : 0) - (/^(그냥|뭐|아무튼|어쨌든)/.test(s) ? 3 : 0);
export function gist(t, max = 42) {
  let s = t.replace(/\s+/g, ' ').trim(); for (let i = 0; i < 4; i++) s = s.replace(CHAT, ''); if (s.length <= max) return s; const bits = s.split(/(?<=[.!?])\s+|,\s*|(?<=[가-힣](?:는데요?|은데요?|인데요?|거든요|고요|구요|아서|어서|해서|니까|지만))\s+/).map(b => b.trim().replace(CHAT, '')).filter(b => b.length > 1); if (bits.length < 2) return s;
  const top = [...bits.keys()].sort((a, b) => weigh(bits[b]) - weigh(bits[a]) || a - b), take = []; let n = 0; for (const i of top) { if (take.length && (n + bits[i].length > max || weigh(bits[i]) < 1)) continue; take.push(i); n += bits[i].length; if (take.length === 3) break; } return take.sort((a, b) => a - b).map(i => bits[i].replace(/[.!?]+$/, '').replace(/(는데요?|거든요)$/, '음')).join(', ');
}
const short = t => { const s = gist(t).split(', ').map(x => polish(x).replace(/[.\s]+$/, '')).join(', '); return s.length > 60 ? `${s.slice(0, 58)}…` : s; };
/** list: [{ id, at, who, post, all, text, media, urgent, resolved, tower, file }] → [{ at, text, special, ids }] */
export function digest(list) {
  /* 특이사항감과 보통 일은 나눈다. 상황실의 말, 대답, 사진은 바로 앞 일에 붙인다 */ const groups = []; for (const m of [...list].sort((a, b) => a.at - b.at)) { const t = (m.text ?? '').trim(), key = m.all ? '*' : m.who, g = groups.findLast(g => g.key === key), sp = m.tower || m.file || !t || SENT.test(t) || EMPTY.test(t) ? null : hot(m); if (g && m.at - g.last < GAP && (sp === null || g.sp === null || g.sp === sp)) { g.sp ??= sp; g.list.push(m); g.last = m.at; } else groups.push({ key, sp, last: m.at, list: [m] }); }
  return groups.map(g => {
    const parts = [], put = s => { if (s && !parts.includes(s)) parts.push(s); }; let pics = 0, clips = 0, ok = false;
    for (const m of g.list) { if (m.media === 'video') clips++; else if (m.media) pics++; if (m.file) { put(`자료 “${m.text}” 전달함`); continue; } const t = (m.text ?? '').trim(); if (!t || SENT.test(t) || wordless(t)) continue; if (m.paper) { put(m.paper); continue; } if (EMPTY.test(t)) { ok = true; continue; } if (m.tower) { put(`상황실 ${m.all ? '전달' : '지시'}: ${short(t)}`); continue; } const k = termOf(t), s = short(t); put(`${m.urgent ? '[긴급] ' : ''}${k && !s.includes(k) ? `${k}(${s})` : s}${m.urgent && m.resolved ? ', 상황 종료' : ''}`); }
    if (ok) put('확인함'); const seen = [pics && `사진 ${pics}장`, clips && `영상 ${clips}건`].filter(Boolean).join(', '); if (seen) parts.length ? parts.push(`(${seen})`) : parts.push(`현장 ${seen} 보고함`);
    const one = g.list.find(m => !m.all), name = g.key === '*' ? '전체 근무자' : `${one?.post ? `${one.post} ` : ''}${g.key}`, body = parts.join(' → ').replace(/ → \(/g, ' (');
    return { at: g.list[0].at, text: `${name}: ${body}`, special: g.list.some(m => !m.tower && hot(m)), ids: g.list.map(m => m.id) };
  });
}
