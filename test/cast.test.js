import test from 'node:test';
import assert from 'node:assert/strict';
import { liveCasts } from '../lib/cast.js';
test('켜져 있는 실시간 영상만 고른다', () => { assert.deepEqual(liveCasts({ s: { a: { on: { at: 5 }, ans: { r: 'x' } }, b: { ask: { r: 'y' } } }, z: null }), [{ site: 's', id: 'a', at: 5, ans: { r: 'x' } }]); assert.deepEqual(liveCasts(undefined), []); });
