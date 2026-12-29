import { zip } from './journal.js';

/** 회사 양식(.docx, .xlsx)에서 "지시사항" 같은 제목 칸을 찾아 옆이나 아래의 빈칸을 채운다 */
export const FIELDS = [
  ['title', '업무명', /^(업무명|행사명|근무명|용역명|업무)$/], ['site', '근무지', /^(근무지|근무장소|장소|현장|현장명|행사장)$/], ['date', '날짜', /^(날짜|일자|일시|근무일|근무일자|작성일|작성일자)$/], ['author', '작성자', /^(작성자|보고자|기록자|담당|담당자)$/],
  ['day', '주간 인원', /^(주간|주간인원|주간근무|주간근무자|주간근무인원|주간근무자(총)?인원)$/], ['night', '야간 인원', /^(야간|야간인원|야간근무|야간근무자|야간근무인원|야간근무자(총)?인원)$/], ['total', '총 인원', /^(총인원|총계|합계|총원|근무인원|총근무인원|인원)$/],
  ['orders', '지시사항', /^(지시사항|전달사항|업무지시|지시및전달사항|지시전달사항)$/], ['work', '업무 내용', /^(업무내용|근무내용|주요업무|작업내용|금일업무|업무사항|근무사항|주요업무내용)$/], ['special', '특이사항', /^(특이사항|특기사항|이상유무|특이사항및조치)$/],
];
const plain = s => s.replace(/[\s:：·\[\]()<>＜＞■□▶○●*\-]/g, '').replace(/^\d+[.)]?/, '');
export const fieldOf = text => FIELDS.find(([, , re]) => re.test(plain(text)))?.[0] ?? null;
const MARK = /\{\{\s*([^{}]+?)\s*\}\}/g, markOf = name => fieldOf(name);

