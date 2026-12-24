import test from 'node:test';
import assert from 'node:assert/strict';
import { nearby, CATEGORIES } from '../lib/places.js';
import { helpText, mapUrl } from '../lib/help.js';
const at = { lat: 37.5116, lng: 127.0594 }, f = (c, s, name, d = 0) => ({ properties: { class: c, subclass: s, name }, geometry: { type: 'Point', coordinates: [127.0594, 37.512 + d] } });
test('경찰서와 소방서는 함께, 역 출구는 역으로 세지 않는다', () => {
  const all = [f('police', 'police', '삼성1파출소'), f('fire_station', 'fire_station', '강남소방서', .001), f('railway', 'subway', '삼성'), f('entrance', 'subway_entrance', '삼성역 5번 출구'), f('bus', 'bus_stop', '삼성역7번출구'), f('parking', 'bicycle_parking', '자전거 보관소'), f('parking', 'parking', '공영주차장')];
  assert.deepEqual(nearby(all, at, 'guard').map(p => p.name), ['삼성1파출소', '강남소방서']);
  assert.deepEqual(nearby(all, at, 'subway').map(p => p.name), ['삼성역']); assert.deepEqual(nearby(all, at, 'parking').map(p => p.name), ['공영주차장']);
});
test('이미 역으로 끝나는 이름은 그대로', () => { assert.equal(nearby([f('railway', 'station', '서울역')], at, 'subway')[0].name, '서울역'); });
test('종류마다 이름과 영문이 있다', () => { for (const c of CATEGORIES) assert.ok(c.label && c.en && c.color); });
test('내 위치 글에는 동네 이름과 지도 주소가 들어간다', () => {
  const t = helpText({ ...at, accuracy: 12 }, '강남구 삼성1동, 테헤란로87길 근처'); assert.match(t, /강남구 삼성1동/); assert.ok(t.includes(mapUrl(at))); assert.match(t, /37\.51160, 127\.05940/);
  assert.equal(new URL(mapUrl(at)).host, 'map.kakao.com');
});
test('동네 이름을 모르거나 위치가 부정확해도 사실대로 적는다', () => { const t = helpText({ ...at, accuracy: 1500 }, ''); assert.ok(!t.includes('undefined')); assert.match(t, /약 1\.5km 오차/); });
