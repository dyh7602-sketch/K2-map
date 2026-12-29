import test from 'node:test';
import assert from 'node:assert/strict';
import { approval, findSite, wayTo, createBoard, findPost, classify, phoneText, newKey, agoText, inviteText } from '../lib/staff.js';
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

test('지정한 사람만 전체 맵을 보고, 풀거나 근무가 끝나면 못 본다', () => {
  const [b, id] = make(), { worker: x } = b.add({ name: '이바다', phone: '', post: 'b' }); for (const i of [id, x.id]) { b.consent(i, 1); b.start(i); b.move(i, P[0], 2); }
  /* 처음에는 모두 켜져 있다. 상황실이 끄면 자기만 */ assert.equal(b.visibleTo(id).length, 2); b.setAllViewers(false); assert.deepEqual(b.visibleTo(id).map(w => w.name), ['김하늘']); b.setViewer(id, true); assert.equal(b.visibleTo(id).length, 2); assert.equal(b.visibleTo(x.id).length, 1);
  b.setAllViewers(true); assert.equal(b.visibleTo(x.id).length, 2); b.end(id); assert.equal(b.canSeeAll(id), false); b.setAllViewers(false); assert.equal(b.visibleTo(x.id).length, 1); assert.equal(b.visibleTo('모르는링크').length, 0);
});
test('상황실이 말로 부르면 그 사람에게 가고, 장소를 말하면 이동 지시가 된다', () => {
  const [b, id, w] = make(); assert.equal(b.call(id, '정문으로 오세요', 1), null); b.consent(id, 1); b.start(id); b.move(id, P[0], 2);
  const m = b.call(id, '지금 주차장 비로 이동해 주세요', 3); assert.equal(m.kind, '이동'); assert.equal(w.order.to, 'b'); assert.equal(w.call.text, '지금 주차장 비로 이동해 주세요'); b.heard(id); assert.equal(w.call.heard, true);
  const n = b.call(id, '무전 확인 부탁해요', 4); assert.equal(n.kind, '호출'); assert.equal(findPost('정문에서 주차장B로 가 주세요', P).id, 'b'); assert.equal(findPost('화장실', P), null);
});
test('상황 발생이라고 하면 긴급', () => { for (const s of ['상황 발생', '상황발생입니다', '비상이에요']) assert.equal(classify(s).urgent, true, s); });

test('긴급은 해결할 때까지 남고, 다른 말을 해도 사라지지 않는다', () => {
  const [b, id] = make(); b.consent(id, 1); b.start(id); const m = b.say(id, '상황 발생', 2); b.say(id, '네, 알겠습니다', 3); assert.equal(b.emergency().id, m.id);
  b.reply(m.id, '가고 있어요', 4); const n = b.say(id, '불이 났어요', 5); assert.equal(b.emergency().id, n.id); b.resolve(n.id); assert.equal(b.emergency().id, m.id); b.resolve(m.id); assert.equal(b.emergency(), null);
});
test('장소를 묻기만 하면 이동 지시가 아니다', () => {
  const [b, id] = make(); b.consent(id, 1); b.start(id); assert.equal(b.call(id, '주차장 B에 사람이 많은가요?', 2).kind, '호출'); assert.equal(b.call(id, '주차장 B로 가', 3).kind, '이동'); assert.equal(classify('비상구가 어디예요').urgent, false);
});

