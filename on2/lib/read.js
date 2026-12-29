// PDF와 사진 속 글자 읽기. 파일은 이 기기 안에서만 읽고 어디에도 보내지 않는다. 읽는 도구(pdf.js, Tesseract.js: 둘 다 무료, Apache-2.0)는 처음 쓸 때 한 번만 받는다
const at = p => new URL(`../../vendor/${p}`, import.meta.url).href, MAX_PAGES = 60, MAX_SCAN = 8;
/** 조각 글자 → 줄과 칸. parts: [{ t, x, y, w, h }] (y는 아래로 갈수록 큼). tight: 한글 사이가 벌어져 읽히는 사진용 */
export function linesOf(parts, tight = false) {
  const lines = []; for (const p of parts.filter(p => p.t.trim()).sort((a, b) => a.y - b.y)) { const l = lines.findLast(l => Math.abs(l.y - p.y) < Math.max(l.h, p.h) * .55); if (l) { l.p.push(p); l.y += (p.y - l.y) / l.p.length; l.h = Math.max(l.h, p.h); } else lines.push({ y: p.y, h: p.h, p: [p] }); }
  return lines.sort((a, b) => a.y - b.y).map(l => { const row = []; let end = null; for (const p of l.p.sort((a, b) => a.x - b.x)) { const gap = end === null ? Infinity : p.x - end, t = p.t.replace(/\s+/g, ' '); if (gap > l.h * 1.25) row.push(t.trim()); else row[row.length - 1] += (gap > l.h * (tight ? .3 : .16) && !/\s$/.test(row.at(-1)) && !/^\s/.test(t) ? ' ' : '') + t; end = p.x + p.w; } return row.map(c => c.trim()).map(c => tight && /^[가-힣]( [가-힣]){1,3}$/.test(c) ? c.replace(/ /g, '') : c).filter(c => c && !(tight && /^[_|.,\-~'"`:;]+$/.test(c))); }).filter(r => r.length);
}
/** 한 칸에 이름과 전화번호가 붙어 있으면 나눈다: "정문 김하늘 010-0000-0001" */
export const cells = rows => rows.map(r => r.flatMap(c => { const m = /^(.*?)\s*(01[016789][\s.\-]*\d{3,4}[\s.\-]*\d{4})\s*(.*)$/.exec(c); return m ? [...m[1].split(/\s+/), m[2].replace(/[\s.]+/g, '-').replace(/-+/g, '-'), m[3]].filter(Boolean) : [c]; }));
const pack = (rows, more = {}) => ({ tables: [cells(rows)], lines: rows.map(r => r.join(' | ')).join('\n'), ...more });
let engine = null, resting = null;
async function reader(note) {
  clearTimeout(resting); engine ??= (async () => { const { default: T, createWorker } = await import(at('ocr/tesseract.esm.min.js')), w = await (createWorker ?? T.createWorker)('kor', 1, { workerPath: at('ocr/worker.min.js'), corePath: at('ocr'), langPath: at('ocr'), workerBlobURL: false, gzip: true, logger: m => reader.note?.(m), errorHandler: e => console.warn('ocr', e?.message ?? e) }); await w.setParameters({ tessedit_pageseg_mode: '11', preserve_interword_spaces: '1' }); return w; })().catch(e => { engine = null; throw e; });
  reader.note = note; return engine;
}
/** 사진(또는 그림으로 된 PDF 한 장)의 글자 */
async function look(canvas, note) {
  const w = await reader(m => { if (m.status === 'recognizing text') note?.(m.progress); }), { data } = await w.recognize(canvas, {}, { text: true, blocks: true }), parts = (data.blocks ?? []).flatMap(b => b.paragraphs.flatMap(p => p.lines.flatMap(l => l.words.filter(x => x.confidence > 25).map(x => ({ t: x.text, x: x.bbox.x0, y: (l.bbox.y0 + l.bbox.y1) / 2, w: x.bbox.x1 - x.bbox.x0, h: l.bbox.y1 - l.bbox.y0 })))));
  resting = setTimeout(async () => { const old = engine; engine = null; try { (await old)?.terminate(); } catch { /* 이미 꺼졌다 */ } }, 9e4); return { rows: linesOf(parts, true), sure: Math.round(data.confidence ?? 0) };
}
/** 작은 글자는 키우고 큰 사진은 줄인다. 종이 사진의 그늘을 없애려고 흑백으로 바꾼다 */
export function ready(img, w = img.width, h = img.height) {
  const k = Math.min(3, Math.max(.2, 2200 / Math.max(w, h))), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height), p = d.data; for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; clean(p, c.width, c.height); x.putImageData(d, 0, 0); return c;
}
/** 그늘을 고르게 하고 흑백으로 나눈 뒤 표의 줄을 지운다. 줄이 있으면 칸 속 글자를 그림으로 잘못 본다 */
function clean(p, w, h) {
  const R = Math.max(12, Math.round(Math.max(w, h) / 60)), sum = new Float64Array((w + 1) * (h + 1)), ink = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += p[(y * w + x) * 4]; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row; } }
  for (let y = 0; y < h; y++) { const a = Math.max(0, y - R), b = Math.min(h, y + R + 1); for (let x = 0; x < w; x++) { const l = Math.max(0, x - R), r = Math.min(w, x + R + 1), m = (sum[b * (w + 1) + r] - sum[a * (w + 1) + r] - sum[b * (w + 1) + l] + sum[a * (w + 1) + l]) / ((b - a) * (r - l)); if (p[(y * w + x) * 4] < m - Math.max(10, m * .1)) ink[y * w + x] = 1; } }
  /* 가로·세로로 아주 길게 이어진 것은 글자가 아니라 표의 줄이다. 조금 기운 사진도 되게 한두 점 어긋남은 이어서 본다 */
  const kill = new Uint8Array(w * h), walk = (across, long, get) => { for (let v = 0; v < across[0]; v++) for (let u = 0; u < across[1];) { if (!get(u, v)) { u++; continue; } let e = u, gap = 0, k = u; for (; k < across[1] && gap < 3; k++) if (get(k, v)) { e = k; gap = 0; } else gap++; if (e - u >= long) for (let q = u; q <= e; q++) mark(q, v, across[2]); u = e + 1; } };
  const mark = (q, v, flat) => { for (let o = -3; o <= 3; o++) { const x = flat ? q : v + o, y = flat ? v + o : q; if (x >= 0 && y >= 0 && x < w && y < h) kill[y * w + x] = 1; } };
  walk([h, w, true], Math.round(w * .045), (u, v) => ink[v * w + u]); walk([w, h, false], Math.round(Math.max(w, h) * .032), (u, v) => ink[u * w + v]);
  for (let i = 0; i < w * h; i++) p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = ink[i] && !kill[i] ? 0 : 255;
}
export async function readPhoto(img, note) { const r = await look(ready(img), note); return pack(r.rows, { photo: true, sure: r.sure }); }
let lib = null; async function open(bytes) { lib ??= import(at('pdf/pdf.min.mjs')).then(m => { m.GlobalWorkerOptions.workerSrc = at('pdf/pdf.worker.min.mjs'); return m; }).catch(e => { lib = null; throw e; }); return (await lib).getDocument({ data: bytes.slice(), cMapUrl: at('pdf/cmaps/'), cMapPacked: true, wasmUrl: at('pdf/wasm/'), useWasm: true, enableXfa: false, stopAtErrors: false, verbosity: 0 }); }
async function paint(page, wide) { const v = page.getViewport({ scale: 1 }), view = page.getViewport({ scale: Math.min(4, wide / v.width) }), c = document.createElement('canvas'); c.width = Math.round(view.width); c.height = Math.round(view.height); await page.render({ canvas: c, viewport: view }).promise; return c; }
export async function readPdf(bytes, note) {
  const task = await open(bytes); let doc; try { doc = await task.promise; } catch (e) { throw new Error(/password/i.test(`${e?.name}${e?.message}`) ? 'password' : 'pdf'); }
  try { const rows = [], n = Math.min(doc.numPages, MAX_PAGES); let photo = false, scans = 0, sure = 100;
    for (let i = 1; i <= n; i++) { const page = await doc.getPage(i), v = page.getViewport({ scale: 1 }), { items } = await page.getTextContent(), parts = items.filter(t => t.str).map(t => { const [x, y] = v.convertToViewportPoint(t.transform[4], t.transform[5]), h = Math.hypot(t.transform[2], t.transform[3]) || t.height || 10; return { t: t.str, x, y, w: t.width, h }; });
      if (parts.reduce((k, p) => k + p.t.replace(/\s/g, '').length, 0) >= 12) rows.push(...linesOf(parts)); else if (scans < MAX_SCAN) { scans++; const r = await look(ready(await paint(page, 2000)), p => note?.((i - 1 + p) / n, i, n)); if (r.rows.length) { photo = true; sure = Math.min(sure, r.sure); rows.push(...r.rows); } }
      page.cleanup(); note?.(i / n, i, n); }
    return pack(rows, { photo, sure, pages: doc.numPages, cutPages: doc.numPages > n }); } finally { task.destroy(); }
}
/** 받은 PDF를 화면에 그린다 */
/** 도면으로 쓸 첫 쪽 그림 */
export async function pdfPic(bytes, wide = 2000) { const task = await open(bytes); try { const doc = await task.promise; return await paint(await doc.getPage(1), wide); } finally { task.destroy?.(); } }
export async function showPdf(bytes, box, wide = 1000, max = 20) { const task = await open(bytes); try { const doc = await task.promise; for (let i = 1; i <= Math.min(doc.numPages, max); i++) { const c = await paint(await doc.getPage(i), wide); if (!box.isConnected) return; c.style.width = '100%'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${i}쪽`); box.append(c); } return doc.numPages; } finally { task.destroy(); } }
