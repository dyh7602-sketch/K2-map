import test from 'node:test';
import assert from 'node:assert/strict';
import { wallGrid, findPath, toRoute } from '../lib/indoor.js';
const draw = (w, h, walls) => { const l = new Uint8Array(w * h).fill(255); for (const [x, y, a, b] of walls) for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) l[j * w + i] = 0; return wallGrid(l, w, h); };
test('벽의 문으로 돌아서 간다', () => {
  const g = draw(160, 160, [[80, 0, 4, 120]]), p = findPath(g, [5, 5], [35, 5]); assert.ok(p.length > 2); assert.ok(p.some(([, y]) => y >= 30)); assert.equal(findPath(draw(160, 160, []), [5, 5], [35, 5]).length, 2);
});
test('막혔거나 너무 어두우면 길이 없다고 한다', () => { assert.equal(findPath(draw(160, 160, [[80, 0, 4, 160]]), [5, 5], [35, 5]), null); assert.equal(findPath(draw(160, 160, [[0, 0, 160, 90]]), [5, 30], [35, 30]), null); });
test('벽 위를 눌러도 옆 빈 칸에서 시작한다', () => { const g = draw(160, 160, [[80, 0, 8, 120]]); assert.ok(findPath(g, [20, 5], [35, 5])); });
test('도는 방향', () => { const r = toRoute([{ lat: 37, lng: 127 }, { lat: 37.001, lng: 127 }, { lat: 37.001, lng: 127.001 }, { lat: 37.002, lng: 127.001 }]); assert.deepEqual(r.turns.map(t => t.turn), ['right', 'left']); assert.ok(Math.abs(r.total - 311) < 5); });