const two = () => { const b = createBoard({ event: '이천 도자기 축제 행사장', posts: P.map(p => ({ ...p })) }), { site } = b.addSite({ name: '실내 전시장', kind: 'indoor' }), { post } = b.addPost(site.id, { name: '입구', lat: 37.3, lng: 127.41 }); return [b, site, post]; };
test('허락 전에는 동의도 위치도 말도 안 되고, 거두면 다시 막힌다', () => {
  const [b] = two(), { worker: w } = b.ask({ name: '가람', phone: '', post: 'gate' }, 1); b.consent(w.id, 2); b.start(w.id); assert.equal(b.move(w.id, P[0], 3), false); assert.equal(b.say(w.id, '안녕', 3), null); assert.deepEqual(b.visibleTo(w.id), []);
  b.notice('main', 'all', '10시 집합', 3); assert.equal(b.noticesFor(w.id).length, 0); b.approve(w.id); b.consent(w.id, 4); b.start(w.id); assert.equal(b.move(w.id, P[0], 5), true); assert.equal(b.noticesFor(w.id).length, 1);
  b.block(w.id); assert.equal(w.pos, null); b.consent(w.id, 6); b.start(w.id); assert.equal(b.move(w.id, P[0], 7), false);
});
test('근무지 하나만 한 번에 승인하고 되돌린다', () => {
  const [b, site, post] = two(); for (let i = 0; i < 100; i++) b.ask({ name: `사람${i}`, phone: '', post: 'gate' }, 1); const { worker: x } = b.ask({ name: '하람', phone: '', post: post.id }, 1);
  const ids = b.approveAll('main'); assert.equal(ids.length, 100); assert.equal(x.status, 'waiting'); b.undo(ids); assert.equal(b.waiting('main').length, 100); b.refuse(x.id); assert.equal(b.waiting(site.id).length, 0);
});
test('말로 승인: 근무지와 이름을 알아듣고 헷갈리면 하지 않는다', () => {
  const [b, site] = two(), S = b.state.sites, W = [{ name: '가람' }, { name: '나래' }], ap = t => approval(t, S, W, S[0]);
  for (const t of ['이천 도자기 축제 행사장 다 승인해 줘', '지금 여기 근무지에서 승인 요청하는 사람들 다 승인해줘', '모두 허락해 주세요']) assert.equal(ap(t).site?.id, 'main', t);
  assert.equal(ap('실내 전시장 전부 승인해').site.id, site.id); assert.equal(ap('가람 승인해 줘').worker.name, '가람'); assert.ok(ap('킨텍스 다 승인해 줘').unsure); assert.ok(ap('승인해 줘').unsure);
  for (const t of ['다 승인하지 마', '모두 거절해', '아직 허락 안 돼', '전체 승인 취소']) assert.equal(ap(t), null, t); assert.equal(findSite('행사', S), null);
});
test('지시사항은 받는 사람에게만 가고 확인한 사람이 보인다', () => {
  const [b, , post] = two(), a = b.add({ name: '가람', phone: '', post: 'gate' }).worker, c = b.add({ name: '나래', phone: '', post: 'gate' }).worker, d = b.add({ name: '다온', phone: '', post: post.id }).worker;
  const n = b.notice('main', 'all', '물 챙기세요', 1); b.notice('main', a.id, '열쇠 받아 가세요', 2); assert.deepEqual([a, c, d].map(w => b.noticesFor(w.id).length), [2, 1, 0]);
  b.readNotice(n.id, a.id, 3); b.readNotice(n.id, d.id, 3); assert.deepEqual(b.readers(n).left.map(w => w.name), ['나래']); assert.equal(b.notice('main', 'all', '  ', 4), null);
});
test('다른 근무지 사람은 전체 맵을 허락받아도 안 보인다', () => {
  const [b, , post] = two(), a = b.add({ name: '가람', phone: '', post: 'gate' }).worker, d = b.add({ name: '다온', phone: '', post: post.id }).worker; for (const w of [a, d]) { b.consent(w.id, 1); b.start(w.id); b.move(w.id, P[0], 2); }
  b.setAllViewers(false); b.setAllViewers(true, 'main'); assert.deepEqual(b.visibleTo(a.id).map(w => w.name), ['가람']); assert.equal(d.viewer, false);
});
test('길을 묻는 말', () => {
  const W = [{ name: '김하늘' }, { name: '이바다' }]; assert.equal(wayTo('지금 김하늘로 이동하려고 하는데 가장 가까운 경로로 안내해서 줘', P, W).worker.name, '김하늘'); assert.equal(wayTo('주차장 비 가는 길 알려줘', P, W).post.id, 'b');
  assert.ok(wayTo('화장실 가는 길 알려줘', P, W).unsure); assert.equal(wayTo('정문에 사람이 많아요', P, W), null); assert.equal(wayTo('상황 발생 길 안내해 줘', P, W), null);
});

