import test from 'node:test';
import assert from 'node:assert/strict';
import { newKey, lockKey, openKey, siteKey, sealer, units, bizNumber, weakPass, b64 } from '../lib/seal.js';
test('비밀번호로 회사 열쇠를 잠그고 연다', async () => { const k = newKey(), l = await lockKey(k, '행사장2026안전'); assert.deepEqual(await openKey(l, '행사장2026안전'), k); assert.equal(await openKey(l, '행사장2026안젼'), null); assert.ok(!JSON.stringify(l).includes(b64(k))); });
test('잠근 자료에는 내용이 보이지 않고, 열쇠가 있어야 열린다', async () => {
  const k = await siteKey(newKey(), 's1'), A = sealer(), B = sealer(), X = sealer(); await A.add('s1', k); await B.add('s1', k); await X.add('s1', await siteKey(newKey(), 's1'));
  const v = { status: 'placed', consent: 1, seen: 2, pos: { lat: 37.5, lng: 127 }, bubble: { text: '물이 없어요' } }, out = await A.lock('live/s1/u', v), raw = JSON.stringify(out); assert.deepEqual(Object.keys(out).sort(), ['consent', 'e', 'seen', 'status']); assert.ok(!raw.includes('물이') && !raw.includes('127'));
  assert.deepEqual(A.quick({ u: out }), [{ u: v }]); assert.equal(B.quick({ u: out }), null); assert.deepEqual(await B.open('live/s1', { u: out }), { u: v }); assert.deepEqual(B.quick({ u: out }), [{ u: v }]); assert.deepEqual(await X.open('live/s1', { u: out }), { u: { status: 'placed', consent: 1, seen: 2, sealed: true } });
  assert.equal((await sealer().open('live/s1/u', out)).sealed, true); assert.equal((await B.open('live/s1/other', out)).sealed ?? null, null); // 이미 연 것은 기억한다
  const C2 = sealer(); await C2.add('s1', k); assert.equal((await C2.open('live/s1/other', out)).sealed, true); // 다른 사람 자리로 옮겨 놓으면 열리지 않는다
  assert.equal(await A.lock('read/s1/n/u', 5), 5); assert.deepEqual(await A.lock('live/main/u', v), v); assert.equal(await A.lock('live/s1/u', null), null); const p = await A.lock('map/s1/plan', 'data:image'); assert.ok(p.startsWith('e1.')); assert.equal(await B.open('map/s1/plan', p), 'data:image');
});
test('잠그는 단위', () => { assert.deepEqual(units('to', 's', { u: { call: { id: 1 }, notices: { n: { text: 'a' } }, cleared: 'm' } }).map(x => x[0]), ['to/s/u/call', 'to/s/u/notices/n', 'to/s/u/cleared']); assert.deepEqual(units('map', 's', { info: { name: 'a' }, plan: 'x', posts: { p: { name: 'b' } } }).map(x => x[0]), ['map/s/info', 'map/s/plan', 'map/s/posts/p']); assert.deepEqual(units('office', 's', { roster: { r: { name: 'c' } } }).map(x => x[0]), ['office/s/roster/r']); });
test('사업자등록번호와 비밀번호', () => { assert.equal(bizNumber('123-45-67890'), null); assert.equal(bizNumber('123-45-67891'), '1234567891'); assert.equal(bizNumber('12345'), null); assert.ok(weakPass('1234')); assert.ok(weakPass('12345678')); assert.equal(weakPass('safe2026행사'), null); });

test('저장소를 거치는 실시간 영상: 잠그고 열어도 그대로, 길이는 규칙(6만 자) 안쪽', async () => {
  const s = sealer(), t = sealer(), key = newKey(); await s.add('s1', key); await t.add('s1', key);
  const one = JSON.stringify({ n: 1, img: 'data:image/jpeg;base64,' + 'A'.repeat(35970) }), path = 'cast/s1/u1/ans/r1', locked = await s.lock(path, one);
  assert.ok(locked.length < 60000 && !locked.includes('jpeg')); assert.equal(await t.open(path, locked), one); assert.equal(t.quick(locked), null); // 기억해 두지 않는다
});
