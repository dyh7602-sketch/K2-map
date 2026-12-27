import test from 'node:test'; import assert from 'node:assert/strict'; import { answer, script, tint } from '../lib/talkdrill.js';
const crew = [['a', '김하늘', '정문'], ['b', '순찰1 강산', '의무실'], ['c', '한솔', '안내소'], ['d', '정별', '주차장 A'], ['e', '순찰3 미르', '주차장 B']].map(([id, name, post]) => ({ id, name, post }));
test('근무자와 상황실이 번갈아 말하고, 이름과 자리가 들어간다', () => { const l = script(crew); assert.ok(l.length >= 10); assert.ok(l.some(x => x.id === null) && new Set(l.map(x => x.id)).size >= 5); assert.ok(l.every(x => x.text && !/[{}]|undefined/.test(x.text)), JSON.stringify(l)); assert.match(l[1].text, /정문, 수신했습니다. 강산님/); });
test('한 사람뿐이어도 되고, 없으면 비어 있다', () => { assert.ok(script(crew.slice(0, 1)).every(x => !/undefined/.test(x.text))); assert.deepEqual(script([]), []); });
test('목소리가 서로 다르다', () => { assert.notDeepEqual(tint(0), tint(1)); assert.ok(tint(-1).pitch); assert.match(answer(crew[0], 1), /정문/); });
