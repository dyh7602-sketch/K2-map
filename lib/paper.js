// 업무 일지를 A4 그림으로 그리고 PDF 한 파일로 묶는다. 글꼴을 넣지 않아도 어느 휴대폰에서나 같은 모양으로 열리고, 카톡으로 바로 보낼 수 있다
const W = 1240, H = 1754, M = 90, INK = '#16203a', SOFT = '#55617d', LINE = '#c3cbdc', HEAD = '#e9eef8';
/** 글을 너비에 맞춰 줄로 나눈다. measure: 글 → 너비 */
export function wrap(text, width, measure) { const out = []; for (const raw of String(text ?? '').split('\n')) { let line = ''; for (const ch of raw) { if (line && measure(line + ch) > width) { const cut = line.lastIndexOf(' '); if (cut > line.length * .6 && ch !== ' ') { out.push(line.slice(0, cut)); line = line.slice(cut + 1) + ch; } else { out.push(line); line = ch === ' ' ? '' : ch; } } else line += ch; } out.push(line); } return out; }
/** 문자로 보낼 글 */
export function journalText(j, max = 1800) { const n = j.day || j.night ? `주간 ${j.day || 0}명 · 야간 ${j.night || 0}명 · 모두 ${Number(j.day || 0) + Number(j.night || 0)}명` : '', part = (t, v) => v?.trim() ? `\n[${t}]\n${v.trim()}` : '', s = [`업무 일지 · ${j.title || j.site}`, `${j.date} · ${j.site}${j.author ? ` · 작성 ${j.author}` : ''}`, n, part('지시사항', j.orders), part('업무 내용', j.work), part('특이사항', j.special)].filter(Boolean).join('\n'); return s.length > max ? `${s.slice(0, max)}\n(길어서 줄였어요. 전체는 파일로 봐 주세요)` : s; }
/** 여러 장의 JPEG를 PDF로 묶는다. pages: [{ bytes, w, h }] */
export function pdf(pages, title = '') {
  const te = new TextEncoder(), out = [], at = []; let size = 0; const put = x => { const b = typeof x === 'string' ? te.encode(x) : x; out.push(b); size += b.length; }, obj = (n, body) => { at[n] = size; put(`${n} 0 obj\n`); for (const x of [].concat(body)) put(x); put('\nendobj\n'); };
  put('%PDF-1.4\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10])); const hex = `<FEFF${[...title].flatMap(c => [...c].map(u => u.codePointAt(0) > 65535 ? '' : u.charCodeAt(0).toString(16).padStart(4, '0'))).join('').toUpperCase()}>`;
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`); obj(3, `<< /Title ${hex} /Producer (ONjigi) >>`);
  pages.forEach((p, i) => { const n = 4 + i * 3, [pw, ph] = p.w > p.h ? [842, 595] : [595, 842], draw = `q ${pw} 0 0 ${ph} 0 0 cm /P Do Q`; obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /P ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`); obj(n + 1, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`); obj(n + 2, [`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`, p.bytes, '\nendstream']); });
  const start = size, last = 3 + pages.length * 3; put(`xref\n0 ${last + 1}\n0000000000 65535 f \n${Array.from({ length: last }, (_, i) => `${String(at[i + 1]).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${last + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${start}\n%%EOF`);
  const all = new Uint8Array(size); let k = 0; for (const b of out) { all.set(b, k); k += b.length; } return all;
}
/** 일지를 그린다. shots: [{ img, text }] */
export const dayText = d => { const [y, m, n] = String(d).split('-').map(Number); return y && m && n ? `${y}년 ${m}월 ${n}일 (${'일월화수목금토'[new Date(y, m - 1, n).getDay()]})` : String(d ?? ''); };
export const crewText = j => j.day || j.night ? `총 ${Number(j.day || 0) + Number(j.night || 0)}명 (주간 ${j.day || 0}명 · 야간 ${j.night || 0}명)` : '';
export function drawJournal(j, shots = []) {
  const pages = [], full = W - M * 2, wide = t => x.measureText(t).width; let c, x, y; const page = () => { c = Object.assign(document.createElement('canvas'), { width: W, height: H }); x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.textBaseline = 'alphabetic'; pages.push(c); y = M; }, font = (s, b = false) => { x.font = `${b ? '700 ' : ''}${s}px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif`; }, low = H - M, rule = (a, b, d, e, w = 2) => { x.strokeStyle = LINE; x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(d, e); x.stroke(); };
  page(); x.fillStyle = INK; font(52, true); x.textAlign = 'center'; x.fillText('업 무 일 지', W / 2, y + 46); x.textAlign = 'left'; y += 78; x.fillStyle = INK; x.fillRect(M, y, full, 4); y += 26;
  /* 위쪽 칸: 한 줄에 하나씩, 종이 너비를 다 쓴다 */ for (const [k, v] of [['업무명', j.title], ['근무지', j.site], ['근무일', dayText(j.date)], ['작성자', j.author], ['근무 인원', crewText(j)]]) { font(25); const l = wrap(v || '', full - 210, wide), h = Math.max(1, l.length) * 34 + 20; x.fillStyle = HEAD; x.fillRect(M, y, 180, h); x.strokeStyle = LINE; x.lineWidth = 2; x.strokeRect(M, y, full, h); rule(M + 180, y, M + 180, y + h); x.fillStyle = INK; font(24, true); x.textAlign = 'center'; x.fillText(k, M + 90, y + h / 2 + 9); x.textAlign = 'left'; font(25); l.forEach((t, n) => x.fillText(t, M + 198, y + 36 + n * 34)); y += h; }
  y += 26;
  /* 내용: 제목 띠 아래에 종이 너비를 다 쓴다. 짧아도 빈 자리를 남겨 손으로 더 적을 수 있게 한다 */ const parts = [['지시사항', j.orders, 190], ['업무 내용', j.work, 560], ['특이사항', j.special, 250], ...(j.talk ? [['오간 말 (무전·대화)', j.talk, 0]] : [])];
  for (const [k, v, least] of parts) {
    if (y + 150 > low) page(); x.fillStyle = HEAD; x.fillRect(M, y, full, 48); x.strokeStyle = LINE; x.lineWidth = 2; x.strokeRect(M, y, full, 48); x.fillStyle = INK; font(26, true); x.fillText(k, M + 18, y + 34); y += 48; let from = y; const from0 = y, first = pages.length, shut = () => { rule(M, from, M, y); rule(M + full, from, M + full, y); rule(M, y, M + full, y); }; y += 10;
    font(25); for (const t of wrap(v?.trim() || '해당 없음', full - 40, wide)) { if (y + 38 > low) { shut(); page(); from = y; rule(M, y, M + full, y); y += 10; font(25); } x.fillStyle = v?.trim() ? INK : SOFT; x.fillText(t, M + 20, y + 27); y += 37; } y += 12; if (pages.length === first) y = Math.min(low, Math.max(y, from0 + least)); shut(); y += 20;
  }
  if (shots.length) { if (y + 420 > low) page(); x.fillStyle = INK; font(28, true); x.fillText('사진첩', M, y + 32); y += 50; const half = full / 2, w = half - 14; for (let i = 0; i < shots.length; i += 2) { const pair = shots.slice(i, i + 2), h = Math.max(...pair.map(s => Math.min(480, w * s.img.naturalHeight / s.img.naturalWidth))); if (y + h + 60 > low) page(); pair.forEach((s, n) => { const k = Math.min(w / s.img.naturalWidth, h / s.img.naturalHeight), l = M + n * (half + 14); x.drawImage(s.img, l, y, s.img.naturalWidth * k, s.img.naturalHeight * k); x.fillStyle = SOFT; font(21); x.fillText(wrap(s.text, w, wide)[0], l, y + h + 30); }); y += h + 60; } }
  pages.forEach((p, i) => { const q = p.getContext('2d'); q.fillStyle = SOFT; q.font = '21px sans-serif'; q.textAlign = 'center'; q.fillText(`${i + 1} / ${pages.length}`, W / 2, H - 40); }); return pages;
}
/** 사진 대장: A4 가로 한 장에 여덟 장. 맨 위에 업무명, 날짜와 요일. shots: [{ img, text }] → 캔버스들 */
export const SHEET = { w: 2339, h: 1654, cols: 4, rows: 2 };
export function drawSheet(j, shots = []) {
  const { w: SW, h: SH, cols, rows } = SHEET, m = 70, gap = 26, top = 232, per = cols * rows, out = [], F = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif', cw = (SW - m * 2 - gap * (cols - 1)) / cols, ch = (SH - top - 78 - gap * (rows - 1)) / rows, cap = 84;
  for (let i = 0; i < Math.max(1, Math.ceil(shots.length / per)); i++) {
    const c = Object.assign(document.createElement('canvas'), { width: SW, height: SH }), x = c.getContext('2d'), wide = t => x.measureText(t).width; x.fillStyle = '#fff'; x.fillRect(0, 0, SW, SH); x.fillStyle = INK; x.textAlign = 'center'; let size = 64; const name = j.title || j.site || '업무 사진'; do { x.font = `700 ${size}px ${F}`; size -= 4; } while (size > 32 && wide(name) > SW - m * 2); x.fillText(name, SW / 2, 104); x.font = `36px ${F}`; x.fillStyle = SOFT; x.fillText([dayText(j.date), j.site && j.site !== name ? j.site : ''].filter(Boolean).join('  ·  '), SW / 2, 164); x.fillStyle = INK; x.fillRect(m, 192, SW - m * 2, 5);
    shots.slice(i * per, (i + 1) * per).forEach((s, n) => {
      const l = m + n % cols * (cw + gap), t = top + Math.floor(n / cols) * (ch + gap), ih = ch - cap, W0 = s.img.naturalWidth || s.img.width, H0 = s.img.naturalHeight || s.img.height, k = Math.min(cw / W0, ih / H0); x.fillStyle = HEAD; x.fillRect(l, t, cw, ih); x.drawImage(s.img, l + (cw - W0 * k) / 2, t + (ih - H0 * k) / 2, W0 * k, H0 * k); x.strokeStyle = LINE; x.lineWidth = 3; x.strokeRect(l, t, cw, ch); x.beginPath(); x.moveTo(l, t + ih); x.lineTo(l + cw, t + ih); x.stroke();
      x.fillStyle = INK; x.font = `25px ${F}`; x.textAlign = 'left'; const lines = wrap(s.text, cw - 28, wide); if (lines.length > 2) lines[1] = `${lines[1].slice(0, -1)}…`; lines.slice(0, 2).forEach((q, r) => x.fillText(q, l + 14, t + ih + 34 + r * 34)); x.textAlign = 'center';
    });
    x.fillStyle = SOFT; x.font = `24px ${F}`; if (shots.length > per) x.fillText(`${i + 1} / ${Math.ceil(shots.length / per)}`, SW / 2, SH - 28); out.push(c);
  }
  return out;
}
