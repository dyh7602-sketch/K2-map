import test from 'node:test';
import assert from 'node:assert/strict';
import { createBoard } from '../lib/staff.js';
import { formal, build, workDay, docx, isSpecial } from '../lib/journal.js';
test('보고서 말투로 바꾸고 모르는 말은 그대로 둔다', () => {
  for (const [a, b] of [['정문에 사람이 너무 많아요', '정문에 인파 밀집'], ['음, 무대 점검했어요', '무대 점검함'], ['다친 사람이 있었습니다', '부상자이 있었음'], ['119 불렀어요', '119 신고'], ['문을 닫았습니다', '문을 닫았음'], ['안전모 착용하세요', '안전모 착용할 것'], ['주차장 B 만차', '주차장 B 만차']]) assert.equal(formal(a), b.replace('부상자이', '부상자가'), a);
});
const T = new Date(2026, 4, 2, 14, 5).getTime(), setup = () => { const b = createBoard({ event: '축제', posts: [{ id: 'g', name: '정문', lat: 37, lng: 127 }] }), w = b.add({ name: '가람', phone: '', post: 'g' }).worker; b.consent(w.id, T); b.start(w.id); b.move(w.id, { lat: 37, lng: 127 }, T); return [b, w]; };
test('일지: 교대, 이동, 대답은 빼고 긴급은 특이사항으로', () => {
  const [b, w] = setup(); b.notice('main', 'all', '안전모 착용하세요', T); b.notice('main', 'all', '12시에 교대합니다', T); b.say(w.id, '화장실 교대 부탁해요', T); b.say(w.id, '네, 알겠습니다', T); b.say(w.id, '생수가 부족해요', T);
  const u = b.say(w.id, '상황 발생', T); b.reply(u.id, '가고 있어요', T); b.resolve(u.id, T + 6e5); b.record('main', '무대 점검함', '무대 점검했어요', false, T); b.record('main', '관람객 민원', '손님 민원', true, T);
  const j = build(b, 'main', '2026-05-02'); assert.equal(j.orders, '14:05 안전모 착용할 것 (전체, 확인 0/1명)'); assert.ok(!/교대|알겠/.test(j.orders + j.work + j.special)); assert.match(j.work, /정문 가람: 생수가 부족/); assert.match(j.work, /상황실: 무대 점검함/); assert.match(j.special, /\[긴급\] 정문 가람: 상황 발생.*14:15 상황 종료/); assert.match(j.special, /민원/);
  assert.equal(build(b, 'main', '2026-05-03').work, '');
});
test('새벽은 전날 야간 근무로 센다', () => { assert.equal(workDay(new Date(2026, 4, 3, 2, 0).getTime()), '2026-05-02'); assert.equal(workDay(new Date(2026, 4, 3, 7, 0).getTime()), '2026-05-03'); assert.equal(isSpecial('민원 들어옴'), true); });
test('상황실 기록은 근무자에게 가지 않고, 전체 전달은 모두에게 간다', () => {
  const [b, w] = setup(); b.record('main', '메모', '메모', false, T); assert.equal(w.call, null); assert.equal(b.noticesFor(w.id).length, 0); assert.equal(b.state.log.length, 0);
  const n = b.notice('main', 'all', '비 옵니다', T); b.announce(n); assert.equal(w.call.text, '비 옵니다'); assert.equal(w.call.all, true); b.readNotice(n.id, w.id, T); assert.equal(w.call.done, true);
});
test('워드 파일 틀', () => { const f = docx({ title: 'A & B <1>', site: '', date: '', author: '', day: '', night: '', orders: '', work: '', special: '', shots: [] }), s = new TextDecoder().decode(f); assert.equal(s.slice(0, 2), 'PK'); assert.ok(s.includes('A &amp; B &lt;1&gt;')); assert.ok(s.includes('해당 없음')); });

test('일지에 말로 넣은 것은 고른 칸에 들어가고, 그 뒤 온 메시지도 계속 모인다', () => { const [b, w] = setup(); b.record('main', '순찰 강화할 것', '', 'orders', T); b.record('main', '민원 있었음', '', true, T); b.say(w.id, '생수가 부족해요', T); const j = build(b, 'main', '2026-05-02'); assert.match(j.orders, /순찰 강화/); assert.match(j.special, /민원/); assert.match(j.work, /생수/); assert.ok(!/순찰|민원/.test(j.work)); });

test('총괄 보고: 챙길 것이 먼저, 해결된 것은 걸린 시간과 함께', async () => { const { brief } = await import('../lib/journal.js'); const [b, w] = setup(); const u = b.say(w.id, '상황 발생', T); b.say(w.id, '생수가 부족해요', T); b.notice('main', 'all', '안전모 착용하세요', T); let r = brief(b, 'main', '2026-05-02', T + 3e5); assert.match(r.head, /근무 1명 · 긴급 1건 · 물품 1건/); assert.equal(r.todo.length, 3); assert.match(r.todo[0], /긴급 처리 중.*5분째/); b.resolve(u.id, T + 6e5); r = brief(b, 'main', '2026-05-02', T + 9e5); assert.match(r.done[0], /긴급 해결.*10분 걸림/); assert.equal(r.todo.length, 2); });
