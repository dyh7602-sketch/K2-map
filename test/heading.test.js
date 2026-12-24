import test from 'node:test';
import assert from 'node:assert/strict';
import { headingFrom, directionName, smooth } from '../lib/heading.js';
import { nearby } from '../lib/places.js';
import { englishArea } from '../lib/name.js';
test('안드로이드와 아이폰 방향 신호', () => {
  assert.equal(headingFrom({ absolute: true, alpha: 270 }), 90); assert.equal(headingFrom({ absolute: true, alpha: 0 }), 0);
  assert.equal(headingFrom({ webkitCompassHeading: 200, alpha: 10 }), 200); assert.equal(headingFrom({ absolute: true, alpha: 270 }, 90), 180);
});
test('북쪽을 모르는 신호는 쓰지 않는다', () => { assert.equal(headingFrom({ absolute: false, alpha: 30 }), null); assert.equal(headingFrom({ absolute: true, alpha: null }), null); });
test('여덟 방향 이름', () => { assert.deepEqual([0, 44, 90, 200, 350, 359].map(h => directionName(h).ko), ['북쪽', '북동쪽', '동쪽', '남쪽', '북쪽', '북쪽']); });
test('북쪽을 지날 때 먼 길로 돌지 않는다', () => { assert.equal(smooth(350, 10, .5), 0); assert.equal(smooth(10, 350, .5), 0); assert.equal(smooth(null, 77), 77); });
test('장소에 영문 이름도 담고, 같으면 비운다', () => {
  const f = p => ({ properties: { class: 'cafe', ...p }, geometry: { type: 'Point', coordinates: [127, 37] } }), at = { lat: 37, lng: 127 };
  assert.equal(nearby([f({ name: '별다방', 'name:en': 'Star Cafe' })], at, 'cafe')[0].en, 'Star Cafe');
  assert.equal(nearby([f({ name: 'GS25', 'name:en': 'GS25' })], at, 'cafe')[0].en, ''); assert.equal(nearby([f({ name: '별다방' })], at, 'cafe')[0].en, '');
});
test('영문 주소는 작은 곳부터', () => {
  assert.equal(englishArea({ address: { suburb: 'Samseong 1-dong', borough: 'Gangnam-gu', city: 'Seoul' } }), 'Samseong 1-dong, Gangnam-gu'); assert.equal(englishArea(null), '');
});
