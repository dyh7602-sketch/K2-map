import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { intake, daysIn, placeWords, wants } from '../lib/intake.js'; import { festAsk } from '../lib/venues.js';
const enc = s => new TextEncoder().encode(s), NOW = new Date(2026, 11, 25).getTime();
const PLAN = `가을 도자기 축제 안전관리계획서
1. 행사 개요
행사명: 가을 도자기 축제
일시: 2027. 5. 1.(토) ~ 5. 5.(수) 10:00~18:00
장소: 이천 예스파크 일원 (경기도 이천시 신둔면 도자예술로5번길 109)
주최: 가나 문화재단
예상인원: 3,000명
2. 안전요원 배치
- 정문: 3명
- 주차장 A: 2명
- 중앙 무대: 4명
- 의무실: 1명
3. 비상 연락
이천소방서 031-000-1190
4. 근무자
김가람 010-0000-1001
이나래 010-0000-1002`;
test('안전 계획서: 행사 이름, 장소, 날짜, 포지션, 근무자를 찾는다', async () => { const g = await intake(enc(PLAN), '안전관리계획서.txt', [], NOW); assert.equal(g.kind, 'plan'); assert.equal(g.title, '가을 도자기 축제'); assert.equal(g.place[0], '이천 예스파크'); assert.ok(g.place.some(p => /신둔면 도자예술로5번길 109/.test(p))); assert.equal(new Date(g.days.to).getMonth(), 4); assert.equal(new Date(g.days.to).getDate(), 5); for (const p of ['정문', '주차장 A', '중앙 무대', '의무실']) assert.ok(g.posts.includes(p), p + g.posts); assert.equal(g.posts.length, 4, g.posts.join()); assert.deepEqual(g.crew.map(c => c.name), ['김가람', '이나래']); assert.ok(!/010-0000-1001/.test(g.text)); });
test('명단: 다른 칸이 있어도 이름과 전화번호를 찾는다', async () => { const g = await intake(enc('번호,소속,성명,생년월일,연락처,비고\n1,가나경비,김가람,900101,010-0000-1001,\n2,가나경비,이나래,910101,010-0000-1002,반장\n'), '명단.csv'); assert.equal(g.kind, 'crew'); assert.deepEqual(g.crew.map(c => [c.name, c.phone]), [['김가람', '010-0000-1001'], ['이나래', '010-0000-1002']]); assert.deepEqual(g.posts, []); });
test('날짜와 장소 말', () => { const d = daysIn("2027년 4월 25일 ~ 28일", NOW); assert.equal(new Date(d.from).getDate(), 25); assert.equal(new Date(d.to).getDate(), 28); assert.equal(new Date(daysIn('12. 30. ~ 1. 2.', NOW).to).getFullYear(), 2027); assert.equal(daysIn('추후 안내'), null); assert.deepEqual(placeWords('코엑스 A홀'), ['코엑스 A홀']); });
test('파일을 올리며 한 말', () => { for (const [t, v] of Object.entries({ '근무자 명단에다가 이 파일 이름대로 다 등록해줘': 'crew', '이 명단 등록해 줘': 'crew', '행사장 지도 다 만들어 줘': 'all', '이대로 다 만들어 줘': 'all', '다 등록해 줘': 'ok', '응': 'ok', '서류로만 저장해 줘': 'doc', '정문에 누가 있어?': null, '근무자 등록 어떻게 해?': null })) assert.equal(wants(t), v, t); });
test('축제 찾기: 지역, 달, 이름', () => { const list = JSON.parse(readFileSync(new URL('../data/festivals.json', import.meta.url))); const a = festAsk('축제장터에서 이천 도자기 축제 주소 알려줘', list); assert.ok(a.hits.length && /도자기/.test(a.hits[0].name) && /이천/.test(a.hits[0].area), JSON.stringify(a)); const b = festAsk('5월에 이천에서 하는 축제 찾아줘', list); assert.ok(b.hits.length && b.hits.every(h => /이천시/.test(h.area)) && (b.other || b.hits.every(h => h.month === 5)), JSON.stringify(b)); const c = festAsk('9월 이천 축제 찾아줘', list); assert.ok(!c.other && c.hits.every(h => h.month === 9), JSON.stringify(c)); assert.equal(festAsk('이 축제 어디야', list), null); assert.equal(festAsk('정문 어디야', list), null); });
