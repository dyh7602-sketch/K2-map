import { crewText, whenText } from './paper.js';
import { classify } from './staff.js';

// ---- 말을 보고서 말투로. 뜻이 달라질 수 있는 것은 바꾸지 않고, 원래 말은 따로 남긴다 ----
const TERMS = [[/불이 ?났(어요?|습니다|다)?/g, '화재 발생'], [/(다친|부상당한) 사람이/g, '부상자가'], [/(다친|부상당한) 사람/g, '부상자'], [/아이를? ?잃어버렸(대요|어요?|습니다|다)?/g, '미아 발생'], [/사람(들)?이 (너무 |엄청 |많이 )*(몰려서|몰렸는데)/g, '인파 밀집으로'], [/사람(들)?이 (너무 |엄청 |많이 )*(몰려요?|몰렸(어요?|습니다)|많(아요?|습니다))/g, '인파 밀집'], [/차가 (너무 |많이 )*(막혀요?|막혔(어요?|습니다)|밀려요?)/g, '차량 정체'], [/줄이 (너무 )?길(어요?|었(어요?|습니다))/g, '대기 줄 길어짐'], [/119(를|에)? ?(불렀(어요?|습니다)|신고했(어요?|습니다))/g, '119 신고'], [/112(를|에)? ?(불렀(어요?|습니다)|신고했(어요?|습니다))/g, '112 신고'], [/손님(들)?/g, '관람객'], [/술 ?취한 사람이/g, '주취자가'], [/술 ?취한 사람/g, '주취자'], [/잃어버린 물건/g, '분실물']];
const ENDS = [[/괜찮(습니다|아요|았어요|았습니다|네요)$/, '이상 없음'], [/(하였|했)(습니다|어요?|었어요?|네요?|다)$/, '함'], [/(되었|됐)(습니다|어요?|네요?|다)$/, '됨'], [/(이었|였)(습니다|어요?|다)$/, '였음'], [/있(습니다|어요?|네요?|다)$/, '있음'], [/없(습니다|어요?|네요?|다)$/, '없음'], [/(았|었|웠|갔|왔|났|졌|렸|켰|꼈|쳤|췄|봤|줬|탔|샀|냈|뺐|셨)(습니다|어요?|네요?|다)$/, '$1음'], [/합니다$|해요$/, '함'], [/됩니다$|돼요$/, '됨'], [/해 ?주세요$|하세요$|해 ?주십시오$|하십시오$/, '할 것'], [/입니다$|이에요$|예요$/, '임']];
export function formal(raw) {
  let s = raw.trim().replace(/^(음+|어+|그+|저기|아니)[,\s]+/, '').replace(/\s+/g, ' ');
  for (const [a, b] of TERMS) s = s.replace(a, b);
  return s.split(/(?<=[.!?])\s+/).map(x => { x = x.replace(/[.!~]+$/, ''); for (const [a, b] of ENDS) if (a.test(x)) return x.replace(a, b); return x; }).filter(Boolean).join('. ');
}

