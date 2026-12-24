import test from 'node:test';
import assert from 'node:assert/strict';
import { tablesOf, crewRows, telOf } from '../lib/crewfile.js';
import { zip } from '../lib/journal.js';
const te = s => new TextEncoder().encode(s), P = (post, name, phone) => ({ post, name, phone });
const sheet = rows => `<worksheet><sheetData>${rows.map((r, y) => `<row r="${y + 1}">${r.map((v, x) => v === null ? '' : typeof v === 'number' ? `<c r="${'ABCDEFG'[x]}${y + 1}"><v>${v}</v></c>` : `<c r="${'ABCDEFG'[x]}${y + 1}" t="inlineStr"><is><t>${v}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
test('엑셀: 제목 줄 위의 글, 합친 포지션 칸, 앞의 0이 지워진 번호', async () => {
  const f = zip([['xl/workbook.xml', '<workbook/>'], ['xl/worksheets/sheet1.xml', sheet([['가을 축제 근무표'], ['순번', '포지션', '성명', '연락처', '비고'], [1, '정문', '김하늘', 1000000001, ''], [2, null, '이바다', '010-0000-0002', '오전'], [3, '안내소', '박구름', ''], ['합계', null, '3']])]]);
  assert.deepEqual(crewRows(await tablesOf(f)), [P('정문', '김하늘', '010-0000-0001'), P('정문', '이바다', '010-0000-0002'), P('안내소', '박구름', '')]);
});
test('엑셀: 함께 쓰는 글자 모음, 나란히 놓인 표 두 개', async () => {
  const f = zip([['xl/workbook.xml', '<workbook/>'], ['xl/sharedStrings.xml', '<sst><si><t>이름</t></si><si><r><t>전화</t></r><r><t>번호</t></r></si><si><t>A&amp;B홀</t></si><si><t>위치</t></si></sst>'], ['xl/worksheets/sheet1.xml', '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>3</v></c><c r="B1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c><c r="E1" t="s"><v>3</v></c><c r="F1" t="s"><v>0</v></c><c r="G1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" t="str"><v>최나무</v></c><c r="C2"><v>1.000000003E9</v></c><c r="D2" s="1"/><c r="E2" t="str"><v>창고</v></c><c r="F2" t="str"><v>정별</v></c><c r="G2" t="str"><v>01000000004</v></c></row></sheetData></worksheet>']]);
  assert.deepEqual(crewRows(await tablesOf(f)), [P('A&B홀', '최나무', '010-0000-0003'), P('창고', '정별', '010-0000-0004')]);
});
test('워드와 한글(hwpx) 표', async () => {
  const doc = p => `<${p}:tbl>${[['근무 위치', '근무자', '휴대폰'], ['주차장 A', '한솔', '010 0000 0005']].map(r => `<${p}:tr>${r.map(c => `<${p}:tc><${p}:p><${p}:r><${p}:t>${c}</${p}:t></${p}:r></${p}:p></${p}:tc>`).join('')}</${p}:tr>`).join('')}</${p}:tbl>`;
  assert.deepEqual(crewRows(await tablesOf(zip([['word/document.xml', `<w:document><w:body><w:p><w:r><w:t>명단</w:t></w:r></w:p>${doc('w')}</w:body></w:document>`]]))), [P('주차장 A', '한솔', '010-0000-0005')]);
  assert.deepEqual(crewRows(await tablesOf(zip([['Contents/section0.xml', `<hs:sec>${doc('hp')}</hs:sec>`]]))), [P('주차장 A', '한솔', '010-0000-0005')]);
});
test('CSV와 글: 따옴표, 제목 없는 줄, 순서가 달라도', async () => {
  assert.deepEqual(crewRows(await tablesOf(te('\ufeff포지션,이름,전화번호\r\n"정문, 앞",김하늘,010-0000-0001\r\n'))), [P('정문, 앞', '김하늘', '010-0000-0001')]);
  assert.deepEqual(crewRows(await tablesOf(te('정문 김하늘 010-0000-0001\n이바다 안내소 010 0000 0002\n메모 한 줄'))), [P('정문', '김하늘', '010-0000-0001'), P('안내소', '이바다', '010-0000-0002')]);
  assert.deepEqual(crewRows(await tablesOf(te('다온 정문 01000000003')), ['정문']), [P('정문', '다온', '010-0000-0003')]);
});
test('옛 한글 글자(EUC-KR) CSV', async () => { const b = [0xc0, 0xcc, 0xb8, 0xa7, 0x2c, 0xc0, 0xfc, 0xc8, 0xad, 0x0a, 0xb0, 0xad, 0xba, 0xb0, 0x2c]; assert.deepEqual(crewRows(await tablesOf(new Uint8Array([...b, ...te('01000000006')]))), [P('', '강별', '010-0000-0006')]); });
test('같은 사람은 한 번, 못 읽는 파일은 알려 준다', async () => {
  assert.equal(crewRows([[['이름', '전화'], ['가람', '01000000007'], ['가람', '010-0000-0007']]]).length, 1); assert.equal(telOf('+82 10-0000-0008'), '010-0000-0008'); assert.equal(telOf('02-000-0000'), '');
  await assert.rejects(tablesOf(te('%PDF-1.7 x')), /kind/); await assert.rejects(tablesOf(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0])), /kind/);
});
