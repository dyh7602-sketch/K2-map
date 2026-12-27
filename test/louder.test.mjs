import test from 'node:test'; import assert from 'node:assert/strict'; import { louder, riser, soft, talkLevel, wav } from '../lib/louder.js';
const R = 12000, say = (g, s = 2) => Float32Array.from({ length: R * s }, (_, i) => g * Math.sin(i / R * 2 * Math.PI * 220) * (i % R < R * .7 ? 1 : 0));
test('작은 목소리도 큰 목소리도 비슷하게 크게 들린다', () => { const a = talkLevel(louder(say(.04), R), R), b = talkLevel(louder(say(.3), R), R); assert.ok(a > .2 && b > .2 && Math.abs(a - b) < .06, `${a} ${b}`); });
test('넘치는 소리는 찢어지지 않는다', () => { for (const v of [-9, -1, .5, 1, 9]) assert.ok(Math.abs(soft(v)) < 1); assert.equal(soft(.5), .5); assert.ok(louder(say(.95), R).every(v => Math.abs(v) < 1)); });
test('소리가 없으면 그대로 둔다', () => { const x = new Float32Array(R); assert.equal(louder(x, R), x); });
test('실시간 조각: 두세 조각 안에 커지고 조용한 틈에 잡음을 끝없이 키우지 않는다', () => { const up = riser(), l = []; for (let i = 0; i < 10; i++) l.push(talkLevel(up(say(.05, .16)), R)); assert.ok(l[5] > .15, l.join()); const q = up(new Float32Array(1920).fill(.002)); assert.ok(Math.max(...q) < .05); });
test('WAV 머리글', () => { const b = wav(new Float32Array(10), R); assert.equal(b.byteLength, 64); assert.equal(new TextDecoder().decode(b.slice(0, 4)), 'RIFF'); });
