import test from 'node:test'; import assert from 'node:assert/strict'; import { CREW, BOSS } from '../lib/quick.js'; import { classify } from '../lib/staff.js';
test('기본 답변이 긴급으로 잘못 나가지 않는다', () => { assert.equal(CREW.length, 7); assert.equal(BOSS.length, 4); for (const t of [...CREW, ...BOSS]) assert.ok(!classify(t).urgent, t); });
