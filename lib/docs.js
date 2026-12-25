// 행사 서류(안전 계획서, 행사 안내)에서 물음에 맞는 대목을 찾는다. 파일은 휴대폰 안에서 글만 뽑고, 휴대전화 번호와 주민등록번호는 가린다
import { tablesOf } from './crewfile.js';
export const DOC_MAX = 60000, DOCS = 12;
const tidy = s => s.toLowerCase().replace(/[\s?!.,~“”"'()·:]/g, '');
/** 근무자 휴대폰에도 가는 글이라 개인 번호는 뺀다 */
export const mask = s => s.replace(/(?<!\d)\d{2}(?:0\d|1[0-2])(?:[0-2]\d|3[01])\s*[-–—~]?\s*[1-8][\d*]{6}(?![\d*])/g, '(주민번호 가림)').replace(/01[016789][\s.-]?\d{3,4}[\s.-]?\d{4}/g, '(휴대전화 가림)');
export async function docText(bytes, name = '') {
  if (bytes.tables) return pack(bytes.lines.split('\n'));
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
// ---- 행사 개요: 계획서에서 정해진 항목을 뽑아 정리한다 ----
const FIELDS = [['행사 이름', /^(행사명|행사\s*명칭|명칭|사업명|축제명|대회명|공연명|제목)$/], ['날짜와 시간', /^(행사)?(일시|일자|기간|행사일|날짜|개최일|개최기간|운영시간|시간)$/], ['장소', /^(행사)?(장소|위치|개최지|개최장소|주소)$/], ['주최·주관', /^(주최|주관|주최주관|주최및주관|주최자|후원|시행사|운영사|수행사)$/], ['예상 인원', /^(예상)?(참가|참석|관람|수용|참여|방문)?(인원|관람객|관람객수|인원수|최대수용인원|순간최대인원)$/], ['근무 인원', /^(안전|경호|경비|운영|근무|배치|투입)(요원|인력|인원|원)(수|배치|현황)?$/], ['내용', /^(행사)?(내용|개요|목적|취지|주요내용|프로그램|주요프로그램|구성)$/], ['비상 연락', /^(비상|긴급)?(연락처|연락망|연락|전화|상황실|종합상황실|상황실전화)(번호)?$/], ['집결지·대피', /^(집결지|대피장소|대피로|대피소|비상집결지|응급의료소|의무실|구급차위치)$/]];
const label = s => s.replace(/^[\s\d.)\-•·○●□■◆▶◎※①-⑳가-하]*[.)]\s*|^[\s•·○●□■◆▶◎※①-⑳\-]+|^\d+\s*[.)]\s*/g, '').replace(/[\s·/()]/g, '');
/** → [[항목, 값]] 처음 나온 것부터 항목마다 두 개까지 */
export function overview(docs) {
  const got = new Map(); for (const d of docs ?? []) { const lines = d.text.split('\n'); lines.forEach((raw, i) => {
    const cells = raw.includes('|') ? raw.split('|').map(s => s.trim()) : null, pairs = cells ? cells.flatMap((c, k) => k + 1 < cells.length ? [[c, cells[k + 1]]] : []) : (() => { const m = /^(.{1,22}?)\s*[:：]\s*(.+)$/.exec(raw); return m ? [[m[1], m[2]]] : raw.length < 16 && lines[i + 1] && !/[:：|]/.test(lines[i + 1]) ? [[raw, lines[i + 1]]] : []; })();
    for (const [k, v] of pairs) { const n = label(k), f = FIELDS.find(([, re]) => re.test(n)); if (!f || !v || v.length < 2 || FIELDS.some(([, re]) => re.test(label(v)))) continue; const l = got.get(f[0]) ?? []; const val = v.replace(/^[-•·\s]+/, '').slice(0, 160); if (l.length < 2 && !l.includes(val)) got.set(f[0], [...l, val]); }
  }); } return FIELDS.filter(([k]) => got.has(k)).map(([k]) => [k, got.get(k).join(' / ')]);
}
export const isOverview = t => /(개요|소개|요약)/.test(t) && /(행사|계획서|축제|서류|이번|알려|설명|말해)/.test(t) || /(이|이번|우리|오늘)?(행사|축제|행사장)(에대해|에대한|가|는|이|를|을|정보)?.{0,6}(설명|어떤행사|무슨행사|뭐하는|정보)/.test(t) || /(어떤|무슨|뭐하는)(행사|축제)/.test(t) || /계획서.{0,8}(요약|정리|설명|뭐|내용)/.test(t);
/** 지난 행사: "지난 행사 알려줘", "봄 축제 때 어땠어" */
export const isPast = t => /(지난|이전|예전|작년|끝난|기존|저번|과거).{0,4}(행사|축제|기록)/.test(t);
