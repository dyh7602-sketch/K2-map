import test from 'node:test'; import assert from 'node:assert/strict'; import { story, honest, byAi, idsOf, rawOf } from '../lib/story.js'; import { movedIds } from '../lib/digest.js';
const at = new Date(2026, 11, 26, 14, 5).getTime(), msgs = [{ id: 'a1', at, who: '김하늘', post: '정문', text: '정문에 물이 새서 바닥이 미끄러워요' }, { id: 'a2', at: at + 6e4, who: '김하늘', tower: true, text: '라바콘 2개 세우고 닦아 주세요' }, { id: 'a3', at: at + 12e4, who: '김하늘', post: '정문', text: '다 닦고 정리했습니다' }, { id: 'a4', at: at + 13e4, who: '이바다', post: '주차장', text: '점심 뭐 먹어요' }, { id: 'a5', at: at + 14e4, who: '이바다', post: '주차장', text: '차단기가 고장 났어요' }];
const say = (out, see) => ({ via: async (rule, t) => { see?.(t, rule); return JSON.stringify(out); } }), names = ['김하늘', '이바다'];
test('이어진 말을 무슨 일·한 일·결과로 묶고 잡담은 뺀다', async () => {
  let sent = ''; const r = await story(say({ items: [{ from: [1, 2, 3], re: '', what: '정문 바닥에 물이 새어 미끄러움', did: '〔1〕님이 라바콘 2개를 세우고 닦음', end: '정리 완료함', special: true }, { from: [5], what: '주차장 차단기 고장 남', did: '', end: '수리 완료함', special: true }], skip: [4] }, t => { sent = t; }), msgs, [], { names });
  assert.ok(!/김하늘|이바다/.test(sent), '이름은 가리고 보낸다'); assert.match(sent, /14시 05분/);
  assert.equal(r.items[0].text, '정문 바닥에 물이 새어 미끄러움. 김하늘님이 라바콘 2개를 세우고 닦음. 정리 완료함'); assert.deepEqual(r.items[0].ids, ['a1', 'a2', 'a3']); assert.equal(r.items[0].special, true); assert.deepEqual(r.skip, ['a4']);
  assert.equal(r.items[1].text, '주차장 차단기 고장 남', '해결됐다는 말이 없으면 결과를 쓰지 않는다');
});
test('지어낸 숫자·사람·엉뚱한 말은 버린다', async () => {
  const one = x => story(say({ items: [{ from: [1], ...x }] }), msgs, [], { names }).then(r => r.items.length);
  assert.equal(await one({ what: '정문 바닥 물이 새어 3명 다침' }), 0); assert.equal(await one({ what: '〔2〕님이 정문 바닥 물이 새는 것을 알림' }), 0); assert.equal(await one({ what: '공연 시작 지연' }), 0); assert.equal(await one({ what: '' }), 0); assert.equal(await one({ what: '정문 바닥에 물이 샘' }), 1);
  assert.deepEqual(await story(say({ items: 'x', skip: 'y' }), msgs), { items: [], skip: [] }); assert.ok(!honest('정문에 물', ['정문\n에 물이']));
});
test('이미 적은 일에 이어서 결과를 붙인다', async () => {
  let sent = ''; const r = await story(say({ items: [{ from: [1], re: 'A', what: '주차장 차단기 고장 남', did: '기사님이 고침', end: '정상 작동됨', special: true }] }, t => { sent = t; }), [{ id: 'b1', at, who: '이바다', post: '주차장', text: '기사님이 차단기 고쳤어요. 정상 작동 됩니다' }], [{ id: 's-a5', text: '주차장 차단기 고장 남' }], { names });
  assert.match(sent, /이미 적은 일:\nA\. 주차장 차단기/); assert.equal(r.items[0].re, 's-a5'); assert.equal(r.items[0].text, '주차장 차단기 고장 남. 기사님이 고침. 정상 작동됨');
});
test('기록 표시', () => { const r = { raw: rawOf(['a', 'b', 'a']) }; assert.ok(byAi(r)); assert.deepEqual(idsOf(r), ['a', 'b']); assert.ok(movedIds([r]).has('b')); assert.ok(!byAi({ raw: '대화:a' })); assert.ok(!byAi({ raw: '물이 샘' })); });
