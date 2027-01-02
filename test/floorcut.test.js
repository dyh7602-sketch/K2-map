import test from 'node:test'; import assert from 'node:assert/strict'; import { floorList, holdIn, metres, shapeOf, within, easeTo, bandAt } from '../lib/floorcut.js';
const R = [[127, 37], [127.0005, 37], [127.0005, 37.0003], [127, 37.0003], [127, 37]];
test('층 목록: 지하와 사람이 있는 높은 층까지, 0층은 없다', () => { assert.deepEqual(floorList(3), [1, 2, 3]); assert.deepEqual(floorList(2, [-2, 4, 0, null]), [-2, -1, 1, 2, 3, 4]); });
test('건물 모양: 가운데가 0, 방향이 거꾸로여도 같다', () => { const s = shapeOf(R), q = shapeOf([...R].reverse()); assert.ok(Math.abs(s.span - 44.4) < 1); assert.ok(within(s.ring, 0, 0)); assert.equal(s.faces.filter(f => f(1, 0)).length, 1); assert.equal(q.faces.filter(f => f(1, 0)).length, 1); });
test('벽 밖 사람은 건물 안으로 들인다', () => { const s = shapeOf(R), p = metres(s, { lat: 37.00015, lng: 127.00054 }); assert.ok(!within(s.ring, p.x, p.y)); const q = holdIn(s.ring, p); assert.ok(within(s.ring, q.x, q.y)); assert.deepEqual(holdIn(s.ring, { x: 1, y: 1 }), { x: 1, y: 1 }); });
test('움직임은 끝에서 멈춘다', () => { let v = 0; for (let i = 0; i < 400; i++) v = easeTo(v, 1, 16, 200); assert.equal(v, 1); });
test('벌릴 층 묶음은 끝에서도 층 수를 지킨다', () => { const l = floorList(50); assert.deepEqual(bandAt(l, 50, 5), [46, 50]); assert.deepEqual(bandAt(l, 1, 5), [1, 5]); assert.deepEqual(bandAt(l, 20, 5), [18, 22]); assert.deepEqual(bandAt([-1, 1, 2], 1, 5), [-1, 2]); });
