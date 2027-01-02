import test from 'node:test';
import assert from 'node:assert/strict';
import { stale, MOST, DAYS } from '../lib/keepclip.js';
import { canText } from '../lib/saytext.js';
test('목소리는 사흘 둔다', () => assert.equal(DAYS, 3 * 864e5));
test('사흘이 지났거나 너무 많은 목소리만 지운다', () => { const now = 1e12; assert.deepEqual(stale([{ id: 'a', at: now - DAYS - 1 }, { id: 'b', at: now - 1000 }], now), ['a']); const l = Array.from({ length: MOST + 2 }, (_, i) => ({ id: `v${i}`, at: now - 1000 + i })); assert.deepEqual(stale(l, now).sort(), ['v0', 'v1']); });
test('마이크를 켜 버릴 수 있는 휴대폰과 옛 브라우저에서는 담긴 목소리를 글로 바꾸지 않는다', () => { assert.equal(canText('Mozilla/5.0 (Windows NT 10.0) Chrome/140.0.0.0 Safari/537.36', false), true); assert.equal(canText('Mozilla/5.0 (Windows NT 10.0) Chrome/130.0.0.0 Safari/537.36', false), false); assert.equal(canText('Mozilla/5.0 (Linux; Android 14) Chrome/140.0.0.0 Mobile Safari/537.36', false), false); assert.equal(canText('Mozilla/5.0 (Windows NT 10.0) Chrome/140.0.0.0', true), false); });