// ---- 하루 기록 추리기 ----
const DAWN = 6 * 36e5; // 야간 근무가 자정을 넘기므로 하루는 아침 6시부터 다음 날 아침 6시까지
const two = n => String(n).padStart(2, '0');
export const workDay = t => { const d = new Date(t - DAWN); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
// ---- 일지 한 장의 시간: 날짜마다 시작과 끝을 적는다. 08시부터 다음 날 08시까지면 24시간이 한 장이다 (사용자 말, 2027-01-01) ----
/** 시간을 적어 두는 기록의 번호. 적지 않은 날은 바로 앞에 적은 시간을 그대로 쓴다 */
export const spanId = (site, day) => `sp-${site}-${day}`; const SPANS = new WeakMap(), plus = (day, n) => { const [y, m, d] = day.split('-').map(Number), t = new Date(y, m - 1, d + n); return `${t.getFullYear()}-${two(t.getMonth() + 1)}-${two(t.getDate())}`; }, minute = (day, n) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 0, n).getTime(); };
function spansOf(S, site) {
  const l = S.records ?? []; let c = SPANS.get(l); if (!c || c.n !== l.length || c.rev !== S.rev) { c = { n: l.length, rev: S.rev, by: new Map() }; for (const r of l) if (String(r.id).startsWith('sp-')) { const day = r.id.slice(-10); let v; try { v = JSON.parse(r.raw); } catch { continue; } if (r.id !== spanId(r.site, day) || !(v.s >= 0 && v.s < 1440 && v.len > 0 && v.len <= 1440)) continue; if (!c.by.has(r.site)) c.by.set(r.site, []); c.by.get(r.site).push({ day, s: v.s, len: v.len }); } for (const a of c.by.values()) a.sort((x, y) => x.day.localeCompare(y.day)); SPANS.set(l, c); }
  return c.by.get(site) ?? [];
}
/** 그 일지의 시작과 끝 → { from, to, set 적은 적이 있는가, own 바로 이날 적었는가, s, len } */
export function spanOf(S, site, day) {
  const l = spansOf(S, site), v = l.findLast(x => x.day <= day); if (v) return { from: minute(day, v.s), to: minute(day, v.s + v.len), set: true, own: v.day === day, s: v.s, len: v.len };
  const next = plus(day, 1), n = l.find(x => x.day === next); /* 시간을 안 적었으면 자정부터 자정까지: 날짜가 바뀌면 바로 오늘 일지다 (사용자 말, 2027-01-02). 다음 날 시작을 적었으면 그때까지 */ return { from: minute(day, 0), to: minute(next, n ? n.s : 0), set: false, own: false, s: 0, len: 1440 };
}
/** 그 시각의 말이 들어갈 일지의 날짜. 자정이 넘어도 시작한 날의 일지다 */
export function jday(S, site, t) { const d = new Date(t), day = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; return t >= spanOf(S, site, day).from ? day : plus(day, -1); }
/** 그 날짜의 일지 시간 안인가. 주간만 적었으면 밤에 오간 말은 밖이다 */
export const inSpan = (S, site, day, t) => jday(S, site, t) === day && t < spanOf(S, site, day).to;
export const dayPlus = plus;
export const clock = t => { const d = new Date(t); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
export const SHIFT = /교대|화장실|바꿔 ?주|쉬고 ?싶|휴식/, REPLY = /(가겠습니다|갈게요|가는 중|도착했|알겠습니다|확인했)/;
/** 사진 밑에는 보낸 시각과 장소만 적는다(사용자 말, 2027-01-01) */
const spotOf = (board, m, w) => (m.place || board.post(w.post)?.name || '').replace(w.name, '').trim() || '장소 미정';
/** 예전에 저장한 “14:03 정문: 바닥 파손”도 시각과 장소만 남긴다 */
export const photoCap = t => (t ?? '').replace(/^(\d{1,2}:\d{2} [^:]*): [\s\S]*$/, '$1');
/** 사진첩에 들어갈 사진. 손대지 않았으면 저절로 여덟 장, 손댔으면(pick) 고른 그대로. 그 뒤에 온 사진은 여덟 장이 될 때까지만 저절로 넣는다 */
export function picked(media, pick, moved = new Set()) {
  if (!pick) { const a = new Set(album(media).map(m => m.id)); return media.filter(m => a.has(m.id) || moved.has(m.id)); }
  const on = new Set(pick.on), off = new Set(pick.off), out = new Set(media.filter(m => on.has(m.id) || moved.has(m.id) && !off.has(m.id)));
  for (const m of [...media].sort((a, b) => a.at - b.at)) if (out.size < 8 && m.at > pick.t && !off.has(m.id)) out.add(m);
  /* 나중에 더 넣은 사진은 뒤(다음 페이지)로 */ const no = new Map(pick.on.map((id, i) => [id, i])), n = m => no.get(m.id) ?? 1e6; return media.filter(m => out.has(m)).sort((a, b) => n(a) - n(b) || a.at - b.at);
}
/** 손으로 일지에 넣은 기록은 적은 시간 밖이어도 빼지 않는다 */ export const byHand = r => !/^대화:ai( |$)/.test(String(r.raw ?? '')); const pickedIds = (S, site, day) => { const r = S.records.find(q => q.id === `pk-${site}-${day}`); try { return new Set(r ? JSON.parse(r.raw).on : []); } catch { return new Set(); } };
/** 파일로 오간 사진·영상인가 */ export const isFilm = g => /\.(mp4|webm|mov)$/i.test(g?.name ?? ''), isShot = g => isFilm(g) || /\.(jpe?g|png|webp|gif|heic)$/i.test(g?.name ?? '');
/** 지시사항, 업무 내용, 특이사항, 사진으로 나눈다. 교대, 이동, 대답은 뺀다 */
export function build(board, site, day, on = null) {
  const S = board.state; on ??= x => inSpan(S, site, day, x.at); const byPick = pickedIds(S, site, day), pic = x => on(x) || byPick.has(x.id),  who = w => `${board.post(w.post)?.name ?? ''} ${w.name}`.trim(), orders = [], work = [], special = [], shots = [], talk = [], media = [];
  for (const n of S.notices) if (n.site === site && on(n)) talk.push([n.at, `상황실 → ${n.to === 'all' ? '전체' : board.find(n.to)?.name ?? ''}: ${n.text}`]);
  for (const n of S.notices) if (n.site === site && on(n) && !SHIFT.test(n.text)) { const { all, left } = board.readers(n), got = all.length - left.length; orders.push([n.at, `${formal(n.text)} (${n.to === 'all' ? '전체' : board.find(n.to).name}, 확인 ${got}/${all.length}명)`]); }
  for (const m of S.log) {
    const w = board.find(m.worker); if (w.site !== site || !on(m)) continue; const at = m.place || who(w);
    if (m.text) talk.push([m.at, m.from === 'tower' ? `상황실 → ${w.name}: ${m.text}` : `${at}${m.radio ? ' (무전)' : ''}: ${m.text}`]); if (m.reply) talk.push([m.reply.at ?? m.at, `상황실 → ${w.name}: ${m.reply.text}`]);
    /* 사진·영상을 보낸 뒤 1분 안에 한 말은 그 장면의 설명이다 */ const next = m.media ? S.log.find(y => y !== m && y.worker === m.worker && y.from !== 'tower' && !y.media && y.at >= m.at && y.at - m.at < 75000 && y.text && !['도착', '갈게요', '해제', '일정', '일정취소'].includes(y.kind)) : null, about = next ? `${formal(m.text)} - ${formal(next.text)}` : formal(m.text);
    if (m.media) media.push({ id: m.id, at: m.at, hot: m.urgent, text: `${clock(m.at)} ${spotOf(board, m, w)}`, about });
    if (m.media?.still) shots.push({ id: m.id, at: m.at, hot: m.urgent, still: m.media.still, w: m.media.w, h: m.media.h, text: `${clock(m.at)} ${spotOf(board, m, w)}`, about });
    if (['갈게요', '해제', '일정', '일정취소', '포지션삭제', '이름', '차량추가', '차량수정', '차량삭제', '말삭제', '계약서명'].includes(m.kind)) continue; // 부탁과 긴급에 이미 적힌다
    if (m.from === 'tower') { if (m.kind !== '이동' && !SHIFT.test(m.text)) orders.push([m.at, `${formal(m.text)} (${w.name})`]); continue; }
    const answer = m.reply ? ` → 상황실: ${formal(m.reply.text)}` : '';
    if (m.urgent) special.push([m.at, `[긴급] ${at}: ${formal(m.text)}${answer}${m.resolved ? ` → ${m.resolvedAt ? clock(m.resolvedAt) + ' ' : ''}상황 종료` : ' → 조치 중'}`]);
    else if (m.media && /^(사진|영상)을 보냈어요$/.test(m.text)) continue; // 사진 칸에 이미 들어간다
    else if (!SHIFT.test(m.text) && !REPLY.test(m.text)) work.push([m.at, `${at}: ${formal(m.text)}${answer}`]);
  }
  /* 상황실이 보낸 사진과 근무자가 파일로 보낸 사진도 사진첩에 (사용자 말, 2027-01-01) */ for (const g of S.gives ?? []) if (g.site === site && pic(g) && isShot(g)) { const m = g.by || g.id[0] === 'f' ? S.log.find(y => `f${y.id}`.slice(0, 40) === g.id) : null, w = m && board.find(m.worker); if (m?.media) continue; const e = { id: g.id, at: g.at, hot: !g.by, text: `${clock(g.at)} ${w ? spotOf(board, m, w) : g.by ? '장소 미정' : '상황실'}`, about: '' }, still = S.stillOf?.(g.id); media.push(e); if (still) shots.push({ ...e, still }); } media.sort((a, b) => a.at - b.at); shots.sort((a, b) => a.at - b.at);
  for (const r of S.records) if (r.site === site && (on(r) || byHand(r) && jday(S, site, r.at) === day) && r.special !== 'skip') (r.special === 'orders' ? orders : r.special ? special : work).push([r.at, `상황실: ${r.text}`]);
  const list = a => a.sort((x, y) => x[0] - y[0]).map(([t, x]) => `${clock(t)} ${x}`).filter((x, i, all) => all.indexOf(x) === i).join('\n');
  return { orders: list(orders), work: list(work), special: list(special), talk: list(talk), shots, media };
}
/** 사진첩에 넣을 사진: 긴급과 설명이 있는 것부터, 나머지는 하루에 고르게 여덟 장까지 */
export function album(shots, n = 8) { if (shots.length <= n) return [...shots]; const good = shots.filter(s => s.hot || isSpecial(s.about ?? s.text)).slice(0, n), rest = shots.filter(s => !good.includes(s)), k = n - good.length, even = Array.from({ length: k }, (_, i) => rest[Math.floor(i * rest.length / k)]); return [...good, ...even].sort((a, b) => a.at - b.at); }
/** 총괄에게 드리는 짧은 보고: 지금 챙길 것부터 */
export function brief(board, site, day, now) {
  const S = board.state, here = S.workers.filter(w => w.site === site), place = m => m.place ?? `${board.post(board.find(m.worker).post)?.name ?? ''} ${board.find(m.worker).name}`.trim(), mins = (a, b) => Math.max(1, Math.round((b - a) / 6e4));
  const log = S.log.filter(m => m.from !== 'tower' && !['갈게요', '해제'].includes(m.kind) && here.some(w => w.id === m.worker) && jday(S, site, m.at) === day), hot = log.filter(m => m.urgent), live = hot.filter(m => !m.resolved), wait = log.filter(m => m.open && !m.urgent), kinds = {}; for (const m of log) if (!m.urgent && !['알림'].includes(m.kind)) kinds[m.kind] = (kinds[m.kind] ?? 0) + 1;
  const on = here.filter(w => ['placed', 'moving'].includes(w.status)), rest = here.filter(w => w.status === 'rest').length, notes = S.notices.filter(n => n.site === site && jday(S, site, n.at) === day).map(n => [n, board.readers(n).left]).filter(([, l]) => l.length), todo = [], done = [];
  for (const m of live) todo.push(`긴급 처리 중: ${clock(m.at)} ${place(m)}, ${formal(m.text)} (${mins(m.at, now)}분째)`); for (const m of wait) todo.push(`답을 기다림: ${clock(m.at)} ${place(m)}, ${formal(m.text)}`); for (const [n, l] of notes) todo.push(`지시 미확인 ${l.length}명: ${formal(n.text)} (${l.slice(0, 3).map(w => w.name).join(', ')}${l.length > 3 ? ' 등' : ''})`);
  for (const m of hot) if (m.resolved) done.push(`긴급 해결: ${clock(m.at)} ${place(m)}, ${formal(m.text)}${m.resolvedAt ? ` (${mins(m.at, m.resolvedAt)}분 걸림)` : ''}`);
  const busy = {}; for (const m of log) if (m.urgent || !['알림', '사진', '영상', '도착'].includes(m.kind)) { const p = place(m).replace(/ [^ ]+$/, ''); busy[p] = (busy[p] ?? 0) + 1; } const top = Object.entries(busy).sort((a, b) => b[1] - a[1])[0]; if (top?.[1] >= 2) done.push(`일이 가장 많은 곳: ${top[0]} (${top[1]}건)`);
  return { head: `근무 ${on.length}명${rest ? `, 휴식 ${rest}명` : ''} · 긴급 ${hot.length}건 · ${Object.entries(kinds).map(([k, n]) => `${k} ${n}건`).join(', ') || '요청 없음'}`, todo, done };
}
export const isSpecial = text => classify(text).urgent || /특이|민원|항의|파손|고장|분실|사고|부상|주취|신고|통제/.test(text);

// ---- 워드 파일(.docx) 만들기: 압축하지 않은 zip 안에 문서와 사진을 담는다 ----
const T8 = new TextEncoder(), CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
export function zip(files) {
  const out = [], dir = []; let pos = 0;
  for (const [name, data] of files) {
    const n = T8.encode(name), b = typeof data === 'string' ? T8.encode(data) : data, h = new DataView(new ArrayBuffer(30)), c = crc(b);
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x21, true); h.setUint32(14, c, true); h.setUint32(18, b.length, true); h.setUint32(22, b.length, true); h.setUint16(26, n.length, true);
    const e = new DataView(new ArrayBuffer(46)); e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x800, true); e.setUint16(14, 0x21, true); e.setUint32(16, c, true); e.setUint32(20, b.length, true); e.setUint32(24, b.length, true); e.setUint16(28, n.length, true); e.setUint32(42, pos, true);
    out.push(new Uint8Array(h.buffer), n, b); dir.push(new Uint8Array(e.buffer), n); pos += 30 + n.length + b.length;
  }
  const size = dir.reduce((s, x) => s + x.length, 0), z = new DataView(new ArrayBuffer(22)); z.setUint32(0, 0x06054b50, true); z.setUint16(8, files.length, true); z.setUint16(10, files.length, true); z.setUint32(12, size, true); z.setUint32(16, pos, true);
  const all = [...out, ...dir, new Uint8Array(z.buffer)], file = new Uint8Array(all.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of all) { file.set(x, i); i += x.length; } return file;
}
const esc = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const para = (t, { b, size = 20, mid } = {}) => `<w:p><w:pPr>${mid ? '<w:jc w:val="center"/>' : ''}</w:pPr><w:r><w:rPr>${b ? '<w:b/>' : ''}<w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r></w:p>`;
const cell = (w, inner, { span, head } = {}) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${span ? `<w:gridSpan w:val="${span}"/>` : ''}${head ? '<w:shd w:val="clear" w:color="auto" w:fill="E3EAF6"/>' : ''}<w:vAlign w:val="${head ? 'center' : 'top'}"/></w:tcPr>${inner}</w:tc>`;
const row = (cells, tall = 440) => `<w:tr><w:trPr><w:trHeight w:val="${tall}"/></w:trPr>${cells}</w:tr>`;
/** j = { title, site, date, author, day, night, orders, work, special, shots: [{ bytes, w, h, text }] } */
export function docx(j) {
  /* A4: 위쪽은 한 줄에 하나씩, 내용은 제목 띠 아래에서 종이 너비를 다 쓴다 */ const W = [1500, 8240], one = (a, b) => row(cell(W[0], para(a, { b: 1, mid: 1 }), { head: 1 }) + cell(W[1], para(b)), 420);
  const wide = (a, text, tall) => row(cell(W[0] + W[1], para(a, { b: 1, size: 22 }), { span: 2, head: 1 }), 420) + row(cell(W[0] + W[1], (text.trim() || '해당 없음').split('\n').map(x => para(x)).join(''), { span: 2 }), tall);
  const pic = (s, i) => { const k = Math.min(4300000 / s.w, 3000000 / s.h), [cx, cy] = [Math.round(s.w * k), Math.round(s.h * k)]; return `<w:p><w:pPr><w:keepNext/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${i + 1}" name="사진 ${i + 1}" descr="${esc(s.text)}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${i + 1}" name="p${i + 1}.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="p${i + 1}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>${para(s.text)}`; };
  const edge = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(e => `<w:${e} w:val="single" w:sz="6" w:space="0" w:color="5B6779"/>`).join('');
  const body = `${para('업 무 일 지', { b: 1, size: 40, mid: 1 })}${para('')}<w:tbl><w:tblPr><w:tblW w:w="9740" w:type="dxa"/><w:tblBorders>${edge}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="70" w:type="dxa"/><w:left w:w="110" w:type="dxa"/><w:bottom w:w="70" w:type="dxa"/><w:right w:w="110" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${W.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${one('업무명', j.title)}${one('근무지', j.site)}${one('근무일', whenText(j))}${one('작성자', j.author)}${one('근무 인원', crewText(j))}${wide('지시사항', j.orders, 1500)}${wide('업무 내용', j.work, 4600)}${wide('특이사항', j.special, 2000)}${j.talk ? wide('오간 말', j.talk, 1500) : ''}</w:tbl>${j.shots.length ? para('') + para('사진첩', { b: 1, size: 26 }) + j.shots.map(pic).join('') : ''}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="1080" w:bottom="1000" w:left="1080" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr>`;
  return packDoc(body, j.shots);
}
/** 워드 파일로 묶는다 */ function packDoc(body, shots = []) {
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PK = 'http://schemas.openxmlformats.org/package/2006';
  return zip([['[Content_Types].xml', `${X}<Types xmlns="${PK}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`],
    ['_rels/.rels', `${X}<Relationships xmlns="${PK}/relationships"><Relationship Id="r1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`],
    ['word/_rels/document.xml.rels', `${X}<Relationships xmlns="${PK}/relationships"><Relationship Id="st" Type="${R}/styles" Target="styles.xml"/>${shots.map((_, i) => `<Relationship Id="p${i + 1}" Type="${R}/image" Target="media/p${i + 1}.jpg"/>`).join('')}</Relationships>`],
    ['word/styles.xml', `${X}<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="맑은 고딕" w:hAnsi="맑은 고딕" w:eastAsia="맑은 고딕"/><w:sz w:val="20"/><w:lang w:val="ko-KR" w:eastAsia="ko-KR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="40"/></w:pPr></w:pPrDefault></w:docDefaults></w:styles>`],
    ['word/document.xml', `${X}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${R}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${body}</w:body></w:document>`],
    ...shots.map((s, i) => [`word/media/p${i + 1}.jpg`, s.bytes])]);
}