test('사진과 영상은 말풍선으로 뜨고, 허락받은 사람만 연다', () => {
  const [b, , post] = two(), a = b.add({ name: '가람', phone: '', post: 'gate' }).worker, c = b.add({ name: '나래', phone: '', post: 'gate' }).worker, d = b.add({ name: '다온', phone: '', post: post.id }).worker, v = { type: 'video', url: 'blob:1' };
  assert.equal(b.share(a.id, v, '', 1), null); b.setAllViewers(false); for (const w of [a, c, d]) { b.consent(w.id, 1); b.start(w.id); } const m = b.share(a.id, v, '', 2); assert.equal(m.kind, '영상'); assert.equal(m.open, true); assert.equal(a.bubble, m.id);
  assert.deepEqual([a, c, d].map(w => b.canOpen(w.id, m.id)), [true, false, false]); b.setAllViewers(true); assert.deepEqual([a, c, d].map(w => b.canOpen(w.id, m.id)), [true, true, false]); assert.equal(b.share(a.id, v, '상황 발생', 3).urgent, true);
});

test('근무지와 포지션 이름을 바꾸면 모든 곳에서 함께 바뀐다', () => {
  const [b, site, post] = two(), w = b.add({ name: '가람', phone: '', post: 'gate' }).worker; b.consent(w.id, 1); b.start(w.id); b.move(w.id, P[0], 2);
  assert.ok(b.renamePost('gate', '주차장b').error); assert.ok(b.renameSite('main', '실내전시장').error); assert.ok(b.renamePost('gate', ' ').error); assert.deepEqual(b.renamePost('b', '북문'), {}); assert.equal(b.call(w.id, '북문으로 이동해 주세요', 3).kind, '이동'); assert.equal(w.order.to, 'b');
  b.renameSite('main', '가을 행사장'); assert.equal(approval('가을 행사장 다 승인해 줘', b.state.sites, [], site).site.id, 'main'); assert.equal(b.renamePost(post.id, '북문').error, undefined);
  b.movePost('b', { lat: 37.31, lng: 127.4 }); assert.ok(b.remaining(w.id) > 1000); const { place } = b.addPlace('main', '매표소', P[0]); assert.equal(b.state.places.length, 1); b.dropPlace(place.id); assert.equal(b.state.places.length, 0);
});

test('말 속의 장소 이름', async () => { const { placeAsked: p } = await import('../lib/staff.js'); for (const t of ['배드민턴장 가는 길 알려줘', '배드민턴장 길로 가는 길로 안내해', '배드민턴장으로 안내해 줘', '지금 배드민턴장까지 가장 빠른 길', '배드민턴장 어떻게 가?']) assert.equal(p(t), '배드민턴장', t); assert.equal(p('가는 길 알려줘'), ''); });

test('포지션 이름을 먼저 등록해 둔다', () => { const b = createBoard({ event: '행사', posts: [{ id: 'g', name: '정문', lat: 37, lng: 127 }] }), s = b.state.sites[0].id; b.state.posts[0].site ??= s; assert.deepEqual(b.keepNames(s, '5주차장, 6주차장,정문').added, ['5주차장', '6주차장']); assert.ok(b.keepNames(s, '5 주차장').error); assert.ok(b.keepNames(s, ' ').error); b.dropName(s, '6주차장'); assert.deepEqual(b.state.sites[0].names, ['5주차장']); });

test('꺼져 있거나 나간 사람에게도 말을 남긴다', () => { const [b, id, w] = make(); assert.equal(b.leave(id, ' ', 1), null); assert.ok(b.leave(id, '정문으로 와 주세요', 2)); assert.equal(w.call.text, '정문으로 와 주세요'); b.consent(id, 3); b.start(id); b.end(id); assert.equal(w.call, null); assert.ok(b.leave(id, '다시 와 주세요', 4)); assert.equal(w.call.heard, false); b.block(id); assert.equal(b.leave(id, '안 됨', 5), null); });

