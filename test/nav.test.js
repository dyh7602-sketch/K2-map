import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseRoute, createGuide, roundMeters, createScout, command, naverUrl } from '../lib/nav.js';
const real = parseRoute(JSON.parse(readFileSync(new URL('./route-sample.json', import.meta.url))));
const at = (e, n) => ({ lat: 37.5 + n / 111195, lng: 127 + e / (111195 * Math.cos(37.5 * Math.PI / 180)) });
const step = (type, modifier, d, p, name = '') => ({ distance: d, name, maneuver: { type, modifier, location: [p.lng, p.lat] } });
const P = [at(0, 0), at(0, 300), at(-200, 300)];
const L = parseRoute({ code: 'Ok', routes: [{ geometry: { coordinates: P.map(p => [p.lng, p.lat]) }, legs: [{ steps: [step('depart', 'left', 300, P[0]), step('turn', 'left', 200, P[1], '도예길'), step('arrive', undefined, 0, P[2])] }] }] });
const walk = (g, pts) => pts.flatMap(p => g.move({ ...p, accuracy: 8 }).cues);
const north = (a, b, s = 5) => Array.from({ length: Math.floor((b - a) / s) + 1 }, (_, i) => at(0, a + i * s)), west = (a, b, s = 5) => Array.from({ length: Math.floor((b - a) / s) + 1 }, (_, i) => at(-(a + i * s), 300));
test('300m 앞 왼쪽을 미리, 60m 앞에서, 바로 앞에서 말하고 도착을 알린다', () => {
  const c = walk(createGuide(L), [...north(0, 300), ...west(5, 200)]);
  assert.deepEqual(c.map(x => x.type), ['ahead', 'soon', 'now', 'ahead', 'arrive']); assert.equal(c[0].turn, 'left'); assert.equal(roundMeters(c[0].meters), 300); assert.ok(c[1].meters <= 60 && c[1].meters > 50); assert.equal(c[2].road, '도예길'); assert.equal(c[3].turn, null);
});
test('실제 서울 길: 모든 꺾는 곳을 한 번씩 안내하고 도착한다', () => {
  const g = createGuide(real), seen = []; for (let i = 1; i < real.points.length; i++) { const a = real.points[i - 1], b = real.points[i], n = Math.max(1, Math.ceil((b.m - a.m) / 4)); for (let k = 0; k < n; k++) seen.push(...g.move({ lat: a.lat + (b.lat - a.lat) * k / n, lng: a.lng + (b.lng - a.lng) * k / n, accuracy: 6 }).cues); } seen.push(...g.move({ ...real.points.at(-1), accuracy: 6 }).cues);
  assert.equal(seen.filter(c => c.type === 'now').length, real.turns.length); assert.equal(seen.at(-1).type, 'arrive'); assert.equal(seen.filter(c => c.type === 'arrive').length, 1);
});
test('길을 벗어나면 세 번 확인한 뒤 알리고, 한 번 튄 위치는 넘어간다', () => {
  const g = createGuide(L); walk(g, north(0, 100)); assert.equal(g.move({ ...at(90, 110), accuracy: 8 }).off, false); assert.equal(g.move({ ...at(0, 115), accuracy: 8 }).off, false);
  for (const n of [120, 125]) assert.equal(g.move({ ...at(95, n), accuracy: 8 }).off, false); assert.equal(g.move({ ...at(99, 130), accuracy: 8 }).off, true);
});
test('길을 못 받으면 null', () => { assert.equal(parseRoute({ code: 'NoRoute' }), null); assert.equal(parseRoute(null), null); });
const poi = (cls, name, p) => ({ properties: { class: cls, name }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } });
test('좋아하는 것만, 가는 길 앞쪽만, 3분에 한 번만 권한다', () => {
  const g = createGuide(L); walk(g, north(0, 50)); const f = [poi('museum', '도자 미술관', at(20, 130)), poi('cafe', '카페', at(5, 100)), poi('museum', '지나온 곳', at(0, 10)), poi('museum', '먼 곳', at(150, 120)), poi('museum', '둘째', at(-20, 140))], s = createScout(['art']);
  const a = s.find(f, g, 0); assert.equal(a.name, '도자 미술관'); assert.ok(Math.abs(a.meters - 80) < 5); assert.equal(s.find(f, g, 60000), null); assert.equal(s.find(f, g, 200000).name, '둘째'); assert.equal(s.find(f, g, 400000), null);
});
test('자꾸 지나가면 덜 권한다', () => { const s = createScout(['art']); for (let i = 0; i < 4; i++) s.skip('art'); const g = createGuide(L); g.move({ ...at(0, 0), accuracy: 5 }); assert.equal(s.find([poi('museum', 'ㄱ', at(0, 60))], g, 0), null); s.visit('art'); assert.ok(s.find([poi('museum', 'ㄱ', at(0, 60))], g, 0)); });
test('말로 시키기', () => { for (const [t, c] of [['얼마나 남았어?', 'left'], ['다시 말해 줘', 'repeat'], ['한번 구경하고 갈래', 'visit'], ['아니 그냥 지나갈래', 'skip'], ['안내 그만해', 'stop'], ['how far is it', 'left'], ['오늘 날씨', null]]) assert.equal(command(t), c, t); });
test('네이버 지도 주소', () => { const d = { name: '코엑스 & 몰', lat: 37.5, lng: 127 }; assert.match(naverUrl(d, 'drive', 'Android 15'), /^intent:\/\/navigation\?dlat=37\.5&dlng=127&dname=%EC%BD%94.*package=com\.nhn\.android\.nmap;end$/); assert.match(naverUrl(d, 'walk', 'iPhone'), /^nmap:\/\/route\/walk\?/); assert.ok(!naverUrl(d, 'drive', 'iPhone').includes(' & ')); assert.match(naverUrl(d, 'drive', 'Windows'), /^https:\/\/map\.naver\.com/); });
test('잔꺾임은 빼고, 진짜 꺾는 곳은 남긴다', () => {
  const Q = [at(0, 0), at(0, 100), at(8, 100), at(8, 300), at(200, 300)];
  const r = parseRoute({ code: 'Ok', routes: [{ geometry: { coordinates: Q.map(p => [p.lng, p.lat]) }, legs: [{ steps: [step('depart', undefined, 100, Q[0]), step('turn', 'right', 8, Q[1]), step('turn', 'left', 200, Q[2]), step('turn', 'right', 192, Q[3]), step('arrive', undefined, 0, Q[4])] }] }] }); assert.deepEqual(r.turns.map(x => x.turn), ['right']); assert.ok(Math.abs(r.turns[0].m - 308) < 2);
});
