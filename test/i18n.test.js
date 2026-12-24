import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { table, LANGS, t, setLang, pickLang, kindName } from '../lib/i18n.js';
import { distanceText, walkText } from '../lib/geo.js';
import { nearby, CATEGORIES } from '../lib/places.js';
import { placeName } from '../lib/name.js';
import { alertText } from '../lib/alerts.js';
import { helpText } from '../lib/help.js';
import { directionName } from '../lib/heading.js';
afterEach(() => setLang('ko'));
test('모든 글이 네 가지 언어로 있고 빈칸 이름이 같다', () => {
  const holes = s => (s.match(/\{\w+\}/g) ?? []).sort().join();
  for (const [k, v] of Object.entries(table)) { assert.equal(v.length, Object.keys(LANGS).length, k); for (const s of v) { assert.ok(s.trim(), k); assert.equal(holes(s), holes(v[0]), k); assert.equal(s.split('|').length, v[0].split('|').length, k); } }
  for (const v of Object.values(table)) assert.ok(!v.slice(1).some(s => /[가-힣]/.test(s)), v[1]);
  for (const c of CATEGORIES) assert.ok(table[c.id], c.id);
});
test('저장한 언어, 휴대폰 언어, 그 밖에는 영어', () => { assert.equal(pickLang('ja', 'ko-KR'), 'ja'); assert.equal(pickLang(null, 'zh-TW'), 'zh'); assert.equal(pickLang('xx', 'ko-KR'), 'ko'); assert.equal(pickLang(null, 'fr-FR'), 'en'); });
test('영어로 바꾸면 거리, 방향, 알림이 모두 영어', () => {
  setLang('en'); assert.equal(distanceText(4), 'Right here'); assert.equal(walkText(670), '10 min walk'); assert.equal(directionName(44), 'northeast');
  const a = alertText({ meters: 1240, kind: '보행자', name: 'Samseong', year: 2025, count: 5, deaths: 1 }); assert.equal(a.title, '1.2km ahead: frequent pedestrian accidents'); assert.match(a.detail, /5 cases in 2025 data, 1 deaths/); assert.equal(a.speech, 'In 1.2 kilometers, a place with frequent pedestrian accidents.'); assert.equal(kindName('모르는유형'), '모르는유형');
});
test('장소 이름은 고른 언어로, 한글 이름은 아래에 남긴다', () => {
  const f = { properties: { class: 'railway', subclass: 'station', name: '서울역', 'name:en': 'Seoul Station', 'name:ja': 'ソウル駅' }, geometry: { type: 'Point', coordinates: [127, 37] } }, at = { lat: 37, lng: 127 };
  const get = l => { setLang(l); const p = nearby([f], at, 'subway')[0]; return [p.label, p.sub, p.name]; };
  assert.deepEqual(get('ko'), ['서울역', 'Seoul Station', '서울역']); assert.deepEqual(get('ja'), ['ソウル駅', '서울역', '서울역']); assert.deepEqual(get('zh'), ['Seoul Station', '서울역', '서울역']);
});
test('주소 글: 영어는 작은 곳부터, 한자는 큰 곳부터', () => {
  setLang('en'); assert.deepEqual(placeName({ address: { road: 'Sejong-daero', suburb: 'Myeong-dong', borough: 'Jung-gu' } }), { area: 'Myeong-dong, Jung-gu', near: 'Near Sejong-daero' });
  setLang('ja'); assert.equal(placeName({ address: { suburb: '明洞', borough: '中区' } }).area, '中区 明洞');
});
test('긴급 글에는 언제나 한글 주소가 들어간다', () => { setLang('en'); const s = helpText({ lat: 37.5, lng: 127, accuracy: 10 }, 'Myeong-dong', '중구 명동'); assert.match(s, /This is where I am: Myeong-dong/); assert.match(s, /중구 명동/); });
test('이/가를 받침에 맞춘다', () => { setLang('ko'); assert.match(t('offer', { far: '80 미터', name: 'ㄱ', kind: '카페·빵집' }), /빵집이 있어요/); assert.match(t('offer', { far: '', name: '', kind: '역사·명소' }), /명소가 있어요/); assert.match(t('arrived', { name: 'GS25' }), /GS25가/); assert.match(t('arrived', { name: '명동성당' }), /명동성당이/); });