/** 근로계약서 → A4 한 장짜리 워드. 내려받은 뒤에도 고칠 수 있다 */
export function dealDocx({ title, sub, intro, rows, sign, date }) {
  const W = [1650, 8390], Z = 17, tight = x => x.replaceAll('<w:pPr>', '<w:pPr><w:spacing w:after="0" w:line="228" w:lineRule="auto"/>'), edge = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(e => `<w:${e} w:val="single" w:sz="6" w:space="0" w:color="5B6779"/>`).join('');
  const table = (w, body) => `<w:tbl><w:tblPr><w:tblW w:w="${w[0] + w[1]}" w:type="dxa"/><w:tblBorders>${edge}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="35" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:bottom w:w="35" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${w.map(v => `<w:gridCol w:w="${v}"/>`).join('')}</w:tblGrid>${body}</w:tbl>`, lines = t => String(t || ' ').split('\n').map(v => para(v, { size: Z })).join('');
  const half = [5020, 5020], body = tight(`${para(title, { b: 1, size: 32, mid: 1 })}${para(sub, { size: Z, mid: 1 })}${para(intro, { size: Z })}${table(W, rows.map(([a, b]) => row(cell(W[0], para(a, { b: 1, size: Z }), { head: 1 }) + cell(W[1], lines(b)), 260)).join(''))}${para(date, { size: 20, mid: 1 })}${table(half, row(cell(half[0], para(sign[0][0], { b: 1, size: Z }), { head: 1 }) + cell(half[1], para(sign[1][0], { b: 1, size: Z }), { head: 1 }), 260) + row(cell(half[0], lines(sign[0][1])) + cell(half[1], lines(sign[1][1])), 260))}`);
  return packDoc(`${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="700" w:right="930" w:bottom="600" w:left="930" w:header="300" w:footer="300" w:gutter="0"/></w:sectPr>`);
}
