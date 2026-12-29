// 근무자 파일로 올리기: 엑셀·워드·한글(hwp, hwpx)·CSV·글 파일에서 포지션, 이름, 전화번호를 찾는다. 파일은 휴대폰 안에서만 읽고 어디에도 보내지 않는다
import { unzip } from './form.js';
import { hwp, isOle } from './hwp.js';
import { phoneText } from './staff.js';

const td = b => new TextDecoder().decode(b), ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = s => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (m, h, d, n) => h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : ENT[n] ?? m);
const all = (s, tag) => [...s.matchAll(new RegExp(`<(?:\\w+:)?${tag}(?=[\\s>/])[^>]*?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${tag}>)`, 'g'))], texts = (s, tag = 't') => all(s, tag).map(m => plain(m[1] ?? '')).join('');
const tidy = s => String(s ?? '').replace(/[\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim();
const col = a => [...a].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

function xlsx(files) {
  const shared = files.has('xl/sharedStrings.xml') ? all(td(files.get('xl/sharedStrings.xml')), 'si').map(m => texts((m[1] ?? '').replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, ''))) : [];
  return [...files.keys()].filter(k => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a, b) => parseInt(a.slice(19)) - parseInt(b.slice(19))).map(k => all(td(files.get(k)), 'row').map(r => {
    const row = []; for (const c of (r[1] ?? '').matchAll(/<(?:\w+:)?c(?=[\s>])([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) { const at = /\br="([A-Z]+)\d+"/.exec(c[1]), t = /\bt="(\w+)"/.exec(c[1])?.[1], v = texts(c[2] ?? '', 'v'); row[at ? col(at[1]) : row.length] = tidy(t === 's' ? shared[+v] : t === 'inlineStr' ? texts(c[2] ?? '') : /^\d(\.\d+)?E\+?\d+$/i.test(v) ? String(Number(v)) : v); }
    return Array.from(row, x => x ?? '');
  }));
}
/** 워드(w:)와 한글(hp:)의 표. 표 밖의 글은 한 줄씩 */
function pages(xml, order = false) {
  if (order) { const out = []; for (const b of xml.matchAll(/<(?:\w+:)?tbl(?=[\s>])[\s\S]*?<\/(?:\w+:)?tbl>|<(?:\w+:)?p(?=[\s>])[^>]*?(?:\/>|>[\s\S]*?<\/(?:\w+:)?p>)/g)) { if (/^<(?:\w+:)?tbl/.test(b[0])) for (const r of all(b[0], 'tr')) out.push(all(r[1] ?? '', 'tc').map(c => tidy(all(c[1] ?? '', 'p').map(p => texts(p[1] ?? '')).join(' ')))); else if (/(?:\w+:)?tbl[\s>]/.test(b[0])) for (const p of all(b[0].replace(/^<[^>]*>/, ''), 't')) out.push([tidy(plain(p[1] ?? ''))]); else { const t = tidy(texts(b[0])); if (t) out.push([t]); } } return [out]; }
  const cells = r => all(r, 'tc').map(c => tidy(all(c[1] ?? '', 'p').map(p => texts(p[1] ?? '')).join(' '))), tables = all(xml, 'tbl').map(t => all(t[1] ?? '', 'tr').map(r => cells(r[1] ?? '')));
  const rest = xml.replace(/<(?:\w+:)?tbl(?=[\s>])[\s\S]*?<\/(?:\w+:)?tbl>/g, ''); return [...tables, all(rest, 'p').map(p => split(all(p[1] ?? '', 't|\\w+:tab').length ? texts((p[1] ?? '').replace(/<(?:\w+:)?tab\/>/g, '<t>\t</t>')) : '')).filter(r => r.length)];
}
const split = line => { const s = line.trim(); return !s ? [] : /[\t|,;/]/.test(s) ? s.split(/\s*[\t|,;/]\s*/).map(tidy).filter(Boolean) : s.replace(/(01\d)[\s.-]+(\d{3,4})[\s.-]+(\d{4})/g, '$1-$2-$3').split(/\s+/); };
function csv(text) {
  const first = text.split(/\r?\n/).slice(0, 5).join('\n'), d = ['\t', ';', ','].find(x => first.includes(x)); if (!d) return [text.split(/\r?\n/).map(split).filter(r => r.length)];
  const rows = [[]]; let q = false, cell = ''; const end = () => { rows.at(-1).push(tidy(cell)); cell = ''; };
  for (let i = 0; i < text.length; i++) { const c = text[i]; if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"' && !cell.trim()) { q = true; cell = ''; } else if (c === d) end(); else if (c === '\n') { end(); rows.push([]); } else if (c !== '\r') cell += c; }
  end(); return [rows];
}
/** 파일 하나 → 표 여러 개(줄과 칸). 못 읽는 종류면 Error('kind') */
export async function tablesOf(bytes, { order = false } = {}) {
  if (bytes.tables) return bytes.tables; /* PDF와 사진은 read.js가 먼저 읽어 준다 */
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const files = new Map(await unzip(bytes)); if (files.has('xl/workbook.xml')) return xlsx(files); if (files.has('word/document.xml')) return pages(td(files.get('word/document.xml')), order);
    const parts = [...files.keys()].filter(k => /^Contents\/section\d+\.xml$/.test(k)).sort(); if (parts.length) return parts.flatMap(k => pages(td(files.get(k)), order)); throw new Error('kind');
  }
  if (isOle(bytes)) { const parts = await hwp(bytes), lines = parts.filter(p => p.text); return order ? [parts.flatMap(p => p.rows ?? [[p.text]])] : [...parts.filter(p => p.rows).map(p => p.rows), lines.map(p => split(p.text)).filter(r => r.length)]; }
  if (bytes.subarray(0, 2000).includes(0)) throw new Error('kind'); if (td(bytes.subarray(0, 5)) === '%PDF-') throw new Error('kind');
  let text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { text = new TextDecoder('euc-kr').decode(bytes); } return csv(text);
}

const HEAD = { name: /^(성명|이름|성함|근무자(명|이름|성명)?|직원명?|사원명|요원명?|담당자(명)?|name)$/i, phone: /(전화|연락처|휴대폰|핸드폰|휴대전화|모바일|폰번호|^hp$|^h\.p\.?$|phone|mobile|^tel)/i, post: /(포지션|포스트|위치|근무지|근무처|배치|구역|장소|초소|담당업무|자리|^담당$|position|^post$)/i };
const EXTRA = { relief: /^(교대자|교대근무자|교대조|교대인원|교대자명|교대자이름|대체자|다음근무자)$/, time: /^(근무시간|교대시간|시간대?|근무시각)$/ };
const headOf = s => { const t = s.replace(/[\s()·:*\d]/g, ''); return Object.keys(EXTRA).find(k => EXTRA[k].test(t)) ?? Object.keys(HEAD).find(k => HEAD[k].test(t)); };
/** "09:00~13:00", "9시-13시" */
const spanOf = s => { const m = /(\d{1,2})(?:[:시]\s*(\d{2})?)?분?\s*[~\-–]\s*(\d{1,2})(?:[:시]\s*(\d{2})?)?/.exec(s ?? ''), f = (h, n) => `${String(h % 24).padStart(2, '0')}:${n ?? '00'}`; return m && +m[1] < 25 && +m[3] < 25 ? { from: f(+m[1], m[2]), to: f(+m[3], m[4]) } : {}; };
const NOBODY = /^(합계|소계|총원|총계|계|공석|미정|없음|비고|-+|\d+)$/, LASTNAME = /^(김|이|박|최|정|강|조|윤|장|임|한|오|서|신|권|황|안|송|전|홍|유|고|문|양|손|배|백|허|남|심|노|하|곽|성|차|주|우|구|민|류|나|진|지|엄|채|원|천|방|공|현|함|변|염|여|추|도|소|석|선|설|마|길|연|위|표|명|기|반|왕|금|옥|육|인|맹|제|모|탁|국|어|은|편|용|예|봉|사|부|남궁|황보|선우|제갈)[가-힣]{1,3}$/;
const PLACE = /^[정후동서남북중옆앞뒷]문$|안내|주차|의무|무대|창고|매표|입구|출구|본부|통제|화장실|검표|상황실|체험|부스|하역|구역|\d층|홀$/; // 이름처럼 보이는 자리 이름
/** 전화번호 칸: 엑셀이 앞의 0을 지운 번호도 되살린다 */
export const telOf = s => { const d = s.replace(/^\+?82[\s-]*/, '0').replace(/\D/g, ''); return phoneText(/^1[016789]\d{7,8}$/.test(d) ? `0${d}` : d); };
const isTel = s => /^[\d\s.()+-]+$/.test(s) && !!telOf(s);
/** 표들 → [{post, name, phone}] 겹치는 사람은 한 번만 */
export function crewRows(tables, known = []) {
  const out = [], seen = new Set(), knows = s => known.some(k => k.replace(/\s/g, '') === s.replace(/\s/g, '')), put = (post, name, phone, more = {}) => { const n = tidy(name).slice(0, 20), tel = tidy(phone); if (!n || NOBODY.test(n.replace(/\s/g, '')) || headOf(n) === 'name') return; const p = telOf(tel) || tel.slice(0, 20), k = `${n}/${p}`; if (seen.has(k)) return; seen.add(k); out.push({ post: tidy(post).slice(0, 20), name: n, phone: p, ...(tidy(more.relief) && { relief: tidy(more.relief) }), ...spanOf(more.time) }); };
  for (const rows of tables) {
    let groups = null; const last = [];
    for (const row of rows) {
      const kinds = row.map(c => c ? headOf(c) : undefined), at = k => kinds.flatMap((x, i) => x === k ? [i] : []), names = at('name');
      if (names.length && (at('phone').length || at('post').length)) { const near = (list, i, k) => list.length === names.length ? list[k] : list.length === 1 ? list[0] : list.reduce((a, b) => a === undefined || Math.abs(b - i) < Math.abs(a - i) ? b : a, undefined); groups = names.map((n, k) => ({ n, t: near(at('phone'), n, k), p: near(at('post'), n, k), r: near(at('relief'), n, k), h: near(at('time'), n, k) })); last.length = 0; continue; }
      if (groups) { groups.forEach((g, k) => { const post = g.p === undefined ? '' : row[g.p] ?? ''; if (post) last[k] = post; if (row[g.n]) put(last[k] ?? '', row[g.n], g.t === undefined ? '' : row[g.t] ?? '', { relief: row[g.r], time: row[g.h] }); }); continue; } // 합친 칸은 위의 포지션을 이어 쓴다
      const t = row.findIndex(isTel); if (t < 0) continue; const words = row.filter((c, i) => i !== t && c && !/^\d+[.)]?$/.test(c)); if (!words.length) continue; // 제목 줄이 없으면 전화번호가 있는 줄만
      const name = words.find(w => LASTNAME.test(w) && !knows(w) && !PLACE.test(w)) ?? words.findLast(w => !knows(w) && !PLACE.test(w)) ?? words.at(-1); put(words.filter(w => w !== name).slice(0, 1).join(' '), name, row[t]);
    }
  }
  return out.slice(0, 500);
}
