// 근로계약서: 내용을 만들고 A4 한 장에 그린다. 상시근로자 5인 미만과 5인 이상은 법이 다르게 적용되는 곳이 있어서 글이 달라진다
import { wrap } from './paper.js';
/** 최저임금(시간급). 새 해가 되면 더 적는다. 고용노동부 고시: 2026년 10,320원, 2027년 10,700원 */
export const WAGE = { 2026: 10320, 2027: 10700 };
export const PAYS = ['시급', '일급', '월급'], INS = [['work', '고용보험'], ['harm', '산재보험'], ['old', '국민연금'], ['sick', '건강보험']];
export const BLANK = { size: 'under', biz: '', ceo: '', addr: '', tel: '', from: '', till: '', place: '', job: '행사장 안전 관리', days: '계약 기간의 매일', t1: '09:00', t2: '18:00', rest: '60', off: '일요일', pay: '일급', amt: '', extra: '', tax: 'work', payday: '근무가 끝난 뒤 14일 안', payway: '근로자 이름의 은행 계좌로 보냄', ins: { work: true, harm: true, old: false, sick: false }, note: '' };
const won = n => `${Number(String(n).replace(/\D/g, '') || 0).toLocaleString('ko-KR')}원`, day = d => { const [y, m, n] = String(d).split('-').map(Number); return y && m && n ? `${y}년 ${m}월 ${n}일` : ''; }, mins = t => { const [h, m] = String(t).split(':').map(Number); return Number.isFinite(h) ? h * 60 + (m || 0) : null; };
/** 세금(d.tax). free: 사업소득 3.3%(소득세 3% + 지방소득세 0.3%), work: 근로소득세 */
/** 떼는 돈과 받는 돈(10원 아래는 버림). 근로소득세는 일급일 때만 셈한다: (일급 − 15만 원) × 6% × 45%, 1,000원이 안 되면 0원. 월급은 간이세액표라 셈하지 않는다 → { gross, tax, local, net } | null */
export function dealTax(d) { const n = Number(String(d.amt).replace(/\D/g, '')), cut = v => Math.floor(v / 10 + 1e-6) * 10; if (!n || !d.tax) return null; let gross = n, tax; if (d.tax === 'free') { if (d.pay === '시급') gross = Math.round(n * hours(d)); if (!gross) return null; tax = cut(gross * .03); } else { if (d.pay === '월급') return null; if (d.pay === '시급') gross = Math.round(n * hours(d)); if (!gross) return null; const v = Math.max(0, gross - 150000) * .06 * .45; tax = v < 1000 ? 0 : cut(v); } const local = cut(tax * .1); return { gross, tax, local, net: gross - tax - local }; }
/** 계약서에 들어가는 세금 줄. 예전에 만든 계약서(tax 없음)에는 넣지 않는다 */
const taxLine = d => { if (!d.tax) return ''; const t = dealTax(d), unit = d.pay === '월급' ? '한 달' : '하루'; return d.tax === 'free' ? `\n세금: 사업소득세 3.3%(소득세 3%, 지방소득세 0.3%)를 떼고 준다.${t ? ` ${unit} ${won(t.gross)}이면 ${won(t.tax + t.local)}을 떼고 ${won(t.net)}을 받는다.` : ''}` : '\n세금: 근로소득세와 지방소득세를 법에 따라 떼고 준다.'; };
/** 하루에 일하는 시간(쉬는 시간 뺀 것). 밤을 넘겨도 센다 */ export function hours(d) { const a = mins(d.t1), b = mins(d.t2); if (a === null || b === null) return 0; return Math.max(0, ((b - a + 1440) % 1440 || 1440) - Number(d.rest || 0)) / 60; }
/** 빠졌거나 법에 어긋나 보이는 것 → [글]. 보내기 전에 알려 준다 */
export function dealWarn(d, amt = d.amt) {
  const out = [], h = hours(d), n = Number(String(amt).replace(/\D/g, '')), y = Number(String(d.from).slice(0, 4)), low = WAGE[y] ?? WAGE[Math.max(...Object.keys(WAGE))];
  for (const [k, t] of [['biz', '사업체 이름'], ['ceo', '대표자 이름'], ['from', '시작하는 날'], ['till', '끝나는 날'], ['place', '근무 장소'], ['job', '하는 일'], ['payday', '임금 주는 날']]) if (!String(d[k] ?? '').trim()) out.push(`${t}${t.endsWith("소") ? "를" : "을"} 적어 주세요`); if (!n) out.push('금액을 적어 주세요'); if (d.from && d.till && d.till < d.from) out.push('끝나는 날이 시작하는 날보다 빨라요');
  if (n && h) { const per = d.pay === '시급' ? n : d.pay === '일급' ? n / (h + Math.max(0, d.size === 'over' ? h - 8 : 0) * .5) : n / 209; if (per < low) out.push(`시간당 ${Math.floor(per).toLocaleString('ko-KR')}원꼴이에요. ${y || ''}년 최저임금은 ${low.toLocaleString('ko-KR')}원이에요`); }
  /* 근로기준법 제43조: 임금은 달마다 한 번 이상 정한 날에 */ const len = d.from && d.till ? (Date.parse(d.till) - Date.parse(d.from)) / 864e5 + 1 : 0; if (len > 31 && !/\d+\s*일/.test(String(d.payday).replace(/\d+\s*일\s*(안|이내)/g, '')) && !/말일/.test(d.payday)) out.push('한 달이 넘는 계약은 임금을 달마다 정한 날에 주어야 해요. 예: 매월 10일');
  if (len >= 7 && /매일/.test(d.days)) out.push('7일이 넘으면 일주일에 하루는 쉬어야 해요. 일하는 날을 고쳐 주세요. 예: 월요일부터 토요일');
  if (d.size === 'over' && h > 8) out.push('5인 이상은 하루 8시간을 넘으면 근로자와 합의하고 연장수당을 주어야 해요');
  const gross = h + Number(d.rest || 0) / 60; if (gross >= 8 && Number(d.rest || 0) < 60 && h >= 8 || h >= 4 && Number(d.rest || 0) < 30) out.push('쉬는 시간이 모자라요. 4시간 일하면 30분, 8시간 일하면 1시간 넘게 주어야 해요'); return out;
}
/** 계약서 조항 → [[제목, 글]] */
export function dealTerms(d) {
  const over = d.size === 'over', h = Math.round(hours(d) * 10) / 10, ins = INS.map(([k, t]) => `${d.ins?.[k] ? '☑' : '☐'} ${t}`).join('   ');
  return [
    ['1. 계약 기간', `${day(d.from)} 부터 ${day(d.till)} 까지`],
    ['2. 근무 장소', d.place], ['3. 하는 일', d.job],
    ['4. 근로일과 시간', `${d.days}, ${d.t1} ~ ${d.t2} (쉬는 시간 ${d.rest || 0}분, 하루 ${h}시간 근로)`],
    ['5. 휴일', `1주 소정근로시간이 15시간 이상이고 정한 날에 모두 일하면 매주 ${d.off}을 유급 주휴일로 준다. 5월 1일(노동절)은 유급휴일이다.${over ? ' 관공서 공휴일과 대체공휴일도 유급휴일로 한다.' : ''}`],
    ['6. 임금', `${d.pay} ${won(d.amt)}${d.extra ? ` / 그 밖의 수당: ${d.extra}` : ''}\n주는 날: ${d.payday} / 주는 방법: ${d.payway}${taxLine(d)}\n${over ? '연장근로, 밤 10시부터 아침 6시까지의 야간근로, 휴일근로에는 통상임금의 50% 이상을 더하여 준다(근로기준법 제56조).' : '연장·야간·휴일에 일하면 일한 시간만큼의 임금을 더 준다. 상시근로자 5인 미만 사업장이어서 근로기준법 제56조의 가산수당은 적용되지 않는다.'}`],
    ['7. 연차유급휴가', over ? '근로기준법 제60조에서 정한 대로 준다.' : '상시근로자 5인 미만 사업장이어서 근로기준법 제60조가 적용되지 않는다. 따로 정하면 그에 따른다.'],
    [d.tax ? '8. 보험과 세금' : '8. 사회보험', `${ins}${d.tax ? `   ${d.tax === 'free' ? '☑' : '☐'} 3.3% 소득세` : ''}\n(법에서 정한 가입 대상이면 표시와 관계없이 가입한다)`],
    ['9. 퇴직급여', '1년 이상 계속 일하고 4주 평균 1주 소정근로시간이 15시간 이상이면 법에 따라 준다.'],
    ['10. 계약의 끝', over ? '정당한 이유 없이 해고하지 않으며(제23조), 해고할 때는 이유와 때를 서면으로 알린다(제27조). 해고는 30일 전에 예고하거나 30일분 통상임금을 준다(제26조, 3개월 미만 근무 등 법의 예외는 따른다).' : '해고할 때는 30일 전에 예고하거나 30일분 통상임금을 준다(근로기준법 제26조, 3개월 미만 근무 등 법의 예외는 따른다).'],
    ['11. 계약서 주기', '사업주는 계약을 맺는 즉시 이 계약서를 근로자에게 준다(근로기준법 제17조). 근로자는 서명한 뒤 이 앱에서 PDF로 내려받을 수 있다.'],
    ['12. 그 밖의 것', `${d.note ? `${d.note}\n` : ''}이 계약에 적지 않은 것은 근로기준법 등 관계 법령에 따른다.`],
  ];
}
export const dealTitle = d => `상시근로자 ${d.size === 'over' ? '5인 이상' : '5인 미만'} 사업장`, dealIntro = d => `${d.biz || '(사업체 이름)'}(이하 “사업주”)와 ${d.who?.name || '(근로자 이름)'}(이하 “근로자”)은 아래와 같이 근로계약을 맺고 서로 성실히 지킨다.`;
export const signText = d => { const s = d.signed; if (!s) return ''; const t = new Date(s.at), two = n => String(n).padStart(2, '0'); return `${t.getFullYear()}년 ${t.getMonth() + 1}월 ${t.getDate()}일 ${two(t.getHours())}:${two(t.getMinutes())}`; };
/** A4 한 장(1240×1754)에 그린다. 글이 많으면 글씨를 조금씩 줄여 꼭 한 장에 넣는다 */
export function drawDeal(d) {
  const W = 1240, H = 1754, M = 84, full = W - M * 2, INK = '#16203a', SOFT = '#55617d', LINE = '#aab3c5', HEAD = '#e9eef8', c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d'), F = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif', font = (s, b) => { x.font = `${b ? '700 ' : ''}${s}px ${F}`; }, wide = t => x.measureText(t).width, terms = dealTerms(d), LW = 214;
  const plan = s => { font(s); const lh = Math.round(s * 1.42), rows = terms.map(([k, t]) => { const l = wrap(t || ' ', full - LW - 32, wide); return { k, l, h: l.length * lh + Math.round(s * .7) }; }); return { s, lh, rows, h: rows.reduce((n, r) => n + r.h, 0) }; };
  const TOP = 236, FOOT = 330; let p = plan(24); for (let s = 23.5; p.h > H - TOP - FOOT - 40 && s > 13; s -= .5) p = plan(s);
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = INK; x.textAlign = 'center'; font(50, true); x.fillText('근 로 계 약 서', W / 2, 112); font(22); x.fillStyle = SOFT; x.fillText(dealTitle(d), W / 2, 148); x.textAlign = 'left'; x.fillStyle = INK; font(24); wrap(dealIntro(d), full, wide).slice(0, 2).forEach((t, i) => x.fillText(t, M, 190 + i * 33));
  let y = TOP; const spare = Math.max(0, Math.min(14, (H - TOP - FOOT - 40 - p.h) / p.rows.length)); x.lineWidth = 2; for (const r of p.rows) { const h = r.h + spare; x.fillStyle = HEAD; x.fillRect(M, y, LW, h); x.strokeStyle = LINE; x.strokeRect(M, y, full, h); x.beginPath(); x.moveTo(M + LW, y); x.lineTo(M + LW, y + h); x.stroke(); x.fillStyle = INK; font(Math.min(23, p.s), true); x.fillText(r.k, M + 14, y + h / 2 + p.s * .35); font(p.s); const from = y + (h - r.l.length * p.lh) / 2; r.l.forEach((t, i) => x.fillText(t, M + LW + 16, from + (i + .76) * p.lh)); y += h; }
  y = H - FOOT + 6; font(24); x.textAlign = 'center'; x.fillText(d.signed ? signText(d) : `${new Date(d.sent || Date.now()).getFullYear()}년      월      일`, W / 2, y + 10); x.textAlign = 'left'; const half = full / 2 - 12, box = (l, head, rows) => { x.fillStyle = HEAD; x.fillRect(l, y + 34, half, 40); x.strokeStyle = LINE; x.strokeRect(l, y + 34, half, 212); x.fillStyle = INK; font(23, true); x.fillText(head, l + 14, y + 62); font(21); rows.forEach(([k, v], i) => { x.fillStyle = SOFT; x.fillText(k, l + 14, y + 106 + i * 35); x.fillStyle = INK; x.fillText(wrap(v || '', half - 130, wide)[0], l + 112, y + 106 + i * 35); }); };
  box(M, '사업주', [['사업체', d.biz], ['주소', d.addr], ['전화', d.tel], ['대표자', `${d.ceo || ''}   (서명)`]]); box(M + full / 2 + 12, '근로자', [['이름', d.who?.name ?? ''], ['연락처', d.who?.phone ?? ''], ['서명', d.signed ? d.signed.name : ''], ['', d.signed ? '내용을 모두 읽고 동의함(전자서명)' : '아직 서명하지 않음']]); if (d.signed) { x.strokeStyle = '#b42318'; x.lineWidth = 4; x.beginPath(); x.arc(M + full - 52, y + 122, 36, 0, 7); x.stroke(); x.fillStyle = '#b42318'; font(22, true); x.textAlign = 'center'; x.fillText('서명', M + full - 52, y + 130); x.textAlign = 'left'; }
  c.fit = { size: p.s, over: y < TOP + p.h }; return c;
}
/** 워드에 넣을 내용 */
export const dealWord = d => ({ title: '근 로 계 약 서', sub: dealTitle(d), intro: dealIntro(d), rows: dealTerms(d), date: signText(d) || `${new Date(d.sent || Date.now()).getFullYear()}년      월      일`, sign: [['사업주', `사업체: ${d.biz}\n주소: ${d.addr}\n전화: ${d.tel}\n대표자: ${d.ceo}   (서명)`], ['근로자', `이름: ${d.who?.name ?? ''}\n연락처: ${d.who?.phone ?? ''}\n서명: ${d.signed ? `${d.signed.name} (전자서명, 모두 읽고 동의함)` : ''}`]] });
