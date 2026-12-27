import test from 'node:test'; import assert from 'node:assert/strict'; import { hush, speech } from '../lib/voice.js';
/* 0.1초마다 소리 크기를 넣고, 몇 밀리초에 꺼지는지 */
const run = (f, o = { quiet: 2500, wait: 2500 }) => { const h = hush(o); for (let t = 0; t < 40000; t += 100) { const v = h(f(t), t); if (v) return [v, t]; } return ['안 꺼짐', 40000]; };
const talk = t => t % 800 > 650 ? .004 : .12 + .06 * Math.sin(t / 170), /* 낱말 사이 짧은 쉼 */ crowd = t => .02 + .012 * Math.abs(Math.sin(t / 430)) * Math.abs(Math.sin(t / 1100)) - .008 * Math.abs(Math.cos(t / 900));
test('말한 뒤 조용하면 2.5초 만에 꺼진다', () => { const [v, t] = run(t => t < 4000 ? talk(t) : .002); assert.equal(v, 'done'); assert.ok(t > 6300 && t < 6900, t); });
test('아무 말도 안 하면 2.5초 만에 꺼진다', () => { const [v, t] = run(() => .002); assert.equal(v, 'none'); assert.ok(t >= 2500 && t < 2800, t); });
test('말한 뒤 둘레 사람들 소리가 나도 2.5초 남짓이면 꺼진다', () => { const [v, t] = run(t => t < 4000 ? talk(t) : crowd(t)); assert.equal(v, 'done'); assert.ok(t > 6300 && t < 7500, t); });
test('말하는 동안에는 작아졌다 커져도 안 꺼진다', () => { const isTalk = speech(); let last = 0; for (let t = 0; t < 15000; t += 100) if (isTalk(t % 3000 < 2200 ? (t % 6000 < 3000 ? .15 : .05) : .003, t)) { assert.ok(t - last < 2500); last = t; } assert.ok(last > 14000); });
