import test from 'node:test'; import assert from 'node:assert/strict'; import { asksLinked } from '../lib/ai.js';
test('AI가 연결됐는지 묻는 말(잘못 들은 말까지)', () => { for (const q of ['지금 AI 재미나게 연결돼 있냐', '지금 AI 제미나이 연결돼 있어?', '재미나이 연결됐어', '제미나이 연결된 거 맞아?', '온이야 너 지금 제미나이랑 연결되어 있니', 'AI 켜져 있어?', '에이아이 연결 상태 확인', '재미나게 제대로 연결됐는지 확인해 봐', '제미나 연결 안 돼 있어?', '구글 AI 작동되고 있나요']) assert.ok(asksLinked(q), q); });
test('다른 말은 아니다', () => { for (const q of ['AI 연결해 줘', 'AI 어떻게 연결해?', '공연 안전 대책 알려줘', '재미나게 놀아요', '무대 전기 연결됐어?', '제미나이 꺼줘', '블루투스 연결됐어?', '행사장 재미나게 꾸며졌어?']) assert.ok(!asksLinked(q), q); });
