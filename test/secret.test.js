// 계획서는 근무자가 볼 수 없다
import test from 'node:test'; import assert from 'node:assert/strict'; import { isSecret } from '../lib/secret.js'; import { mask } from '../lib/docs.js'; import { cover } from '../lib/ai.js';
test('계획서를 알아본다', () => { for (const n of ['2026 실행 계획서.pdf', '안전관리_계획서(최종).hwp', '행사 실행계획', '재해대처계획서.hwpx', '경호 계획 v2', '운영 시나리오.docx'.normalize('NFD')]) assert.ok(isSecret(n), n); assert.ok(isSecret('스캔001.pdf', '2026 이천 도자기축제\n안전 관리 계획서\n1. 개요')); });
test('다른 파일은 막지 않는다', () => { for (const n of ['주차장 약도.jpg', '근무자 안내문.pdf', '점심 식권.png']) assert.equal(isSecret(n, '점심은 11시 30분부터예요'), false, n); });
test('주민번호는 어떻게 적어도 가린다', () => { for (const n of ['900101-1234567', '9001011234567', '900101 – 2234567', '900101 5234567']) { assert.ok(!mask(`홍길동 ${n} 정문`).includes('234567'), n); assert.ok(!cover(`홍길동 ${n} 정문`).text.includes('234567'), n); } assert.equal(mask('입장객 12345명, 문의 1588-1234'), '입장객 12345명, 문의 1588-1234'); });
