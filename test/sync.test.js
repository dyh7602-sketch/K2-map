import test from 'node:test';
import assert from 'node:assert/strict';
import { createBoard } from '../lib/staff.js';
import { ownerView, workerView, changes, hydrate, stale, clean } from '../lib/sync.js';
// 저장소 흉내: 경로에 쓰면 나무가 바뀐다
const apply = (tree, ups) => { for (const [p, v] of Object.entries(ups)) { const k = p.split('/'), last = k.pop(); let t = tree; for (const x of k) t = t[x] ??= {}; if (v === null) delete t[last]; else t[last] = structuredClone(v); } return tree; };
const pack = ({ worker, id, from, ...m }) => clean({ w: worker, text: m.text, at: m.at, kind: m.kind, place: m.place, urgent: m.urgent, open: m.open, pic: m.media?.type });
const world = () => {
  const db = {}, boss = createBoard({ event: '', posts: [], unique: true }); boss.state.sites.length = 0; const { site } = boss.addSite({ name: '가을 행사장', kind: 'outdoor', center: { lat: 37, lng: 127 } }), { post: gate } = boss.addPost(site.id, { name: '정문', lat: 37, lng: 127 }), { post: b } = boss.addPost(site.id, { name: '북문', lat: 37.002, lng: 127 });
  const saveBoss = () => apply(db, changes(ownerView(boss.state, db), db)); saveBoss(); const readBoss = () => hydrate(boss.state, structuredClone(db));
  const join = (uid, name) => { apply(db, { [`requests/${site.id}/${uid}`]: { name, phone: '', post: gate.id, at: 1 } }); const w = createBoard({ event: '', posts: [], unique: true }); w.state.sites.length = 0; const sent = new Set();
    const read = () => { const s = site.id, ok = db.members?.[s]?.[uid]?.state === 'ok', view = ok && db.members[s][uid].viewer; hydrate(w.state, structuredClone({ lobby: { [s]: db.lobby[s] }, requests: { [s]: { [uid]: db.requests[s][uid] } }, members: { [s]: ok ? db.members[s] : { ...(db.members?.[s]?.[uid] && { [uid]: db.members[s][uid] }) } }, ...(ok && { map: { [s]: db.map[s] }, notices: { [s]: db.notices?.[s] ?? {} }, to: { [s]: { [uid]: db.to?.[s]?.[uid] ?? {} } }, live: { [s]: view ? db.live?.[s] ?? {} : { ...(db.live?.[s]?.[uid] && { [uid]: db.live[s][uid] }) } } }) }), { self: uid }); };
    const save = () => { const me = w.find(uid); apply(db, changes(workerView(w.state, me), db)); for (const m of w.state.log) if (m.worker === uid && m.from === 'worker' && !m.loose && !sent.has(m.id)) { sent.add(m.id); apply(db, { [`log/${site.id}/${m.id}`]: pack(m) }); } }; return { b: w, read, save, uid, me: () => w.find(uid) }; };
  return { db, boss, site, gate, north: b, saveBoss, readBoss, join };
};
const go = x => { x.b.consent(x.uid, 5); x.b.start(x.uid); x.b.move(x.uid, { lat: 37, lng: 127 }, 6); x.save(); };
test('신청 → 허락 → 근무 → 막기가 두 휴대폰 사이에서 이어진다', () => {
  const W = world(), a = W.join('ua', '가람'); a.read(); assert.equal(a.me().status, 'waiting'); W.readBoss(); assert.equal(W.boss.waiting().length, 1); W.boss.approve('ua'); W.saveBoss(); a.read(); assert.equal(a.me().status, 'invited'); go(a); W.readBoss(); assert.equal(W.boss.find('ua').status, 'placed'); assert.equal(W.boss.find('ua').pos.lat, 37);
  W.boss.block('ua'); W.saveBoss(); assert.equal(W.db.live[W.site.id].ua, undefined); a.read(); assert.equal(a.me().status, 'blocked'); assert.equal(a.me().pos, null); assert.deepEqual(workerView(a.b.state, a.me()), {});
});
test('이동 지시: 호출 → 출발 → 도착, 다시 읽어도 되살아나지 않는다', () => {
  const W = world(), a = W.join('ua', '가람'); W.readBoss(); W.boss.approve('ua'); W.saveBoss(); a.read(); go(a); W.readBoss(); W.boss.call('ua', '북문으로 이동해 주세요', 10); W.saveBoss(); a.read(); assert.equal(a.me().call.text, '북문으로 이동해 주세요'); assert.equal(a.me().order.to, W.north.id);
  a.b.heard('ua'); a.b.depart('ua', 11); a.save(); a.read(); assert.equal(a.me().order.departed, 11); W.readBoss(); assert.equal(W.boss.find('ua').status, 'moving'); assert.equal(W.boss.find('ua').call.heard, true); W.saveBoss();
  a.b.arrive('ua'); a.save(); a.read(); assert.equal(a.me().order, null); assert.equal(a.me().post, W.north.id); W.readBoss(); assert.equal(W.boss.find('ua').order, null); assert.equal(W.boss.find('ua').post, W.north.id); W.saveBoss(); assert.equal(W.db.to[W.site.id].ua.order, undefined); a.read(); assert.equal(a.me().status, 'placed');
});
test('말풍선, 답, 긴급 해결이 오가고 지운 말풍선이 되살아나지 않는다', () => {
  const W = world(), a = W.join('ua', '가람'); W.readBoss(); W.boss.approve('ua'); W.saveBoss(); a.read(); go(a); const m = a.b.say('ua', '생수가 부족해요', 20); a.save(); W.readBoss(); assert.equal(W.boss.find('ua').bubble, m.id); assert.equal(W.boss.message(m.id).open, true);
  W.boss.reply(m.id, '보냅니다', 21); W.saveBoss(); W.readBoss(); assert.equal(W.boss.message(m.id).open, false); assert.equal(W.boss.find('ua').bubble, null); a.read(); assert.equal(a.me().bubble, null); assert.equal(a.me().inbox.text, '보냅니다'); a.save(); W.readBoss(); assert.equal(W.boss.find('ua').bubble, null);
  const u = a.b.say('ua', '상황 발생', 22); a.save(); W.readBoss(); assert.equal(W.boss.emergency().id, u.id); W.boss.resolve(u.id, 23); W.saveBoss(); W.readBoss(); assert.equal(W.boss.emergency(), null); a.read(); assert.equal(a.me().bubble, null);
});
test('지정된 사람만 동료 위치와 말풍선을 받는다. 전화번호는 아무에게도 안 간다', () => {
  const W = world(), a = W.join('ua', '가람'), c = W.join('uc', '나래'); W.readBoss(); W.boss.approveAll(W.site.id); W.boss.setAllViewers(false); W.saveBoss(); for (const x of [a, c]) { x.read(); go(x); } a.b.say('ua', '생수가 부족해요', 20); a.save(); c.read(); assert.equal(c.b.find('ua').pos, null); assert.equal(c.b.find('ua').name, '가람');
  W.readBoss(); W.boss.setViewer('uc', true); W.saveBoss(); c.read(); assert.equal(c.b.canSeeAll('uc'), true); assert.equal(c.b.visibleTo('uc').length, 2); assert.equal(c.b.message(c.b.find('ua').bubble).text, '생수가 부족해요'); assert.equal(c.b.find('ua').phone, '');
});
test('전체 전달과 한 명 지시', () => {
  const W = world(), a = W.join('ua', '가람'), c = W.join('uc', '나래'); W.readBoss(); W.boss.approveAll(W.site.id); W.saveBoss(); for (const x of [a, c]) { x.read(); go(x); } W.readBoss(); W.boss.announce(W.boss.notice(W.site.id, 'all', '비 옵니다', 30)); const one = W.boss.notice(W.site.id, 'ua', '열쇠 받으세요', 31); W.boss.record(W.site.id, '비밀 기록', '비밀 기록', false, 32); W.saveBoss();
  a.read(); c.read(); assert.equal(c.me().call.all, true); assert.equal(a.b.noticesFor('ua').length, 2); assert.equal(c.b.noticesFor('uc').length, 1); assert.ok(!JSON.stringify(c.b.state).includes('열쇠')); assert.ok(!JSON.stringify(a.b.state).includes('비밀'));
  apply(W.db, { [`read/${W.site.id}/${one.id}/ua`]: 40 }); W.readBoss(); assert.equal(W.boss.readers(W.boss.state.notices.find(n => n.id === one.id)).left.length, 0); assert.equal(W.boss.state.records.length, 1);
});
test('읽은 그대로면 아무것도 다시 쓰지 않고, 움직이면 2.5초에 한 번만 보낸다', () => {
  const W = world(), a = W.join('ua', '가람'); W.readBoss(); W.boss.approve('ua'); W.saveBoss(); a.read(); go(a); W.readBoss(); W.saveBoss(); W.readBoss(); assert.deepEqual(changes(ownerView(W.boss.state, W.db), W.db), {});
  a.b.move('ua', { lat: 37.001, lng: 127 }, 7); const v = workerView(a.b.state, a.me()); assert.deepEqual(changes(v, W.db, { now: 2000, lastPos: 0 }), {}); assert.equal(Object.keys(changes(v, W.db, { now: 2600, lastPos: 0 })).length, 1); a.b.end('ua'); const done = Object.values(changes(workerView(a.b.state, a.me()), W.db, { now: 1, lastPos: 0 }))[0]; assert.equal(done.status, 'done'); assert.equal(done.pos, undefined); assert.equal(done.consent, undefined);
});
test('이름을 바꾸면 근무자에게도 바뀌고, 보관 기간(30일)이 지난 것은 지울 목록에 든다', () => {
  const W = world(), a = W.join('ua', '가람'); W.readBoss(); W.boss.approve('ua'); W.boss.renamePost(W.gate.id, '동문'); const { place } = W.boss.addPlace(W.site.id, '매표소', { lat: 37, lng: 127 }); W.saveBoss(); a.read(); assert.equal(a.b.post(W.gate.id).name, '동문'); assert.equal(a.b.state.places.length, 1); W.boss.dropPlace(place.id); W.saveBoss(); a.read(); assert.equal(a.b.state.places.length, 0);
  go(a); const m = a.b.say('ua', '생수가 부족해요', 20); a.save(); assert.equal(Object.keys(stale(W.db, 20 + 29 * 864e5)).length, 0); assert.ok(`log/${W.site.id}/${m.id}` in stale(W.db, 21 + 30 * 864e5));
});
test('긴급은 다른 말을 해도 동료에게 계속 보이고, 해결하면 모두에게서 사라진다', () => {
  const W = world(), a = W.join('ua', '가람'), c = W.join('uc', '나래'); W.readBoss(); W.boss.approveAll(W.site.id); W.boss.setViewer('uc', true); W.saveBoss(); for (const x of [a, c]) { x.read(); go(x); } const u = a.b.say('ua', '상황 발생', 50); a.b.say('ua', '네, 알겠습니다', 51); a.save(); c.read(); assert.equal(c.b.emergency('ua').id, u.id);
  W.readBoss(); W.boss.resolve(u.id, 52); W.saveBoss(); a.read(); assert.equal(a.b.emergency('ua'), null); a.save(); c.read(); assert.equal(c.b.emergency('ua'), null);
});

