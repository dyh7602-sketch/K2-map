import test from 'node:test'; import assert from 'node:assert/strict';
import { neat } from '../lib/neat.js'; import { formal } from '../lib/journal.js'; import { clearUp } from '../lib/sense.js';
const say = t => formal(neat(clearUp(t).text));
test('잘못 들린 낱말을 앞뒤 말을 보고 고친다', () => { for (const [a, b] of [['출입 통지하고 있습니다', '출입 통제하고 있음'], ['비상금 앞에 짐이 쌓여 있어요', '비상구 앞에 짐이 쌓여 있음'], ['소화제 점검 완료했습니다', '소화기 점검 완료함'], ['미화가 있어서 부모한테 인개했어요', '미아가 있어서 부모에게 인계함'], ['관람객 한 분이 너머져서 의무실로 모셨어요', '관람객 한 분이 넘어져서 의무실로 모셨음'], ['팬스 쓰러져서 새웠습니다', '펜스 쓰러져서 세웠음']]) assert.equal(say(a), b); });
test('앞뒤가 안 맞으면 그대로 둔다', () => { for (const [a, b] of [['비상금 삼만 원을 냈어요', '비상금 삼만 원을 냈음'], ['의무실에서 소화제를 줬어요', '의무실에서 소화제를 줬음'], ['경고 방송했어요', '경고 방송함'], ['통지서를 받았어요', '통지서를 받았음'], ['이건 정문이 아니고 후문이에요', '이건 정문이 아니고 후문임']]) assert.equal(say(a), b); });
test('말하다 고친 것은 고친 말만', () => { assert.equal(say('근무자 두 명 아니 세 명 배치했습니다'), '근무자 세 명 배치함'); assert.equal(say('동문 아니 서문에서 차량 통제했어요'), '서문에서 차량 통제함'); assert.equal(say('무대 아니 무대 뒤에서 봤어요'), '무대 아니 무대 뒤에서 봤음'); });
test('군말을 빼고 문장을 나눈다', () => assert.equal(say('음 그 후문 쪽에 사람이 너무 많아가지고 줄을 좀 새웠어요 그래가지고 지금은 괜찮아요'), '후문 쪽에 인파가 몰려서 줄을 세웠음. 이에 따라 지금은 이상 없음'));
test('숫자와 금지하는 말은 바뀌지 않는다', () => { for (const t of ['3번 게이트에 20명 배치', '정문은 열지 마세요', '안되면 연락 주세요']) { const n = neat(t); assert.equal((n.match(/\d+/g) ?? []).join(), (t.match(/\d+/g) ?? []).join()); } assert.match(neat('정문은 열지 마세요'), /열지 마세요/); assert.equal(neat('안되면 말하세요'), '안 되면 말하세요'); });
