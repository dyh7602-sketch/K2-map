// 길 위에 올려놓기
import test from 'node:test'; import assert from 'node:assert/strict'; import { lines, onRoad, rideMemo } from '../lib/road.js';
const O = { lat: 37.28, lng: 127.44 }, C = Math.cos(37.28 * Math.PI / 180) * 111195, P = (x, y) => ({ lat: O.lat + y / 111195, lng: O.lng + x / C }), L = (a, b, p = {}) => ({ properties: { class: 'primary', ...p }, geometry: { type: 'LineString', coordinates: [P(...a), P(...b)].map(q => [q.lng, q.lat]) } }), xy = q => [(q.lng - O.lng) * C, (q.lat - O.lat) * 111195];
const net = lines([L([0, -300], [0, 300], { name: '큰길' }), L([-300, 0], [300, 0], { name: '가로길' }), L([14, -300], [14, 300], { name: '옆길', class: 'service' }), L([3, -300], [3, 300], { class: 'rail' })], O);
test('가는 방향과 맞는 가까운 길에 올린다', () => { const r = onRoad(net, P(6, 100), 2); const [x, y] = xy(r); assert.ok(Math.abs(x) < .2 && Math.abs(y - 100) < .5); assert.match(r.id, /큰길/); });
test('교차로에서 가로지르는 길로 튀지 않는다', () => assert.match(onRoad(net, P(6, 1), 0).id, /큰길/));
test('유턴해도 같은 길', () => assert.match(onRoad(net, P(5, 50), 181).id, /큰길/));
test('나란한 길 사이를 오가지 않는다', () => { assert.match(onRoad(net, P(8.5, 50), 0).id, /옆길/); assert.match(onRoad(net, P(8.5, 50), 0, { last: 'primary/큰길' }).id, /큰길/); });
test('길에서 멀거나 방향을 모르면 그대로 둔다', () => { assert.equal(onRoad(net, P(80, 100), 0), null); assert.equal(onRoad(net, P(5, 100), NaN), null); assert.equal(onRoad(net, P(6, 100), 45), null); });
test('느린 차: 방향을 몰라도, 엉뚱해도 달리던 길에 그대로 둔다', () => { for (const deg of [NaN, 70, 200]) { const r = onRoad(net, P(9, 100), deg, { last: 'primary/큰길', slow: true }); assert.match(r.id, /큰길/); assert.ok(Math.abs(xy(r)[0]) < .2); } });
test('느린 차도 길이 없는 곳에서는 억지로 붙이지 않는다', () => assert.equal(onRoad(net, P(80, 100), NaN, { slow: true }), null));
test('차로 달리다 시속 10km 아래로 느려져도 차다. 내리면 풀린다', () => { const r = rideMemo(); assert.equal(r('a', 1.4, 0), false); assert.equal(r('a', 12, 1000), true); assert.equal(r('a', 2, 60000), true); assert.equal(r('a', 0, 120000), true); assert.equal(r('a', 1.3, 130000, true), false); assert.equal(r('a', 1.3, 131000), false); r('b', 9, 0); assert.equal(r('b', 1, 200000), false); });