test('근무자가 등록한 포지션이 모두의 지도에 생긴다', () => {
  const W = world(), a = W.join('ua', '가람'); W.readBoss(); W.boss.approve('ua'); W.saveBoss(); a.read(); go(a); a.me().spot = { name: '매표소', lat: 37.001, lng: 127, at: 60 }; a.save(); W.readBoss(); const w = W.boss.find('ua'); assert.equal(w.spot.name, '매표소'); const { post } = W.boss.ownPost('ua', w.spot); W.saveBoss(); W.readBoss(); assert.equal(W.boss.post(W.boss.find('ua').post).name, '매표소');
  a.read(); assert.equal(a.me().post, post.id); assert.equal(a.me().spot, null); assert.equal(a.b.post(post.id).lat, 37.001); a.save(); W.readBoss(); assert.equal(W.boss.find('ua').spot, null); assert.equal(W.boss.find('ua').post, post.id); W.saveBoss(); assert.deepEqual(changes(ownerView(W.boss.state, W.db), W.db), {}); assert.equal(W.boss.ownPost('ua', { name: '정 문', lat: 1, lng: 1, at: 61 }).post.id, W.gate.id);
});

test('근무자가 넣은 장소 이름이 남고, 총괄이 지우면 사라진다', () => {
  const W = world(), s = W.site.id; apply(W.db, { [`marks/${s}/x9`]: { w: 'ua', name: '도예관', lat: 37, lng: 127, at: 1 } }); W.readBoss(); assert.equal(W.boss.state.places[0].by, 'ua'); W.saveBoss(); W.readBoss(); assert.deepEqual(changes(ownerView(W.boss.state, W.db), W.db), {}); W.boss.dropPlace('x9'); W.saveBoss(); assert.equal(W.db.marks[s].x9, undefined); W.readBoss(); assert.equal(W.boss.state.places.length, 0);
});
test('포지션은 사람이 옮겨 가도 이름과 자리가 그대로다', () => { const W = world(), a = W.join('ua', '가람'); W.readBoss(); W.boss.approve('ua'); W.boss.ownPost('ua', { name: '매표소', lat: 37.005, lng: 127, at: 1 }); const p = W.boss.find('ua').post; W.boss.ownPost('ua', { name: '북문', lat: 1, lng: 1, at: 2 }); assert.equal(W.boss.find('ua').post, W.north.id); assert.equal(W.boss.post(p).name, '매표소'); assert.equal(W.boss.post(p).lat, 37.005); assert.equal(W.north.lat, 37.002); });

