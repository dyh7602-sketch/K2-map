import test from 'node:test'; import assert from 'node:assert/strict'; import { fix, best } from '../lib/hear.js'; import { topic, trim, lookUp } from '../lib/wiki.js';
const N = ['김하늘', '이바다', '순찰1 강산', '정문', '중앙 무대', '매표소 앞'], f = s => fix(s, N).text;
test('잘못 들린 말을 앞뒤와 현장 말로 바로잡는다', () => { assert.equal(f('소와기 위치 알려 주세요'), '소화기 위치 알려 주세요'); assert.equal(f('김하눌님 정믄으로 와 주세요'), '김하늘님 정문으로 와 주세요'); assert.equal(f('화장 실 교대 부탁해요'), '화장실 교대 부탁해요'); assert.equal(f('어 음 생수가 부족해요'), '생수가 부족해요'); assert.equal(f('비상꾸 앞에 사람이 많아요'), '비상구 앞에 사람이 많아요'); assert.equal(f('부상짜가 있어요'), '부상자가 있어요'); assert.equal(f('정문 정문에 사람 많아요'), '정문 정문에 사람 많아요'); });
test('맞는 말은 건드리지 않는다', () => { for (const s of ['정말 사람이 많아요', '주문한 물건이 왔어요', '우리 자리로 갈게요', '못 들어가게 막아 주세요', '안 다쳤어요', '전문 요원이 필요해요', '방문객이 기다려요', '지금 이상 없습니다', '물이 두 상자 필요해요', '강사님이 도착했어요', '바다가 보여요', '3시에 점심 먹을게요', '사람이 쓰러졌어요', '불이 났어요']) assert.equal(f(s), s); });
test('후보 가운데 현장 말이 든 것을 고른다', () => { assert.equal(best([{ transcript: '정물 앞으로', confidence: .8 }, { transcript: '정문 앞으로', confidence: .7 }], N), '정문 앞으로'); assert.equal(best([{ transcript: '안녕하세요', confidence: .9 }, { transcript: '안녕하세오', confidence: .5 }], N), '안녕하세요'); });
test('상식 물음', async () => { assert.equal(topic('세종대왕이 누구야?'), '세종대왕'); assert.equal(topic('블랙홀에 대해 알려줘'), '블랙홀'); assert.equal(topic('이거 뭐야?'), null); assert.equal(topic('정문으로 가 주세요'), null); assert.equal(trim('세종(世宗, 1397년)은 조선의 왕이다. 한글을 만들었다. 그는 왕이다. 넷째 문장이다.'), '세종은 조선의 왕이다. 한글을 만들었다. 그는 왕이다.'); const get = async u => ({ ok: true, json: async () => ({ query: { pages: u.includes('titles') ? [{ title: '배', extract: '여러 뜻', pageprops: { disambiguation: '' } }] : [{ title: '배 (과일)', extract: '배는 과일이다.', index: 1 }] } }) }); assert.equal((await lookUp('배', get)).title, '배 (과일)'); });

test('무전 말: 송신과 CP를 바로 적는다', async () => {
  const { radio, fix, best } = await import('../lib/hear.js');
  for (const [a, b] of [['통신 했습니다', '송신 했습니다'], ['통신했는데 못 들었어요', '송신했는데 못 들었어요'], ['통신 바랍니다', '송신 바랍니다'], ['시피로 와 주세요', 'CP로 와 주세요'], ['씨피에서 대기', 'CP에서 대기'], ['여기는 cp 입니다', '여기는 CP 입니다'], ['C P 나와라', 'CP 나와라'], ['10kg 나와라', 'CP 나와라'], ['10kg로 와 주세요', 'CP로 와 주세요'], ['10kg 앞에 사람이 많아요', 'CP 앞에 사람이 많아요']]) assert.equal(radio(a), b);
  for (const t of ['통신 상태가 안 좋아요', '통신이 끊겼어요', '10kg짜리 두 개', '쌀 10kg 주세요', '110kg에서 멈춤', '10kg까지 들 수 있어요', '레시피로 만들어요', '시피유 고장', '다시 피로해요', '십 분 뒤에 가요']) assert.equal(radio(t), t);
  assert.equal(fix('시피로 와 주세요').text, 'CP로 와 주세요');
  assert.equal(best([{ transcript: '통신 불가', confidence: .9 }, { transcript: '송신 불가', confidence: .7 }]), '송신 불가');
});
