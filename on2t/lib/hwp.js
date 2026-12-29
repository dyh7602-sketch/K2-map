// 예전 한글 파일(.hwp 5.0)에서 글과 표만 읽는다. 파일은 휴대폰 밖으로 나가지 않는다
const MAGIC = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]; export const isOle = b => MAGIC.every((x, i) => b[i] === x);
/** 여러 파일이 든 상자(OLE)에서 이름으로 꺼내기 */
function ole(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), u4 = p => v.getUint32(p, true), u2 = p => v.getUint16(p, true), big = 1 << u2(30), small = 1 << u2(32), at = s => (s + 1) * big, END = 0xfffffffa, limit = Math.ceil(b.length / big) + 2;
  const fats = []; for (let i = 0; i < 109; i++) { const s = u4(76 + i * 4); if (s < END) fats.push(s); } for (let s = u4(68), n = 0; s < END && n < limit; n++) { for (let i = 0; i < big / 4 - 1; i++) { const x = u4(at(s) + i * 4); if (x < END) fats.push(x); } s = u4(at(s) + big - 4); }
  const next = s => { const f = fats[Math.floor(s / (big / 4))]; return f === undefined ? 0xffffffff : u4(at(f) + s % (big / 4) * 4); };
  const chain = (s, size = Infinity) => { const parts = []; let n = 0; for (let k = 0; s < END && k < limit && n < size; k++) { parts.push(b.subarray(at(s), at(s) + big)); n += big; s = next(s); } const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return size < out.length ? out.subarray(0, size) : out; };
  const dir = chain(u4(48)), dv = new DataView(dir.buffer, dir.byteOffset, dir.byteLength), list = []; for (let p = 0; p + 128 <= dir.length; p += 128) { const n = dv.getUint16(p + 64, true); list.push({ name: n > 1 ? new TextDecoder('utf-16le').decode(dir.subarray(p, p + n - 2)) : '', type: dir[p + 66], left: dv.getUint32(p + 68, true), right: dv.getUint32(p + 72, true), child: dv.getUint32(p + 76, true), start: dv.getUint32(p + 116, true), size: dv.getUint32(p + 120, true) }); }
  const mini = list[0] ? chain(list[0].start, list[0].size) : new Uint8Array(), mfat = chain(u4(60)), mv = new DataView(mfat.buffer, mfat.byteOffset, mfat.byteLength), cut = u4(56);
  const read = e => { if (e.size >= cut) return chain(e.start, e.size); const out = new Uint8Array(e.size); let o = 0; for (let s = e.start, k = 0; s < END && o < e.size && k < 1e6; k++) { const p = mini.subarray(s * small, Math.min((s + 1) * small, s * small + e.size - o)); out.set(p, o); o += small; s = s * 4 + 4 <= mfat.length ? mv.getUint32(s * 4, true) : END; } return out; };
  const files = new Map(), seen = new Set(), walk = (i, path) => { if (i >= list.length || seen.has(i)) return; seen.add(i); const e = list[i]; walk(e.left, path); if (e.type === 1) walk(e.child, `${path}${e.name}/`); else if (e.type === 2) files.set(path + e.name, () => read(e)); walk(e.right, path); }; if (list[0]) walk(list[0].child, ''); return files;
}
const inflate = async raw => { const s = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let n = 0; try { for (;;) { const { done, value } = await s.read(); if (done) break; parts.push(value); if ((n += value.length) > 6e7) throw new Error('big'); } } catch (e) { if (!n || e.message === 'big') throw e; /* 끝에 남는 바이트가 있어도 읽은 데까지 쓴다 */ } const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
const WIDE = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]); // 여덟 칸을 차지하는 조종 글자
function words(d) { const v = new DataView(d.buffer, d.byteOffset, d.byteLength); let s = ''; for (let i = 0; i + 2 <= d.length; i += 2) { const c = v.getUint16(i, true); if (c >= 32) s += String.fromCharCode(c); else { if (c === 9) s += '\t'; else if (c === 10 || c === 24 || c === 30 || c === 31) s += c === 10 ? '\n' : ' '; if (WIDE.has(c)) i += 14; } } return s; }
/** 구역 하나 → [{ rows }(표) | { text }(줄)] 순서대로 */
function section(d) {
  const v = new DataView(d.buffer, d.byteOffset, d.byteLength), out = [], open = []; let p = 0;
  while (p + 4 <= d.length) {
    const h = v.getUint32(p, true), tag = h & 1023, level = h >> 10 & 1023; let size = h >>> 20; p += 4; if (size === 4095) { size = v.getUint32(p, true); p += 4; } const body = d.subarray(p, p + size); p += size; while (open.length && level <= open.at(-1).level && tag !== 72 && tag !== 77) open.pop();
    if (tag === 71 && body.length >= 4 && String.fromCharCode(body[3], body[2], body[1], body[0]) === 'tbl ') { while (open.length && level <= open.at(-1).level) open.pop(); const t = { level, rows: [], cell: null }; (open.at(-1)?.cell ? open.at(-1).inner ??= [] : out).push(t); open.push(t); if (open.length > 1) t.outer = open.at(-2); }
    else if (tag === 72) { while (open.length && level <= open.at(-1).level) open.pop(); const t = open.at(-1); if (t && level === t.level + 1 && body.length >= 12) { const b = new DataView(body.buffer, body.byteOffset, body.byteLength), c = b.getUint16(8, true), r = b.getUint16(10, true); if (r < 5000 && c < 300) { t.cell = { r, c }; (t.rows[r] ??= [])[c] ??= ''; } } }
    else if (tag === 67) { const s = words(body), t = open.at(-1); if (t?.cell) { const row = t.rows[t.cell.r]; row[t.cell.c] = `${row[t.cell.c]}${row[t.cell.c] && s.trim() ? ' ' : ''}${s.trim()}`; } else for (const l of s.split('\n')) if (l.trim()) out.push({ text: l.trim() }); }
  }
  return out;
}
/** .hwp → 표와 줄. 암호가 걸렸거나 배포용이면 Error('locked') */
export async function hwp(bytes) {
  const files = ole(bytes), head = files.get('FileHeader')?.(); if (!head || new TextDecoder().decode(head.subarray(0, 17)) !== 'HWP Document File') throw new Error('kind'); const flag = new DataView(head.buffer, head.byteOffset, head.byteLength).getUint32(36, true); if (flag & 6) throw new Error('locked');
  const keys = [...files.keys()].filter(k => /^BodyText\/Section\d+$/.test(k)).sort((a, b) => parseInt(a.slice(16)) - parseInt(b.slice(16))), out = []; for (const k of keys) { const raw = files.get(k)(); out.push(...section(flag & 1 ? await inflate(raw) : raw)); }
  const flat = x => x.flatMap(t => t.rows ? [{ rows: Array.from(t.rows, r => Array.from(r ?? [], c => c ?? '')) }, ...flat(t.inner ?? [])] : [t]); return flat(out);
}
