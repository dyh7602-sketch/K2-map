import test from 'node:test';
import assert from 'node:assert/strict';
import { distance, distanceText, walkText } from '../lib/geo.js';
import { CATEGORIES, nearby, routeUrl, venueNear } from '../lib/places.js';
import { placeName, shouldLookup } from '../lib/name.js';
const COEX = { lat: 37.5116, lng: 127.0594 };
const f = (cls, sub, name, lat, lng) => ({ properties: { class: cls, subclass: sub, name }, geometry: { type: 'Point', coordinates: [lng, lat] } });

test('거리: 서울시청에서 강남역은 약 8.6km', () => {
  const d = distance({ lat: 37.5663, lng: 126.9779 }, { lat: 37.4979, lng: 127.0276 });
  assert.ok(Math.abs(d - 8780) < 250, String(d));
});
test('거리와 걷는 시간을 쉬운 말로', () => {
  assert.equal(distanceText(43), '40m'); assert.equal(distanceText(4), '바로 앞');
  assert.equal(distanceText(1240), '1.2km'); assert.equal(walkText(30), '걸어서 1분'); assert.equal(walkText(670), '걸어서 10분');
});
test('가까운 순서, 종류별, 겹친 장소는 한 번만', () => {
  const far = f('cafe', 'cafe', '먼 카페', 37.5150, 127.0594), near = f('cafe', 'cafe', '가까운 카페', 37.5118, 127.0594);
  const r = nearby([far, near, near, f('pharmacy', 'pharmacy', '약국', 37.5117, 127.0594)], COEX, 'cafe', 10);
  assert.deepEqual(r.map(p => p.name), ['가까운 카페', '먼 카페']); assert.ok(r[0].meters < 30);
});
test('편의점은 다른 가게와 구분한다', () => {
  const r = nearby([f('shop', 'convenience', 'GS25', 37.512, 127.059), f('shop', 'clothes', '옷가게', 37.512, 127.059), f('grocery', 'convenience', 'CU', 37.5121, 127.059)], COEX, 'convenience', 10);
  assert.deepEqual(r.map(p => p.name), ['GS25', 'CU']);
});
test('이름 없는 화장실은 종류 이름으로 보이고, 이름 없는 음식점은 뺀다', () => {
  const T = f('toilets', 'toilets', undefined, 37.512, 127.059), R = f('restaurant', 'restaurant', undefined, 37.512, 127.059);
  assert.equal(nearby([T], COEX, 'toilets', 5)[0].name, '화장실'); assert.equal(nearby([R], COEX, 'food', 5).length, 0);
});
test('결과가 없으면 빈 목록', () => { for (const c of CATEGORIES) assert.deepEqual(nearby([], COEX, c.id, 5), []); });
test('쉼표와 특수문자가 든 이름도 길찾기 주소가 깨지지 않는다', () => {
  const u = new URL(routeUrl({ name: 'A, B/<b>&?', lat: 37.5, lng: 127 }));
  assert.equal(u.host, 'map.kakao.com'); assert.equal(u.pathname.split('/').length, 4); assert.equal(u.search, '');
  assert.equal(u.pathname.split(',').length, 3);
});
test('코엑스 안에서는 코엑스 안내, 멀면 없음', () => {
  assert.equal(venueNear(COEX).name, '코엑스'); assert.equal(venueNear({ lat: 37.668, lng: 126.7455 }).name, '킨텍스'); assert.equal(venueNear({ lat: 35.1, lng: 129 }), null);
});
test('동네 이름', () => {
  assert.deepEqual(placeName({ name: 'Plantude', category: 'amenity', address: { road: '테헤란로87길', quarter: '삼성동', suburb: '삼성1동', borough: '강남구', city: '서울특별시' } }), { area: '강남구 삼성1동', near: '테헤란로87길 근처' });
  assert.deepEqual(placeName({ address: { village: '고성리', town: '성산읍', city: '서귀포시', province: '제주특별자치도' } }), { area: '서귀포시 성산읍', near: '고성리 근처' });
  assert.equal(placeName({ error: 'Unable to geocode' }), null); assert.equal(placeName(null), null);
});
test('이름은 100m 넘게 움직이고 10초가 지났을 때만 다시 묻는다', () => {
  const last = { ...COEX, at: 0 }, moved = { lat: 37.5130, lng: 127.0594 };
  assert.equal(shouldLookup(null, COEX, 0), true); assert.equal(shouldLookup(last, COEX, 60000), false);
  assert.equal(shouldLookup(last, moved, 5000), false); assert.equal(shouldLookup(last, moved, 11000), true);
});