test('총괄은 이름표만 먼저 받아도 포지션 자리를 잃지 않는다', () => {
  const W = world(), s = W.site.id; W.readBoss(); hydrate(W.boss.state, structuredClone({ lobby: W.db.lobby, map: W.db.map })); assert.equal(W.boss.post(W.gate.id).lat, 37); hydrate(W.boss.state, structuredClone({ lobby: W.db.lobby })); const v = ownerView(W.boss.state, W.db); for (const [p, x] of Object.entries(v)) if (p.includes('/posts/')) assert.ok(x.lat != null, p); W.readBoss(); assert.deepEqual(changes(ownerView(W.boss.state, W.db), W.db), {}); assert.ok(W.db.map[s].posts[W.gate.id].lat);
});

test('총괄이 미리 등록한 사람은 자기 링크로 신청하면 등록한 정보가 채워지고, 허락은 총괄이 하며, 그 링크는 한 번만 쓴다', () => {
  const W = world(), s = W.site.id; assert.ok(W.boss.enroll({ name: '가람', phone: '123', post: W.gate.id }).error); const { entry } = W.boss.enroll({ name: '가람', phone: '01000001234', post: W.north.id }); assert.ok(W.boss.enroll({ name: '가람', phone: '01000001234', post: W.north.id }).error); W.saveBoss(); W.readBoss(); assert.equal(W.boss.state.roster[0].name, '가람'); assert.deepEqual(changes(ownerView(W.boss.state, W.db), W.db), {});
  const ask = (uid, name, key) => apply(W.db, { [`requests/${s}/${uid}`]: { name, phone: '', post: `${W.north.id}~${key}`, at: 1 } }); assert.ok(`${W.north.id}~${entry.id}`.length <= 40); ask('u1', '아무개', entry.id); W.readBoss(); assert.equal(W.boss.admit().length, 1); assert.equal(W.boss.find('u1').status, 'waiting', '저절로 허락하지 않는다(사용자 말, 2026-12-29)'); assert.ok(W.boss.approve('u1')); W.saveBoss(); W.readBoss(); const w = W.boss.find('u1'); assert.equal(w.status, 'invited'); assert.equal(w.name, '아무개', '근무자가 적은 이름이 먼저'); assert.equal(w.phone, '010-0000-1234'); assert.equal(w.post, W.north.id);
  ask('u2', '다른사람', entry.id); ask('u3', '틀린열쇠', 'x'.repeat(18)); W.readBoss(); assert.equal(W.boss.admit().length, 0); assert.equal(W.boss.find('u2').status, 'waiting'); W.boss.state.roster = []; W.saveBoss(); assert.equal(W.db.office[s]?.roster?.[entry.id], undefined);
});
test('여러 명 한꺼번에 읽기', async () => { const { parseCrew } = await import('../lib/staff.js'); const P = [{ id: 'a', name: '정문' }, { id: 'b', name: '주차장 B' }]; assert.deepEqual(parseCrew('김하늘 010-1234-5678 정문\n2. 이바다, 01012345678, 주차장 비\n\n박구름', P, 'a'), [{ name: '김하늘', phone: '010-1234-5678', post: 'a' }, { name: '이바다', phone: '010-1234-5678', post: 'b' }, { name: '박구름', phone: '', post: 'a' }]); });

