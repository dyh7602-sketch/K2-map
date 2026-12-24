import test from 'node:test';
import assert from 'node:assert/strict';
import { nextMode, createWatcher, alertText, spotIndex } from '../lib/alerts.js';
import { parseCsv, toSpots } from '../tools/import-accidents.mjs';
const at = (n, e) => ({ lat: 37.5 + n / 111195, lng: 127 + e / (111195 * Math.cos(37.5 * Math.PI / 180)) });
const spot = (n, e, o = {}) => ({ ...at(n, e), name: '삼성역 부근', kind: '보행자', walk: true, count: 5, deaths: 0, year: 2025, ...o });
const go = (w, from, to, step, speed, t0 = 0) => { const out = []; let t = t0; for (let n = from; step > 0 ? n <= to : n >= to; n += step) { out.push(...w.move({ ...at(n, 0), speed, accuracy: 10 }, t)); t += Math.abs(step) / speed * 1000; } return out; };

test('속도로 걷기와 운전을 구분하고, 신호등에 잠깐 서도 운전으로 본다', () => {
  let m = nextMode(null, 1.2, 0); assert.equal(m.mode, 'walk'); m = nextMode(m, 12, 1000); assert.equal(m.mode, 'drive');
  m = nextMode(m, 0, 2000); assert.equal(m.mode, 'drive'); m = nextMode(m, 0, 90000); assert.equal(m.mode, 'drive'); m = nextMode(m, 1, 190000); assert.equal(m.mode, 'walk');
});
test('걸을 때 약 150m 앞에서 한 번만', () => {
  const r = go(createWatcher([spot(400, 0)]), 0, 390, 5, 1.3); assert.equal(r.length, 1); assert.ok(r[0].meters <= 150 && r[0].meters > 140);
});
test('걸을 때 차량 사고 지점은 알리지 않고, 운전할 때는 알린다', () => {
  const s = spot(900, 0, { kind: '차량', walk: false }); assert.equal(go(createWatcher([s]), 0, 890, 5, 1.3).length, 0); assert.equal(go(createWatcher([s]), 0, 890, 15, 15).length, 1);
});
test('빠를수록 더 멀리서', () => {
  const d = v => go(createWatcher([spot(2500, 0)]), 0, 2400, v, v)[0].meters; assert.ok(d(8) <= 300 && d(8) > 280); assert.ok(d(28) > 380 && d(28) <= 420); assert.ok(d(28) > d(14));
});
test('운전할 때 지나온 쪽과 옆길은 알리지 않는다', () => {
  assert.equal(go(createWatcher([spot(0, 0)]), 200, 1500, 15, 15).length, 0); assert.equal(go(createWatcher([spot(100, 250)]), 100, 900, 15, 15).length, 0);
});
test('30분 안에는 같은 곳을 다시 알리지 않는다', () => {
  const w = createWatcher([spot(300, 0)]); assert.equal(go(w, 0, 290, 5, 1.3).length, 1); assert.equal(go(w, 0, 290, 5, 1.3, 600000).length, 0); assert.equal(go(w, 0, 290, 5, 1.3, 2400000).length, 1);
});
test('위치가 부정확하면 알리지 않는다', () => { assert.deepEqual(createWatcher([spot(50, 0)]).move({ ...at(0, 0), speed: 1, accuracy: 800 }, 0), []); });
test('문장은 사실만 말하고 자료 연도를 밝힌다', () => {
  const t = alertText({ ...spot(0, 0), meters: 148 }); assert.equal(t.title, '150m 앞, 보행자 사고가 잦았던 곳'); assert.equal(t.detail, '삼성역 부근 · 2025년 자료 5건'); assert.ok(!/안전/.test(t.title + t.detail + t.speech));
});
test('가까운 구역만 뒤진다', () => { const f = spotIndex([spot(0, 0), { ...spot(0, 0), lat: 35 }]); assert.equal(f(at(0, 0), 1000).length, 1); });
test('공공데이터 파일 읽기: 따옴표, 빈 좌표, 여러 해 자료 합치기', () => {
  const csv = '사고지역관리번호,사고연도,사고유형구분,시도시군구명,사고지역위치명,발생건수,사상자수,사망자수,위도,경도\r\n1,2023,보행노인,서울특별시 강남구1,"서울 강남구 삼성동(삼성역, 부근)",4,4,1,37.5088,127.0631\r\n2,2024,보행노인,서울특별시 강남구1,"서울 강남구 삼성동(삼성역, 부근)",6,6,0,37.5089,127.0632\r\n3,2024,이륜차,서울,어딘가,4,4,0,,\r\n4,2024,이륜차,서울,다른 곳,7,7,0,37.6,127.1\r\n';
  const s = toSpots(parseCsv(csv)); assert.equal(s.length, 2); assert.deepEqual([s[0].kind, s[0].walk, s[0].count, s[0].year, s[0].deaths, s[0].name], ['보행 노인', true, 6, 2024, 0, '삼성역, 부근']); assert.equal(s[1].walk, false);
});
