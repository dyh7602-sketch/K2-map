import test from 'node:test'; import assert from 'node:assert/strict';
import { bothFor, isMenu, nextMenu, spreadMenu, talkFor } from '../lib/menu.js';
test('1·2번 오가기: 관리자가 준 사람만 오갈 수 있다', () => {
  assert.ok(isMenu('both')); assert.ok(bothFor({ menu: 'both' })); assert.ok(!bothFor({ menu: 'talk' })); assert.ok(!bothFor({})); assert.ok(!bothFor(null));
  assert.equal(talkFor({ menu: 'both' }, { menu: 'talk' }), false); /* 행사장이 무전만이어도 그 사람이 먼저 */
});
test('메뉴 바꾸기는 셋을 차례로 돈다', () => { let v = 'all'; const got = []; for (let i = 0; i < 3; i++) got.push(v = nextMenu(v)); assert.deepEqual(got, ['both', 'talk', 'all']); });
test('행사장에 퍼뜨리는 값은 그대로다', () => { const l = [{ id: 1, menu: 'talk' }, { id: 2 }]; assert.ok(spreadMenu(l)); assert.equal(l[1].menu, 'talk'); });
