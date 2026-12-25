// 근무자 한 사람의 오늘 일정과 알림. 30분 전과 5분 전에 알린다
import { clockIn } from './command.js';
export const BEFORE = [30, 5];
const two = n => String(n).padStart(2, '0'), dayStart = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
export const hmText = (t, now) => { const d = new Date(t), h = d.getHours(), m = d.getMinutes(), gap = Math.round((dayStart(t) - dayStart(now)) / 864e5); return `${gap === 1 ? '내일 ' : gap > 1 ? `${d.getMonth() + 1}월 ${d.getDate()}일 ` : ''}${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${m ? ` ${m}분` : ''}`; };
/** "3시", "오후 2시 반", "30분 뒤", "내일 9시" → 시각. 오전·오후를 안 말했으면 다가오는 쪽 */
export function timeIn(text, now) {
  const later = /(?:(\d{1,2})\s*시간)?\s*(?:(\d{1,3})\s*분)?\s*(?:뒤|후|있다가)/.exec(text); if (later && (later[1] || later[2])) return now + (Number(later[1] ?? 0) * 60 + Number(later[2] ?? 0)) * 6e4;
  const hm = clockIn(text); if (!hm) return null; let [h, m] = hm.split(':').map(Number), base = dayStart(now); if (/내일/.test(text)) base += 864e5; else if (/모레/.test(text)) base += 2 * 864e5; let t = base + (h * 60 + m) * 6e4;
  if (t <= now && base === dayStart(now)) { if (h < 12 && !/오전|아침|새벽|\d:\d\d/.test(text) && t + 432e5 > now) t += 432e5; else t += 864e5; } return t;
}
const TIME = /(내일|모레|오늘)?\s*(오전|오후|아침|점심|저녁|밤|새벽)?\s*(\d{1,2}:\d{2}|(열한|열두|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|(?<!\d)\d{1,2})\s*시(?!간|장|청|민|설|작|험)\s*(\d{1,2}\s*분|반)?|(\d{1,2}\s*시간)?\s*(\d{1,3}\s*분)?\s*(뒤|후|있다가))\s*(에는|에|까지|부터|쯤|이고|이야)?/;
const ASK = /(알림|알려|깨워|기억|일정|스케줄|저장|잊지|리마인드)/, END = /\s*(?:을|를|이|가|도)?\s*(?:있(?:어|다|습니다|거든)요?|라고|하라고|할\s*(?:거|것|일)(?:야|이야|예요)?|하기로\s*했어요?|해야\s*(?:돼|해|함)요?)?\s*[.,!]*$/;
/** "3시 무대 점검 알려줘", "9시 개장, 12시 점심, 3시 점검 저장해줘" → [{ at, text }] */
export function parsePlans(raw, now) {
  /* “2시부터 4시까지 주차장 근무” → 2시, “주차장 근무 (오후 4시까지)” */ const t = raw.trim().replace(/([^\s,]+\s*시(?:\s*(?:\d{1,2}\s*분|반))?)\s*(?:부터|에서)\s*((?:오전|오후)?\s*(?:열한|열두|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|\d{1,2})\s*시(?:\s*(?:\d{1,2}\s*분|반))?)\s*까지\s*(.+?)(?=\s*(?:을|를)?\s*(?:내|제|나의)?\s*(?:일정|스케줄)|\s*(?:알려|저장|등록|기억)|$)/, (m, a, b, what) => `${a} ${what}〔${b.replace(/\s+/g, '').replace('시', '\u3000')}까지〕`); if (!ASK.test(t) || !TIME.test(t) || /(취소|지워|삭제|빼)/.test(t) || /(뭐|언제|몇|무엇|어때|누구|\?)/.test(t)) return [];
  const body = t.replace(/^(오늘\s*)?(내|나의|제)?\s*(오늘\s*)?(일정|스케줄)(은|이|에)?\s*[,:]?\s*/, '').replace(/\s*(이렇게|이거|이걸|다|좀|꼭)?\s*(일정(에|으로)?|스케줄(에|로)?)?\s*(알림\s*(을|도)?\s*)?(알려|깨워|기억해|저장해|저장|넣어|등록해|잊지\s*않게|알림)\s*(줘|주세요|해줘|해주세요|둬|놔|달라고|부탁해|맞춰줘|설정해줘)?요?[.!\s]*$/, '');
  const starts = [...body.matchAll(new RegExp(TIME.source, 'g'))].map(m => m.index), out = []; starts.forEach((s, i) => { const part = body.slice(s, starts[i + 1] ?? body.length), at = timeIn(TIME.exec(part)[0], now); let text = part.replace(TIME, ' ').replace(/^\s*(?:그리고|,|이랑|하고)\s*/, '').replace(/\s*(?:,|그리고|이랑)\s*$/, '').trim(); if (!text && i === 0) text = body.slice(0, s).trim(); text = text.replace(/\s*(?:을|를)?\s*(?:내|제|나의)?\s*(?:오늘\s*)?(?:일정|스케줄)(?:에|으로|로|표에)?\s*(?:등록|추가|저장|넣기)?(?:해서?)?\s*(?:줘|주세요)?\s*$/, '').replace(/\s+(?:내|제|나의)$/, '').replace('〔', ' (').replace('〕', ')').replace(/\u3000/g, '시'); text = text.replace(END, '').replace(/\s*(?:을|를)$/, '').trim(); if (at) out.push({ at, text: (text || '일정').slice(0, 60) }); }); return out;
}
export const isPlanAsk = t => /(일정|스케줄)/.test(t) && /(뭐|알려|보여|있|말해|어떻게|언제|\?|정리)/.test(t) && !TIME.test(t), isPlanDrop = t => /(일정|스케줄|알림)/.test(t) && /(취소|지워|삭제|빼)/.test(t);
/** 지금 울려야 할 알림. done은 이미 울린 표시 "id/분"의 모음. 늦게 켠 앱은 지난 알림을 한 번만 울린다 */
export function duePlans(plans, now, done) { const out = []; for (const p of plans) { if (p.at <= now) continue; const left = (p.at - now) / 6e4, m = BEFORE.filter(b => left <= b).at(-1); if (!m || p.made && p.at - p.made <= m * 6e4) continue; if (done.has(`${p.id}/${m}`)) continue; for (const b of BEFORE) if (b >= m) done.add(`${p.id}/${b}`); out.push({ ...p, min: m }); } return out; }
/** 상황실: 메시지에서 근무자마다의 일정을 모은다 */
export function plansOf(log, worker = null) { const gone = new Set(log.filter(m => m.kind === '일정취소').map(m => m.ref)); return log.filter(m => m.kind === '일정' && !gone.has(m.id) && (!worker || m.worker === worker)).map(m => ({ id: m.id, worker: m.worker, site: m.site, at: Number(m.ref), text: m.text.replace(/^.*? · /, ''), made: m.at })).filter(p => p.at > 0).sort((a, b) => a.at - b.at); }
export const planLine = (p, now) => `${hmText(p.at, now)} ${p.text}`; export const onDay = (plans, now) => plans.filter(p => new Date(p.at).toDateString() === new Date(now).toDateString()); export { two };
