import test from 'node:test';
import assert from 'node:assert/strict';
import { createBoard, classify, phoneText, newKey, agoText, inviteText } from '../lib/staff.js';
const P = [{ id: 'gate', name: '정문', lat: 37.3, lng: 127.4 }, { id: 'b', name: '주차장 B', lat: 37.303, lng: 127.4 }];
const make = () => { const b = createBoard({ event: '축제', posts: P }), { worker: w } = b.add({ name: '김하늘', phone: '01012345678', post: 'gate' }); return [b, w.id, w]; };
test('동의 전, 쉬는 중, 근무 끝에는 위치를 받지 않는다', () => {
  const [b, id, w] = make(), p = { lat: 37.3, lng: 127.4 };
  assert.equal(b.move(id, p, 1), false); b.start(id); assert.equal(b.move(id, p, 1), false);
  b.consent(id, 1); assert.equal(b.move(id, p, 1), false); b.start(id); assert.equal(b.move(id, p, 2), true);
  b.rest(id); assert.equal(w.pos, null); assert.equal(b.move(id, p, 3), false); b.start(id); assert.equal(b.move(id, p, 4), true);
  b.end(id); assert.equal(w.pos, null); assert.deepEqual(w.trail, []); assert.equal(b.move(id, p, 5), false); assert.equal(b.move('없는링크', p, 5), false);
});
test('동의를 거두면 위치와 경로가 모두 지워진다', () => { const [b, id, w] = make(); b.consent(id, 1); b.start(id); b.move(id, P[0], 2); b.withdraw(id); assert.equal(w.pos, null); assert.equal(w.trail.length, 0); assert.equal(b.say(id, '안녕하세요', 3), null); });
test('말한 내용을 가려낸다', () => {
  assert.deepEqual(classify('나 지금 화장실 가고 싶은데 교대 좀 누가 올 수 있나요?'), { urgent: false, kind: '교대' });
  for (const s of ['여기 사람이 쓰러졌어요', '긴급사항 발생', '불이 났어요', '미아가 있어요']) assert.equal(classify(s).urgent, true, s);
  assert.equal(classify('생수가 부족해요').kind, '물품'); assert.equal(classify('사람이 너무 많이 몰려요').kind, '혼잡'); assert.deepEqual(classify('정리 끝났습니다'), { urgent: false, kind: '알림' }); for (const s of ['중앙 무대로 교대 가겠습니다', '주차장 B 도착했습니다']) assert.equal(classify(s).kind, '알림', s); assert.equal(classify('불편한 점은 없어요').urgent, false);
});
test('말하면 머리 위에 뜨고, 답하면 내려가고 근무자에게 전해진다', () => {
  const [b, id, w] = make(); b.consent(id, 1); b.start(id); const m = b.say(id, '교대 부탁해요', 5); assert.equal(w.bubble, m.id); assert.equal(m.open, true);
  b.reply(m.id, '지금 보낼게요', 6); assert.equal(w.bubble, null); assert.equal(w.inbox.text, '지금 보낼게요');
  const u = b.say(id, '여기 좀 봐 주세요', 7, true); assert.equal(u.urgent, true); b.reply(u.id, '가고 있어요', 8); assert.equal(w.bubble, u.id); b.resolve(u.id); assert.equal(w.bubble, null); assert.equal(b.say(id, '   ', 9), null);
});
test('지시, 출발, 도착', () => {
  const [b, id, w] = make(); assert.equal(b.order(id, 'b', 1), false); b.consent(id, 1); b.start(id); b.move(id, P[0], 2); assert.equal(b.order(id, 'b', 3), true); assert.ok(Math.abs(b.remaining(id) - 334) < 5);
  b.depart(id, 4); assert.equal(w.status, 'moving'); b.move(id, P[1], 5); b.arrive(id); assert.equal(w.post, 'b'); assert.equal(w.status, 'placed'); assert.equal(b.remaining(id), null);
});
test('등록할 때 이름과 번호를 확인하고, 링크 번호는 서로 다르다', () => {
  const [b] = make(); assert.ok(b.add({ name: ' ', phone: '', post: 'b' }).error); assert.ok(b.add({ name: '이', phone: '123', post: 'b' }).error); assert.ok(b.add({ name: '이바다', phone: '', post: 'b' }).worker);
  assert.equal(phoneText('010 1234 5678'), '010-1234-5678'); assert.equal(phoneText('02-123-4567'), ''); const k = new Set(Array.from({ length: 500 }, () => newKey())); assert.equal(k.size, 500); assert.ok([...k].every(x => x.length === 26));
  assert.match(inviteText({ name: '이바다' }, '축제', 'https://a/b'), /동의/);
});
test('마지막 위치가 언제인지', () => { assert.equal(agoText(null, 0), '위치 없음'); assert.equal(agoText(0, 30000), '방금'); assert.equal(agoText(0, 720000), '12분 전'); });
