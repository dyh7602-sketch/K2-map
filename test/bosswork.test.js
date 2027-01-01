import test from 'node:test'; import assert from 'node:assert/strict'; import { bossWork } from '../lib/report.js'; import { isShot } from '../lib/journal.js';
test('상황실의 말: 시키고 알리는 말만 일지에', () => { for (const t of ['정문 바닥을 점검해 주세요', '비상구 앞을 막지 마세요', '3시에 중앙 무대로 집합하세요']) assert.ok(bossWork(t), t); for (const t of ['네 알겠습니다', '수고하셨습니다', '감사합니다.', '지금 어디예요?', '', '목소리로 말했어요']) assert.ok(!bossWork(t), t); });
test('사진과 영상 파일만 사진첩으로', () => { assert.ok(isShot({ name: 'a.JPG' }) && isShot({ name: 'b.mp4' })); assert.ok(!isShot({ name: 'c.pdf' }) && !isShot({})); });
