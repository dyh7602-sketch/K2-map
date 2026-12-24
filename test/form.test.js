import test from 'node:test';
import assert from 'node:assert/strict';
import { fieldOf, unzip } from '../lib/form.js';
import { zip } from '../lib/journal.js';
test('회사마다 다른 제목을 알아본다', () => { for (const [a, b] of [['지 시 사 항', 'orders'], ['■ 특이사항', 'special'], ['1. 업무내용', 'work'], ['근무일자:', 'date'], ['주간 근무자', 'day'], ['야 간', 'night'], ['총 인원', 'total'], ['행사명', 'title'], ['결재', null], ['업무 일지', null], ['오늘의 지시사항을 적으세요', null]]) assert.equal(fieldOf(a), b, a); });
test('zip을 다시 푼다', async () => { const f = await unzip(zip([['a.txt', '가나'], ['b/c.txt', 'x']])); assert.deepEqual(f.map(x => [x[0], new TextDecoder().decode(x[1])]), [['a.txt', '가나'], ['b/c.txt', 'x']]); });
