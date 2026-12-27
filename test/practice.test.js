import test from 'node:test'; import assert from 'node:assert/strict'; import { TOWER, WORKER, lines, who } from '../lib/practice.js'; import { classify } from '../lib/staff.js';
const crew = [['a', '이바다', '중앙 무대'], ['b', '박구름', '판매 구역'], ['c', '한솔', '안내소'], ['d', '순찰1 강산', '의무실'], ['e', '순찰2 들찬', '정문']].map(([id, name, post]) => ({ id, name, post }));
test('무전에 이름과 자리가 들어간다', () => { for (const s of [...WORKER, ...TOWER]) for (const l of [...lines(s.say, crew), ...lines(s.after, crew)]) assert.ok(l.text && !/[{}]|undefined|순찰\d/.test(l.text), l.text); });
test('동료 긴급 말고는 연습 무전이 진짜 긴급을 울리지 않는다', () => { for (const s of [...WORKER, ...TOWER]) for (const l of [...lines(s.say, crew), ...lines(s.after, crew)]) if (l.id && !(s.id === 'near' && /^긴급/.test(l.text))) assert.equal(classify(l.text).urgent, false, l.text); });
test('순찰이 없어도, 한 사람뿐이어도 된다', () => { assert.equal(who('r3', crew.slice(0, 1)).id, 'a'); assert.equal(who('t', crew), null); assert.deepEqual(lines(TOWER[0].say, []), []); });
test('모든 단계에 할 일이 있다', () => { for (const s of [...WORKER, ...TOWER]) { assert.ok(s.title && s.tell && s.wait); if (s.wait === 'ok') assert.ok(s.ok); else assert.ok(s.glow?.length, s.id); } });
