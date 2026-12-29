// ON-지기2: 상황실 앱이 꺼져 있어도 근무자끼리 채팅창이 이어지게, 근무자가 자기 말을 동료도 보는 칸(peerchat)에 함께 올린다.
// 상황실이 켜져 있으면 상황실이 모은 채팅(map/chat)과 같은 말은 하나만 보인다. 상황실은 원래대로 log에서 모든 말을 받는다
import { NOT_SAY, agreed } from './chatroom.js'; import { secretly } from './relay.js'; import { workDay } from './journal.js';
const HUSH = /비밀|나만\s|나만$|\d{6}\s*-?\s*[1-8]\d{6}|비밀번호/, PHONE = /0\d{1,2}[\s.-]?\d{3,4}[\s.-]?\d{4}/g;
/** 내가 보낸 말 하나 → 동료 칸에 올릴 것({ n, t, at, k?, p? }) 또는 null. 상황실이 채팅창에 올리는 기준과 같다 */
export function peerLine(m, w, post = '') {
  if (!m || !w || m.from !== 'worker' || m.loose || NOT_SAY.includes(m.kind)) return null;
  const open = agreed(w) && !HUSH.test(m.text ?? ''), t = String(m.text ?? '').replace(PHONE, '(전화번호)').slice(0, 300);
  if (m.urgent) return { n: open ? w.name : '근무자', t: open && t.trim() ? t : '긴급 상황을 알렸어요', at: m.at, k: 'u', ...(post && { p: String(post).slice(0, 60) }) };
  if (!open || !t.trim() || secretly(m.text)) return null; return { n: String(w.name ?? '').slice(0, 40), t, at: m.at, ...(m.media && { f: m.media.clip || m.media.type === 'video' ? 'v' : 'p' }) /* 사진·영상: 받는 쪽이 작은 미리보기를 받아 온다 */ };
}
/** 상황실이 모은 채팅에 동료 칸의 오늘 말을 더한다(같은 말은 하나만) */
export function withPeers(chat, tree, now = Date.now()) {
  const ids = new Set(chat.map(c => c.id)), day = workDay(now), add = [], byId = new Map(chat.map(c => [c.id, c]));
  for (const [s, us] of Object.entries(tree?.peerchat ?? {})) for (const [u, l] of Object.entries(us ?? {})) for (const [id, c] of Object.entries(l ?? {})) if (c?.f && byId.get(id) && !byId.get(id).f) byId.set(id, Object.assign(byId.get(id), { f: c.f })); else if (c?.t && c.at && !ids.has(id) && workDay(c.at) === day) add.push({ id, site: s, w: u, n: c.n, t: c.t, at: c.at, ...(c.k && { k: c.k }), ...(c.p && { p: c.p }), ...(c.f && { f: c.f }) });
  return add.length ? [...chat, ...add].sort((a, b) => a.at - b.at) : chat;
}
/** 내 칸에서 지울 것: 오늘이 아닌 말 */
export const oldPeers = (mine, now = Date.now()) => Object.entries(mine ?? {}).filter(([, c]) => !c?.at || workDay(c.at) !== workDay(now)).map(([id]) => id);