test('포지션 지우기: 맡은 사람이 있으면 안 되고, 지우면 모두에게서 사라진다', () => { const W = world(), a = W.join('ua', '가람'); W.readBoss(); W.boss.approve('ua'); W.saveBoss(); a.read(); assert.ok(W.boss.dropPost(W.gate.id).error); assert.deepEqual(W.boss.dropPost(W.north.id), {}); W.saveBoss(); W.readBoss(); assert.equal(W.boss.state.posts.length, 1); a.read(); assert.equal(a.b.post(W.north.id), undefined); assert.deepEqual(changes(ownerView(W.boss.state, W.db), W.db), {}); });

test('긴급이면 가장 가까운 순찰 3명에게만 위치가 가고, 해결되면 돌아가라고 한다', () => {
  const W = world(), T = {}; for (const [u, n] of [['r', '가람'], ['p1', '순찰 홍'], ['p2', '순찰 김'], ['p3', '순찰 이'], ['p4', '순찰 박'], ['x', '나래']]) T[u] = W.join(u, n); W.readBoss(); W.boss.approveAll(W.site.id); W.saveBoss(); const at = { r: 0, p1: .004, p2: .001, p3: .002, p4: .003, x: .0001 };
  for (const u in T) { T[u].read(); T[u].b.consent(u, 5); T[u].b.start(u); T[u].b.move(u, { lat: 37 + at[u], lng: 127 }, 6); T[u].save(); } const m = T.r.b.say('r', '상황 발생', 20); T.r.save(); W.readBoss();
  assert.deepEqual(W.boss.dispatch(m.id, 21).map(x => x.w.name), ['순찰 김', '순찰 이', '순찰 박']); assert.equal(W.boss.dispatch(m.id, 22).length, 0); W.saveBoss(); W.readBoss(); assert.equal(W.boss.dispatch(m.id, 23).length, 0); for (const u in T) T[u].read(); assert.equal(T.p2.me().call.spot.lat, 37); assert.equal(T.p2.me().call.for, m.id); assert.equal(T.p1.me().call, null); assert.equal(T.x.me().call, null); assert.deepEqual(changes(ownerView(W.boss.state, W.db), W.db), {});
  assert.equal(W.boss.recall(m.id, 30).length, 3); W.boss.resolve(m.id, 30); W.saveBoss(); T.p2.read(); assert.match(T.p2.me().call.text, /해결/); assert.equal(T.p2.me().call.spot, undefined);
});

