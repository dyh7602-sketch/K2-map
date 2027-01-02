import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharpOf, easer } from '../lib/light.js';
test('지도 선명도: 아주 촘촘한 휴대폰은 2배까지만, 컴퓨터는 그대로', () => { assert.equal(sharpOf(3), 2); assert.equal(sharpOf(1), 1); assert.equal(sharpOf(1.25), 1.25); });
test('지도를 그리는 일이 자꾸 늦으면 한 단계씩 가볍게, 잘 되면 그대로', () => { const e = easer(2), run = (gap, n = 24) => { let r = null; for (let i = 0; i < n; i++) r = e.see(gap) ?? r; return r; }; assert.equal(run(17), null); assert.equal(run(60), 1.5); assert.equal(run(60), 1.25); assert.equal(run(90), null); assert.equal(e.now, 1.25); });
test('컴퓨터(1배)는 늦어도 흐리게 하지 않는다', () => { const e = easer(1); let r = null; for (let i = 0; i < 60; i++) r = e.see(80) ?? r; assert.equal(r, null); });
