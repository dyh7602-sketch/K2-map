// 사용 기간: 근무자가 들어올 때 고르고, 상황실이 허가할 때 정한다. 끝나면 저절로 나간다. 남긴 말과 사진은 그대로 있다
const two = n => String(n).padStart(2, '0'), NIGHT = 6 * 36e5; // 밤샘 근무가 자정에 끊기지 않게 마지막 날 다음 아침 6시까지 쓴다
export const dayIso = t => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
export const dayStart = iso => new Date(`${iso}T00:00:00`).getTime(), dayEnd = iso => new Date(`${iso}T23:59:59`).getTime();
const md = t => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
export const termText = w => w?.free ? '기간 상관없음' : !w?.till ? '' : w.from && dayIso(w.from) !== dayIso(w.till) ? `${md(w.from)} ~ ${md(w.till)}` : md(w.till);
/** 이 기간으로 해도 되는지. 되면 '', 안 되면 까닭. limit: 근무자가 넘을 수 없는 행사 끝나는 날 */
export function termWrong(t, now, { limit = null, first = null } = {}) {
  if (t?.free) return ''; if (!t?.till) return '기간을 선택해 주세요.'; if (t.from && dayIso(t.from) > dayIso(t.till)) return '끝나는 날이 시작하는 날보다 빨라요.'; if (dayIso(t.till) < dayIso(now)) return '이미 지난 날짜예요.';
  if (limit && dayIso(t.till) > dayIso(limit)) return `행사 기간(${md(limit)}까지)을 넘을 수 없어요.`; if (first && t.from && dayIso(t.from) < dayIso(first)) return `행사는 ${md(first)}부터예요.`; return '';
}
export const termOver = (w, now) => !w?.free && !!w?.till && now > w.till + NIGHT;
export const termEarly = (w, now) => !w?.free && !!w?.from && dayIso(now) < dayIso(w.from);
/* 저장소 규칙이 신청서에 새 칸을 받지 않아서, 고른 기간을 전화번호 칸 뒤에 여섯 글자로 붙여 보낸다: 010-1234-5678~fz0fz2 */
const dayNo = t => { const d = new Date(t); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }, noIso = n => new Date(n * 864e5).toISOString().slice(0, 10);
/** 등록할 때 정한 기간을 링크에 넣는 여섯 글자 */ export const termCode = t => t?.till ? [t.from ?? t.till, t.till].map(v => dayNo(v).toString(36).padStart(3, '0')).join('') : '', codeTerm = c => { const { from, till } = unpackTerm(`~${c ?? ''}`); return till ? { from, till } : null; };
export const packTerm = (phone, t) => t?.till ? `${phone ?? ''}~${[t.from ?? t.till, t.till].map(v => dayNo(v).toString(36).padStart(3, '0')).join('')}` : phone ?? '';
export function unpackTerm(text) { const [phone, c] = String(text ?? '').split('~'); if (!/^[0-9a-z]{6}$/.test(c ?? '')) return { phone }; return { phone, from: dayStart(noIso(parseInt(c.slice(0, 3), 36))), till: dayEnd(noIso(parseInt(c.slice(3), 36))) }; }
/* 회사 사용 기간. 저장소의 until은 앱이 정말 닫히는 때다. 남은 날 숫자가 0이 되고 8시간 뒤에 닫힌다 (사용자 말, 2027-01-01). 규칙을 새로 게시하지 않아도 되게, 코드의 날수에 8시간(⅓일)을 더해 둔다 */
export const CLOSE = 8 * 36e5, daysLeft = (until, now) => Math.max(0, Math.ceil((until - CLOSE - now) / 864e5)), plusClose = n => n + CLOSE / 864e5, wholeDays = x => Math.max(1, Math.floor(x + 1e-6));
