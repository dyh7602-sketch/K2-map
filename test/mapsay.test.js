import test from 'node:test'; import assert from 'node:assert/strict'; import { command } from '../lib/command.js';
const C = { role: 'owner', site: { id: 's', name: '이천 축제장' }, sites: [{ id: 's', name: '이천 축제장' }, { id: 'z', name: '잠실야구장' }], posts: [{ id: 'g', name: '정문' }], workers: [{ id: 'a', name: '가람', post: 'g' }] };
const d = (t, role = 'owner') => { const r = command(t, { ...C, role }); return !r ? null : r.do === 'placeMap' ? `${r.make ? '만들기' : r.me ? '나' : '보기'}:${r.q}` : r.do; };
test('어디든 말하면 그곳 지도를 보여 준다', () => {
  for (const [t, v] of Object.entries({ '올림픽공원 지도 보여줘': '보기:올림픽공원', '부산 벡스코로 지도 옮겨줘': '보기:부산 벡스코', '강남역 지도 열어 줘': '보기:강남역', '온 AI야 서울숲 지도 좀 보여줘': '보기:서울숲', '잠실 테니스장으로 가줘': '보기:잠실 테니스장', '이천 예스파크 지도로 가줘': '보기:이천 예스파크', '지도 보여줘': '보기:', '여기 지도 보여줘': '나:' })) { assert.equal(d(t), v, t); assert.equal(d(t, 'worker'), v, t); }
  assert.equal(d('코엑스 지도 만들어줘'), '만들기:코엑스'); assert.equal(d('코엑스 지도 띄워줘'), '보기:코엑스');
});
test('다른 뜻은 그대로다', () => { for (const [t, v] of Object.entries({ '잠실야구장 지도 보여줘': 'goSite', '정문 지도 보여줘': 'seePost', '가람 지도에서 보여줘': 'see', '내 위치랑 근무자들 주변으로 지도 만들어 줘': 'makeMap', '근무자들 주변으로 지도 만들어 줘': 'makeMap', '3D 지도 보여줘': 'solid', '전체 지도 보여줘': 'whole', '도면 보여줘': null, '화장실 지도 보여줘': null, '업무 일지 보여줘': 'open' })) assert.equal(d(t), v, t); assert.equal(d('가람 지도에서 보여줘', 'worker'), null); });
