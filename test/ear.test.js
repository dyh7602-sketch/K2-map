import test from 'node:test';
import assert from 'node:assert/strict';
import { gate } from '../lib/ear.js';
const run = (g, list, t = 0) => list.map((v, i) => g.feed(v, t + i * 50)).filter(Boolean);
test('눌러야 소리가 들어오는 기기: 조용하다가 소리가 오면 누른 것', () => { const g = gate(); assert.deepEqual(run(g, Array(60).fill(0)), ['ready']); assert.deepEqual(run(g, [.02, .03, .05, .04], 3000), ['press']); assert.deepEqual(run(g, [0, 0, .03, .03], 3300), []); assert.deepEqual(run(g, [...Array(20).fill(0), .03, .03], 4000), ['press']); });
test('늘 소리가 들어오는 마이크는 쓰지 않는다', () => { const g = gate(); assert.deepEqual(run(g, Array.from({ length: 50 }, (_, i) => .002 + (i % 5) * .001)), ['open']); });
test('잠깐 튄 소리 하나는 누른 것이 아니다', () => { const g = gate(); run(g, Array(60).fill(0)); assert.deepEqual(run(g, [.05, 0, 0, 0, .05, 0], 3000), []); });
