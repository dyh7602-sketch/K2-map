// 행사 서류(안전 계획서, 행사 안내)에서 물음에 맞는 대목을 찾는다. 파일은 휴대폰 안에서 글만 뽑고, 휴대전화 번호와 주민등록번호는 가린다
import { tablesOf } from './crewfile.js';
export const DOC_MAX = 60000, DOCS = 6;
const tidy = s => s.toLowerCase().replace(/[\s?!.,~“”"'()·:]/g, '');
/** 근무자 휴대폰에도 가는 글이라 개인 번호는 뺀다 */
export const mask = s => s.replace(/\d{6}\s*-\s*[1-4]\d{6}/g, '(주민번호 가림)').replace(/01[016789][\s.-]?\d{3,4}[\s.-]?\d{4}/g, '(휴대전화 가림)');
export async function docText(bytes, name = '') {
  if (/\.(txt|md)$/i.test(name)) { let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { t = new TextDecoder('euc-kr').decode(bytes); } return pack(t.split(/\r?\n/)); }
  return pack((await tablesOf(bytes, { order: true })).flatMap(rows => rows.map(r => r.filter(Boolean).filter((c, i, a) => c !== a[i - 1]).join(' | '))));
}
const pack = lines => { const t = mask(lines.map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n')); return { text: t.slice(0, DOC_MAX), cut: t.length > DOC_MAX }; };
const JOSA = /(에서는|에서|으로는|으로|에게|한테|까지|부터|이라고|라고|이랑|하고|에는|에|은|는|이|가|을|를|의|로|와|과|도|만|야|요)$/, STOP = /^(어떻게|어디|언제|누구|누가|무엇|뭐|뭐야|무슨|왜|몇|몇시|알려|알려줘|줘|해|해줘|해야|하나요|되나요|있어|있나요|돼|되면|하면|나면|생기면|지금|우리|나|내가|좀|그|이|저|행사|행사장|근무자|있는|하는|할|수|것|거|대해|대해서|관련|내용|방법|경우|때|계획서|서류|파일)$/;
export const wordsOf = q => [...new Set(q.toLowerCase().replace(/[?!.,~“”"'()]/g, ' ').split(/\s+/).map(w => { const v = w.replace(JOSA, ''); return v.length > 1 ? v : w; }).filter(w => w.length > 1 && !STOP.test(w)))];
const HEADS = /^(제?\s*\d+\s*[장절조항.)]|[①-⑳]|[가-하]\s*[.)]|[□■○●◆▶◎Ⅰ-Ⅹ※-])/;
/** docs: [{ name, text }] → { name, text, score } | null */
export function findDoc(q, docs) {
  const words = wordsOf(q); if (!words.length || !docs?.length) return null; let best = null;
  const all = docs.map(d => ({ name: d.name, lines: d.text.split('\n').map(raw => ({ raw, t: tidy(raw) })) })), total = all.reduce((n, d) => n + d.lines.length, 0), key = words.map(tidy), weight = key.map(w => { const n = all.reduce((k, d) => k + d.lines.filter(l => l.t.includes(w)).length, 0); return n ? Math.log(1 + total / n) : Math.log(1 + total) * .6; }), sum = weight.reduce((a, b) => a + b, 0);
  for (const d of all) d.lines.forEach((l, i) => {
    let hit = key.map(w => l.t.includes(w)); if (!hit.some(Boolean)) return; const short = l.raw.length < 30, next = d.lines.slice(i + 1, i + 4); hit = hit.map((h, k) => h || next.some(n => n.t.includes(key[k])) && .7); const score = hit.reduce((a, h, k) => a + (h === true ? 1 : h || 0) * weight[k], 0) / sum + (short && HEADS.test(l.raw) ? .04 : 0); if (score <= (best?.score ?? 0)) return;
    let text = l.raw, j = i + 1; while (j < d.lines.length && text.length < 230 && (short || text.length < 90) && !(j > i + 1 && d.lines[j].raw.length < 26 && HEADS.test(d.lines[j].raw) && HEADS.test(l.raw) && l.raw[0] === d.lines[j].raw[0])) text += `\n${d.lines[j++].raw}`; best = { name: d.name, text: text.slice(0, 420), score };
  });
  return best?.score >= .5 ? best : null;
}
