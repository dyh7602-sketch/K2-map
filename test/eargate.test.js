import test from 'node:test'; import assert from 'node:assert/strict';
import { earGate } from '../lib/eargate.js';
const run = (g, l) => l.map(n => { g.hear(n); return g.open; });
test('이어폰 문지기: 이어지는 목소리는 열고, 조각이 한꺼번에 몰려와도 같다', () => { /* 시계를 전혀 쓰지 않으므로 몰아서 넣어도 결과가 같다 */
  const got = run(earGate(), [.002, .2, .22, .2, .21, .2]); assert.equal(got[0], false); assert.equal(got.at(-1), true); assert.ok(got.indexOf(true) <= 4); });
test('짧은 삑·툭은 열지 않는다', () => { assert.ok(!run(earGate(), [.002, .3, .002, .002, .002, .002, .3, .002, .002, .002, .002]).includes(true)); });
test('말이 1.2초 넘게 멈추면 닫고, 다시 말하면 연다', () => { const g = earGate(); run(g, [.2, .2, .2, .2]); assert.equal(g.open, true); run(g, Array(13).fill(.002)); assert.equal(g.open, false); run(g, [.2, .2, .2, .2]); assert.equal(g.open, true); });
test('휴대폰 삑 시간에는 열지 않는다', () => { assert.ok(!run(earGate({ mute: () => true }), Array(20).fill(.2)).includes(true)); });