test('행사가 끝나면 사람을 모두 내보낸다. 오간 말과 포지션은 남고 전화번호는 지워진다', () => { const [b, id] = make(), site = b.find(id).site, posts = b.state.posts.length; b.consent(id, 1); b.start(id); b.say(id, '물이 없어요', 2); b.find(id).phone = '01000000000'; b.enroll({ name: '이가을', phone: '', post: 'gate' }); assert.equal(b.retireAll(site), 1); assert.deepEqual([b.find(id).status, b.find(id).phone, b.find(id).pos, b.state.log.length, b.state.roster.length, b.state.posts.length], ['left', '', null, 1, 0, posts]); const r = b.dropLogs(site, m => m.text === '물이 없어요'); assert.equal(r.log.length, 1); });
test('근무자는 자기가 만든 포지션만 지운다', () => { const [b, id] = make(), mine = b.ownPost(id, { name: '새 자리', lat: 1, lng: 1, at: 5 }).post; assert.ok(b.dropOwn(id, 'gate').error); assert.equal(b.dropOwn(id, mine.id).error, undefined); assert.equal(b.post(mine.id), undefined); assert.equal(b.find(id).post, 'self'); });
test('전체 맵 허락은 나갔다 와도 총괄이 정한 대로다', () => { const [b, id, w] = make(); b.setViewer(id, true); b.consent(id, 1); b.start(id); b.end(id); assert.equal(w.viewer, true); b.withdraw(id); assert.equal(w.viewer, true); assert.equal(b.canSeeAll(id), false); });
test('부탁을 가까운 사람에게 전하고, 끝나면 거둔다', async () => {
  const { createBoard } = await import('../lib/staff.js'), { ownerView, hydrate } = await import('../lib/sync.js'), at = (x, y) => ({ lat: 37 + y / 111195, lng: 127 + x / 88800 });
  const b = createBoard({ event: '행사', posts: [{ id: 'a', name: '정문', ...at(0, 0), site: 'main' }, { id: 'b', name: '후문', ...at(90, 0), site: 'main' }] }), S = b.state, mk = (name, post, x) => { const { worker: w } = b.add({ name, phone: '', post }); b.consent(w.id, 1); b.start(w.id); b.move(w.id, at(x, 0), 1); return w; };
  const p = mk('가온', 'a', 0), q = mk('나래', 'b', 90), r = mk('다온', 'b', 40), m = b.say(p.id, '화장실 교대 부탁해요', 10); assert.deepEqual(b.relay(m.id, 11, 1).map(w => w.name), ['다온']); assert.equal(r.ask.name, '정문 가온'); assert.deepEqual(b.relay(m.id, 12), []); assert.equal(q.ask, undefined);
  const go = b.signal(r.id, '갈게요', '제가 갈게요', 13, m.id); assert.equal(go.ref, m.id); assert.equal(go.open, false); b.reply(m.id, '다온님이 가요', 14); assert.equal(b.unask(), 1); assert.equal(r.ask, null); assert.match(p.inbox.text, /다온/);
  b.setStart('main', null, '09:00'); b.setStart('main', 'b', '08:30'); b.setViewer(q.id, true); b.checkout(q.id); const tree = {}; for (const [k, v] of Object.entries(ownerView(S, {}))) { if (v === null) continue; const ks = k.split('/'), l = ks.pop(); let o = tree; for (const y of ks) o = o[y] ??= {}; o[l] = JSON.parse(JSON.stringify(v)); }
  const T = createBoard({ event: '', posts: [] }).state; T.sites.length = 0; hydrate(T, tree); assert.equal(T.sites[0].start, '09:00'); assert.equal(T.posts.find(x => x.id === 'b').start, '08:30'); assert.equal(T.workers.find(w => w.name === '나래').viewer, true); assert.equal(T.workers.find(w => w.name === '나래').status, 'left');
});
