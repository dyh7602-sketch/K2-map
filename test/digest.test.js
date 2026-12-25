import test from 'node:test'; import assert from 'node:assert/strict'; import { digest, movedIds } from '../lib/digest.js';
const m = (id, min, x) => ({ id, at: min * 6e4, who: '김하늘', post: '정문', ...x });
test('같은 사람과 이어진 말은 한 줄로, 빈 대답은 짧게', () => { const r = digest([m('a', 1, { text: '사람이 너무 많이 몰렸어요' }), m('b', 2, { text: '한 줄로 세워 주세요', tower: true }), m('c', 3, { text: '네 알겠습니다' }), m('d', 4, { text: '사진을 보냈어요', media: 'photo' })]); assert.equal(r.length, 1); assert.match(r[0].text, /^정문 김하늘: .*인파 밀집.* → 상황실 지시: .* → 확인함 \(사진 1장\)$/); assert.deepEqual(r[0].ids, ['a', 'b', 'c', 'd']); });
test('사람이 다르거나 시간이 멀면 나눈다', () => { assert.equal(digest([m('a', 1, { text: '생수가 부족해요' }), m('b', 2, { who: '한솔', text: '이상 없습니다' }), m('c', 40, { text: '생수 왔어요' })]).length, 3); });
test('긴급과 민원은 특이사항으로 먼저 고른다', () => { assert.equal(digest([m('a', 1, { text: '사람이 쓰러졌어요', urgent: true, resolved: true })])[0].special, true); assert.equal(digest([m('a', 1, { text: '손님이 항의해요' })])[0].special, true); assert.equal(digest([m('a', 1, { text: '생수가 부족해요' })])[0].special, false); });
test('영상만 있어도 한 줄', () => { assert.match(digest([m('a', 1, { text: '영상을 보냈어요', media: 'video' })])[0].text, /현장 영상 1건 보고함/); });
test('옮긴 말 번호', () => { assert.deepEqual([...movedIds([{ raw: '대화:a b' }, { raw: '그냥 말' }, {}])], ['a', 'b']); });
test('보통 일과 민원은 줄을 나눈다', () => { const r = digest([m('a', 1, { text: '생수가 부족해요' }), m('b', 2, { text: '손님이 항의해요' }), m('c', 3, { text: '정중히 안내해 주세요', tower: true })]); assert.deepEqual(r.map(x => [x.special, x.ids.join()]), [[false, 'a'], [true, 'b,c']]); });
