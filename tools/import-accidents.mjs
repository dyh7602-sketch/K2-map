// 공공데이터포털 "전국교통사고다발지역표준데이터" CSV를 앱이 읽는 data/accidents.json으로 바꾼다.
// 사용: node tools/import-accidents.mjs 내려받은파일.csv
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function parseCsv(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += c; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows; head[0] = head[0].replace(/^\ufeff/, '');
  return body.filter(r => r.length === head.length).map(r => Object.fromEntries(head.map((h, i) => [h.trim(), r[i].trim()])));
}
const KINDS = [[/보행.*어린이|스쿨존/, '보행 어린이', true], [/보행.*(노인|고령)/, '보행 노인', true], [/무단횡단/, '무단횡단', true], [/보행/, '보행자', true], [/자전거/, '자전거', true], [/이륜|오토바이/, '오토바이', false], [/음주/, '음주운전', false], [/화물/, '화물차', false]];
const kindOf = t => { const k = KINDS.find(([re]) => re.test(t)); return k ? { kind: k[1], walk: k[2] } : { kind: '교통', walk: false }; };

/** 같은 곳(약 100m)의 같은 유형은 가장 최근 자료 하나만 남긴다 */
export function toSpots(rows) {
  const best = new Map();
  for (const r of rows) {
    const lat = +r['위도'], lng = +r['경도'], type = r['사고유형구분'] ?? '';
    if (!(lat > 32 && lat < 39.5 && lng > 124 && lng < 132.5)) continue;
    const place = r['사고지역위치명'] || r['시도시군구명'] || '이 근처';
    const s = { lat, lng, name: place.match(/\((.+)\)$/)?.[1] ?? place, ...kindOf(type), count: +r['발생건수'] || 0, deaths: +r['사망자수'] || 0, year: +r['사고연도'] || 0 };
    const key = `${s.kind}|${place}|${lat.toFixed(2)}|${lng.toFixed(2)}`, old = best.get(key);
    if (!old || s.year > old.year) best.set(key, s);
  }
  return [...best.values()];
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const bytes = readFileSync(process.argv[2]);
  let text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { text = new TextDecoder('euc-kr').decode(bytes); }
  const rows = parseCsv(text), spots = toSpots(rows);
  if (!spots.length) throw new Error(`읽을 수 있는 지점이 없습니다. 열 이름: ${Object.keys(rows[0] ?? {}).join(', ')}`);
  writeFileSync(new URL('../data/accidents.json', import.meta.url), `[\n${spots.map(s => JSON.stringify(s)).join(',\n')}\n]\n`);
  console.log(`${rows.length}줄에서 ${spots.length}곳, 유형:`, Object.fromEntries([...new Set(spots.map(s => s.kind))].map(k => [k, spots.filter(s => s.kind === k).length])), '연도:', [...new Set(spots.map(s => s.year))].sort().join(' '));
}
