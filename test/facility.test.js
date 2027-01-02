import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathLen, metersIn, conesFor, fencesFor, lenText, midOf } from '../lib/facility.js';
const at = (x, y) => ({ lat: 37 + y / 111195, lng: 127 + x / (111195 * Math.cos(37 * Math.PI / 180)) });
test('전체 거리: 꺾인 선을 모두 더하고, 한 바퀴면 처음으로 돌아온다', () => { const l = [at(0, 0), at(30, 0), at(30, 40)]; assert.ok(Math.abs(pathLen(l) - 70) < .05); assert.ok(Math.abs(pathLen(l, true) - 120) < .1); assert.equal(pathLen([at(0, 0)]), 0); });
test('라바콘: 양 끝에도 놓고, 간격이 적은 미터를 넘지 않는다', () => { assert.equal(conesFor(100, 5), 21); assert.equal(conesFor(101, 5), 22); assert.equal(conesFor(100.004, 5), 21); assert.equal(conesFor(100, 5, true), 20); assert.equal(conesFor(2, 5), 2); assert.equal(conesFor(100, null), null); });
test('펜스: 가로 크기로 나누고 모자라면 하나 더', () => { assert.equal(fencesFor(90, 1.8), 50); assert.equal(fencesFor(91, 1.8), 51); assert.equal(fencesFor(1, 2), 1); assert.equal(fencesFor(0, 2), null); });
test('미터 적기', () => { assert.equal(metersIn('1.8'), 1.8); assert.equal(metersIn(' 3 m'), 3); assert.equal(metersIn('2미터'), 2); assert.equal(metersIn('1,5'), 1.5); for (const x of ['', '0', '-2', '가', '99999']) assert.equal(metersIn(x), null); assert.equal(lenText(12.34), '12.3m'); });
test('글씨 자리는 선의 한가운데', () => { const m = midOf([at(0, 0), at(30, 0), at(30, 10)]), q = at(20, 0); assert.ok(Math.abs(m.lat - q.lat) < 1e-6 && Math.abs(m.lng - q.lng) < 1e-6); });