export async function unzip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = []; let e = bytes.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip');
  let total = 0; for (let n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true); n > 0; n--) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('zip'); const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), full = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nl)); if ((total += full) > 60e6) throw new Error('big');
    const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = bytes.subarray(from, from + size); if (!name.endsWith('/')) out.push([name, how === 0 ? raw.slice() : new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())]);
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
}
const read = b => { const d = new DOMParser().parseFromString(new TextDecoder().decode(b), 'application/xml'); if (d.querySelector('parsererror')) throw new Error('xml'); return d; }, save = d => { const s = new XMLSerializer().serializeToString(d); return s.startsWith('<?xml') ? s : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${s}`; };
const kids = (e, n) => [...e.childNodes].filter(x => x.localName === n);
/** 채울 값과 찾은 칸 이름을 돌려준다. 하나도 못 찾으면 found가 비어 있다 */
export async function fillForm(bytes, name, data, shots = []) {
  const files = new Map(await unzip(bytes)), found = new Set(); const kind = files.has('word/document.xml') ? 'docx' : files.has('xl/workbook.xml') ? 'xlsx' : null; if (!kind) throw new Error('kind');
  if (kind === 'docx') docxFill(files, data, found, shots); else xlsxFill(files, data, found);
  return { kind, bytes: zip([...files]), found: FIELDS.filter(([k]) => found.has(k)).map(x => x[1]), missing: FIELDS.filter(([k]) => !found.has(k) && String(data[k] ?? '').trim()).map(x => x[1]) };
}
function docxFill(files, data, found, shots) {
  const d = read(files.get('word/document.xml')), W = d.documentElement.namespaceURI, el = n => d.createElementNS(W, `w:${n}`), all = n => [...d.getElementsByTagNameNS(W, n)], text = e => [...e.getElementsByTagNameNS(W, 't')].map(t => t.textContent).join('');
  const run = (like, s) => { const r = el('r'), pr = like && kids(like, 'rPr')[0]; if (pr) r.append(pr.cloneNode(true)); const t = el('t'); t.setAttribute('xml:space', 'preserve'); t.textContent = s; r.append(t); return r; };
  const write = (p, value) => { const like = p.getElementsByTagNameNS(W, 'r')[0], mark = kids(p, 'pPr')[0] && kids(kids(p, 'pPr')[0], 'rPr')[0], style = like ?? (mark && (() => { const r = el('r'), c = el('rPr'); for (const x of mark.childNodes) c.append(x.cloneNode(true)); r.append(c); return r; })()); const [first, ...rest] = value.split('\n'); for (const r of [...p.childNodes]) if (r.localName !== 'pPr') r.remove(); p.append(run(style, first)); let last = p; for (const s of rest) { const q = el('p'), pr = kids(p, 'pPr')[0]; if (pr) q.append(pr.cloneNode(true)); q.append(run(style, s)); last.after(q); last = q; } };
  const put = (k, p) => { found.add(k); write(p, String(data[k] ?? '')); };
  for (const p of all('p')) { const s = text(p); if (!s.includes('{{')) continue; const out = s.replace(MARK, (m, n) => { const k = markOf(n); if (!k) return m; found.add(k); return String(data[k] ?? ''); }); if (out !== s) write(p, out); }
  for (const t of all('tbl')) {
    const rows = kids(t, 'tr').map(r => { let c = 0; return kids(r, 'tc').map(tc => { const pr = kids(tc, 'tcPr')[0], span = Number(pr && kids(pr, 'gridSpan')[0]?.getAttributeNS(W, 'val')) || 1, x = { tc, c, span, s: text(tc) }; c += span; return x; }); });
    rows.forEach((row, i) => row.forEach((x, j) => { const k = fieldOf(x.s); if (!k || found.has(k)) return; const empty = y => y && !y.s.trim() && !y.tc.getElementsByTagNameNS(W, 'tbl').length, side = row[j + 1], below = rows[i + 1]?.find(y => y.c <= x.c && y.c + y.span > x.c), to = empty(side) ? side : empty(below) ? below : null; if (!to) return; put(k, kids(to.tc, 'p')[0]); to.s = ' - '; }));
  }
  for (const p of all('p')) { const s = text(p), m = /^(.{1,14}?)\s*[:：][\s_.]*$/.exec(s), k = m && fieldOf(m[1]); if (k && !found.has(k) && p.parentNode.localName === 'body') { found.add(k); const v = String(data[k] ?? '').split('\n'); write(p, `${m[1]}: ${v.length > 1 ? '\n' : ''}${v.join('\n')}`); } }
  if (shots.length) {
    const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', rp = 'word/_rels/document.xml.rels', rel = read(files.get(rp) ?? new TextEncoder().encode('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>')), ct = read(files.get('[Content_Types].xml')); if (![...ct.documentElement.children].some(x => x.getAttribute('Extension')?.toLowerCase() === 'jpg')) { const x = ct.createElementNS(ct.documentElement.namespaceURI, 'Default'); x.setAttribute('Extension', 'jpg'); x.setAttribute('ContentType', 'image/jpeg'); ct.documentElement.prepend(x); files.set('[Content_Types].xml', new TextEncoder().encode(save(ct))); }
    const body = d.getElementsByTagNameNS(W, 'body')[0], end = kids(body, 'sectPr').at(-1), add = x => end ? end.before(x) : body.append(x), line = s => { const p = el('p'); p.append(run(null, s)); add(p); }; line(''); line('사진 · 영상 캡처');
    shots.forEach((s, i) => { const id = `jpic${i + 1}`, k = Math.min(4300000 / s.w, 3000000 / s.h), cx = Math.round(s.w * k), cy = Math.round(s.h * k); files.set(`word/media/${id}.jpg`, s.bytes); const x = rel.createElementNS(rel.documentElement.namespaceURI, 'Relationship'); x.setAttribute('Id', id); x.setAttribute('Type', `${R}/image`); x.setAttribute('Target', `media/${id}.jpg`); rel.documentElement.append(x);
      const g = new DOMParser().parseFromString(`<w:p xmlns:w="${W}" xmlns:r="${R}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${9000 + i}" name="${id}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${9000 + i}" name="${id}.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`, 'application/xml'); add(d.importNode(g.documentElement, true)); line(s.text); });
    files.set(rp, new TextEncoder().encode(save(rel)));
  }
  files.set('word/document.xml', new TextEncoder().encode(save(d)));
}
const colNo = s => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0), colName = n => { let s = ''; for (; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
function xlsxFill(files, data, found) {
  const ss = files.get('xl/sharedStrings.xml'), shared = ss ? kids(read(ss).documentElement, 'si').map(x => [...x.getElementsByTagName('*')].filter(t => t.localName === 't').map(t => t.textContent).join('')) : [];
  for (const path of [...files.keys()].filter(k => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort()) {
    const d = read(files.get(path)), N = d.documentElement.namespaceURI, get = n => [...d.getElementsByTagNameNS(N, n)], cells = new Map(); let hit = false;
    for (const c of get('c')) { const [, a, b] = /^([A-Z]+)(\d+)$/.exec(c.getAttribute('r')), t = c.getAttribute('t'), v = kids(c, 'v')[0]?.textContent ?? ''; cells.set(`${colNo(a)},${b}`, { c, s: t === 's' ? shared[v] ?? '' : t === 'inlineStr' ? c.textContent : v, f: !!kids(c, 'f').length }); }
    const merges = get('mergeCell').map(m => { const [, a, b, x, y] = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(m.getAttribute('ref')); return [colNo(a), +b, colNo(x), +y]; }), box = (x, y) => merges.find(m => x >= m[0] && x <= m[2] && y >= m[1] && y <= m[3]) ?? [x, y, x, y];
    const free = (x, y) => { const c = cells.get(`${x},${y}`); return !c || (!c.s.trim() && !c.f); };
    const write = (x, y, value) => { hit = true; let row = get('row').find(r => +r.getAttribute('r') === y); if (!row) { row = d.createElementNS(N, 'row'); row.setAttribute('r', y); const next = get('row').find(r => +r.getAttribute('r') > y); next ? next.before(row) : get('sheetData')[0].append(row); } let c = cells.get(`${x},${y}`)?.c; if (!c) { c = d.createElementNS(N, 'c'); c.setAttribute('r', colName(x) + y); const next = kids(row, 'c').find(k => colNo(/^[A-Z]+/.exec(k.getAttribute('r'))[0]) > x); next ? next.before(c) : row.append(c); } c.replaceChildren(); c.setAttribute('t', 'inlineStr'); const is = d.createElementNS(N, 'is'), t = d.createElementNS(N, 't'); t.setAttribute('xml:space', 'preserve'); t.textContent = value; is.append(t); c.append(is); cells.set(`${x},${y}`, { c, s: value || ' - ', f: false }); };
    for (const [at, c] of [...cells]) { const [x, y] = at.split(',').map(Number); if (c.s.includes('{{')) { const out = c.s.replace(MARK, (m, n) => { const k = markOf(n); if (!k) return m; found.add(k); return String(data[k] ?? ''); }); if (out !== c.s) write(x, y, out); continue; } const k = fieldOf(c.s); if (!k || found.has(k)) continue; const m = box(x, y), to = free(m[2] + 1, m[1]) ? [m[2] + 1, m[1]] : free(m[0], m[3] + 1) ? [m[0], m[3] + 1] : null; if (to) { found.add(k); write(...to, String(data[k] ?? '')); } }
    if (hit) files.set(path, new TextEncoder().encode(save(d)));
  }
}
