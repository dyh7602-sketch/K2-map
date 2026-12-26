// 근무자도 함께 보는 채팅창: 오늘 말풍선으로 한 말을 모은다. 상황실 앱이 저장소의 map/{행사장}/chat 에 최근 것만 올린다
import { workDay } from './journal.js'; import { secretly } from './relay.js';
/** 채팅창이 적힌 동의 글을 보여 주기 시작한 때. 그 전에 동의한 사람의 말은 동료에게 보이지 않고, 다음에 들어올 때 다시 묻는다 */
export const AGREED_FROM = Date.UTC(2026, 11, 25, 21, 49), agreed = w => w.asked >= AGREED_FROM || w.consent >= AGREED_FROM;
/** 말이 아니라 표시인 것 */
export const NOT_SAY = ['이름', '포지션삭제', '차량', '차량취소', '일정', '일정취소', '포지션추가', '포지션이름', '차량추가', '차량수정', '차량삭제', '말삭제', '계약서명', 'AI'];
const HUSH = /비밀|나만\s|나만$|\d{6}\s*-?\s*[1-8]\d{6}|비밀번호/, PHONE = /0\d{1,2}[\s.-]?\d{3,4}[\s.-]?\d{4}/g; export const ROOM_MAX = 60;
/** ok(w): 채팅창에 이름과 말이 보이는 것에 동의했는가 → [{ id, w, n, t, at, k }] k: 'a' 상황실이 모두에게, 'u' 긴급(p 자리, x 해제됨, lat·lng 총괄과 부총괄의 긴급이면 그 위치) */
export function room(S, site, now, ok = () => true, eye = null) {
  const day = workDay(now), on = x => workDay(x.at) === day, out = [];
  /* 상황실이 한 사람에게만 말한 뒤 5분 안에 그 사람이 한 말은 개인톡의 대답으로 보고 동료에게 보이지 않는다 */ const direct = S.log.filter(m => m.from === 'tower' && m.kind === '호출' && on(m)), answer = m => direct.some(d => d.worker === m.worker && m.at >= d.at && m.at - d.at < 3e5);
  for (const m of S.log) {
    if (m.from !== 'worker' || !on(m) || NOT_SAY.includes(m.kind)) continue; const w = S.workers.find(x => x.id === m.worker); if (!w || (m.site ?? w.site) !== site) continue; const open = ok(w) && !HUSH.test(m.text ?? ''), clean = String(m.text ?? '').replace(PHONE, '(전화번호)').slice(0, 300);
    /* 긴급은 모두에게 울린다: 누가, 어디서, 무슨 일인지. 새 동의 글에 동의하지 않은 사람이면 이름과 내용은 빼고 긴급이라는 것과 자리만 */ if (m.urgent) { const p = S.posts?.find(q => q.id === w.post)?.name; out.push({ id: m.id, w: w.id, n: open ? w.name : '근무자', t: open && clean ? clean : '긴급 상황을 알렸어요', at: m.at, k: 'u', ...(p && { p }), ...(m.resolved ? { x: true } : open && w.chief && w.pos && { lat: w.pos.lat, lng: w.pos.lng }) }); continue; }
    if (!open || !m.text?.trim() || answer(m) || /* 지정해서 한 말은 상황실과 두 사람만 */ eye !== 'all' && m.worker !== eye && secretly(m.text)) continue; out.push({ id: m.id, w: w.id, n: w.name, t: clean, at: m.at });
  }
  /* 총괄이 울린 긴급: 해제할 때까지 총괄의 위치도 함께. 해제하면 없어진다 */ const sos = S.sites?.find(x => x.id === site)?.sos; if (sos) out.push({ id: sos.id, w: 'boss', n: sos.by, t: sos.t, at: sos.at, k: 'u', ...(sos.lat != null && { lat: sos.lat, lng: sos.lng }) });
  for (const n of S.notices) if (n.site === site && n.to === 'all' && n.text && on(n)) out.push({ id: n.id, n: '상황실', t: n.text.slice(0, 300), at: n.at, k: 'a' });
  return out.sort((a, b) => a.at - b.at).slice(-ROOM_MAX);
}
/** 지금 울리고 있는 긴급 가운데 내가 알 것. 뒤이어 알린 상황(more)도 함께. mine: 내가 울렸거나 내가 출동하는 것은 따로 보여 주므로 뺀다 */
export function alarms(list, { me, going = null, hidden = new Set(), now }) { return list.filter(c => c.k === 'u' && !c.x && c.w !== me && c.id !== going && !hidden.has(c.id) && now - c.at < 72e5).map(c => ({ ...c, more: list.filter(y => y.w === c.w && !y.k && y.at > c.at).at(-1)?.t ?? '' })).reverse(); }