test('나갔다가 다시 들어오려면 새로 허락받는다. 기록과 이름은 남는다', () => {
  const W = world(), a = W.join('ua', '가람'), s = W.site.id; W.readBoss(); W.boss.approve('ua'); W.saveBoss(); a.read(); go(a); const m = a.b.say('ua', '생수가 부족해요', 20); a.save(); a.b.end('ua'); a.save(); W.readBoss(); assert.equal(W.boss.find('ua').status, 'done'); W.boss.checkout('ua'); W.saveBoss(); assert.equal(W.db.members[s].ua.state, 'out'); assert.equal(W.db.requests[s].ua, undefined); assert.equal(W.db.live[s].ua, undefined);
  W.readBoss(); assert.equal(W.boss.find('ua').status, 'left'); assert.equal(W.boss.message(m.id).text, '생수가 부족해요'); assert.equal(W.boss.waiting().length, 0); assert.deepEqual(changes(ownerView(W.boss.state, W.db), W.db), {});
  a.read(); assert.equal(a.me().status, 'left'); a.b.consent('ua', 30); assert.equal(a.me().consent, null); assert.deepEqual(workerView(a.b.state, a.me()), {});
  apply(W.db, { [`requests/${s}/ua`]: { name: '가람', phone: '', post: W.gate.id, at: 40 } }); W.readBoss(); assert.equal(W.boss.waiting().length, 1); a.read(); assert.equal(a.me().status, 'waiting'); W.boss.approve('ua'); W.saveBoss(); a.read(); assert.equal(a.me().status, 'invited');
});

test('상황실이 사진을 확인하면 말풍선이 사라지고, 파일 칸에는 남는다', () => {
  const W = world(), a = W.join('ua', '가람'), s = W.site.id; W.readBoss(); W.boss.approve('ua'); W.saveBoss(); a.read(); go(a); const m = a.b.share('ua', { type: 'photo', clip: true, still: 'data:x', url: 'data:x' }, '', 20); a.save(); assert.equal(m.kind, '영상');
  if (!W.db.log?.[s]?.[m.id]) apply(W.db, { [`log/${s}/${m.id}`]: { w: 'ua', text: m.text, at: 20, kind: m.kind, open: true, pic: 'photo' } });
  W.readBoss(); assert.equal(W.boss.files(s).length, 1); assert.equal(W.boss.find('ua').bubble, m.id); assert.equal(W.boss.check(m.id, 30), true); assert.equal(W.boss.check(m.id, 31), false); assert.equal(W.boss.find('ua').bubble, null); W.saveBoss();
  W.readBoss(); assert.equal(W.boss.message(m.id).seen, 30); assert.equal(W.boss.message(m.id).open, false); assert.equal(W.boss.find('ua').bubble, null); assert.equal(W.boss.files(s).length, 1); assert.deepEqual(changes(ownerView(W.boss.state, W.db), W.db), {});
  a.read(); assert.equal(a.me().bubble, null);
});
