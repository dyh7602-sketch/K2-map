import test from 'node:test';
import assert from 'node:assert/strict';
import { startAt, lateNow, cameFor, isNear, speedOf, minutes, timeText, startOf } from '../lib/duty.js';
import { answer } from '../lib/ask.js';
const T = (h, m, d = 24) => new Date(2026, 11, d, h, m).getTime(), P = { lat: 37.29, lng: 127.38 }, off = m => ({ lat: P.lat + m / 111195, lng: P.lng });
test('시작 시간: 포지션 시간이 먼저, 없으면 전체 시간', () => { assert.equal(startOf({ start: '09:00' }, { start: '08:30' }), '08:30'); assert.equal(startOf({ start: '09:00' }, {}), '09:00'); assert.equal(timeText('08:30'), '오전 8시 30분'); assert.equal(timeText('12:00'), '오후 12시'); });
test('5분 전부터 알리고, 왔으면 알리지 않는다', () => { assert.equal(lateNow('09:00', T(8, 54), null), false); assert.equal(lateNow('09:00', T(8, 55), null), true); assert.equal(lateNow('09:00', T(8, 56), T(8, 50)), false); assert.equal(lateNow('09:00', T(9, 31), null), false); assert.equal(lateNow('', T(9, 0), null), false); });
test('자정 가까운 야간 근무', () => { assert.equal(startAt('00:10', T(23, 58)), T(0, 10, 25)); assert.equal(lateNow('00:03', T(23, 59), null), true); assert.equal(cameFor('00:10', T(0, 20, 25), T(23, 50)), true); assert.equal(cameFor('09:00', T(8, 56), T(18, 0, 23)), false); });
test('30미터 안이어야 도착', () => { assert.equal(isNear(off(29), P), true); assert.equal(isNear(off(31), P), false); assert.equal(isNear(off(5), P, 200), false); assert.equal(isNear(null, P), false); });
test('실제 속도로 도착 시간', () => { const now = 1e6, run = [0, 10, 20, 30].map(s => ({ ...off(s * 3), at: now - 30000 + s * 1000 })); assert.ok(Math.abs(speedOf(run, now) - 3) < .1); assert.equal(minutes(540, 3), 3); assert.equal(minutes(540), 8); assert.equal(speedOf([{ ...P, at: now - 30000 }, { ...P, at: now }], now), null); });
test('물어보기: 행사장 정보와 사용법', () => {
  const site = { id: 's', name: '가을 축제', start: '09:00' }, posts = [{ id: 'a', name: '정문', ...P }, { id: 'b', name: '매표소', ...off(134) }], c = { role: 'worker', site, posts, places: [], post: posts[0], pos: P, faq: '주차 요금: 하루 5천원\n분실물/잃어버린 물건: 안내소에 맡겨요' };
  assert.match(answer('나 근무 몇 시 시작이야?', c).text, /오전 9시/); assert.match(answer('매표소 어디야?', c).text, /130m.*2분/); assert.equal(answer('매표소 어디야?', c).go.id, 'b'); assert.equal(answer('주차 요금 얼마예요', c).text, '하루 5천원'); assert.match(answer('분실물 어떻게 해요', c).text, /안내소/); assert.match(answer('내 자리 어디야', c).text, /가을 축제 정문/); assert.match(answer('긴급 잘못 눌렀어요', c).text, /긴급 해제/); assert.equal(answer('오늘 저녁 메뉴 뭐야', c), null);
  const o = { ...c, role: 'owner', workers: [{ id: 'w', name: '가온', post: 'a', pos: P }] }; assert.match(answer('정문에 누구 있어?', o).text, /가온/); assert.match(answer('근무자 초대는 어떻게 해?', o).text, /링크/);
});
