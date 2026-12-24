import test from 'node:test'; import assert from 'node:assert/strict';
import { command } from '../lib/command.js'; import { answer, turnText } from '../lib/ask.js'; import { beat, slots, reliefAt, turnOf, table, shiftAsked } from '../lib/shift.js';
import { createBoard, solvedText, classify, calledIn } from '../lib/staff.js'; import { crewRows } from '../lib/crewfile.js'; import { ownerView, workerView, hydrate } from '../lib/sync.js'; import { GUIDE, CHECKS } from '../lib/guide.js';
const posts = [['g', '정문'], ['i', '안내소'], ['b', '주차장 B']].map(([id, name], i) => ({ id, name, site: 'main', lat: 37 + i / 1000, lng: 127 })), sites = [{ id: 'main', name: '이천 도자기 축제 행사장' }, { id: 's1', name: '부산 행사장' }], workers = ['김하늘', '정별', '이바다'].map((name, i) => ({ id: `w${i}`, name }));
const own = t => command(t, { role: 'owner', posts, sites, workers, soon: ['홍길동'] }), work = t => command(t, { role: 'worker', posts, sites, workers });
test('말로 시키기: 지금 자리 등록', () => { for (const [t, n] of [['지금 있는 내 장소 정문이라고 표시해줘', '정문'], ['지금 있는 내 위치를 후문으로 등록해줘', '후문'], ['여기를 매표소로 등록해 줘', '매표소'], ['내 위치 포지션 통로 등록해줘', '통로']]) { assert.deepEqual([own(t).do, own(t).name], ['here', n]); assert.equal(work(t).name, n); } });
test('말로 시키기: 행사장, 지시, 시간', () => {
  assert.equal(own('이천 도자기 행사장으로 연결해줘').site.id, 'main'); assert.deepEqual(own('킨텍스 5홀 행사장 등록해줘'), { do: 'newSite', q: '킨텍스 5홀' }); assert.equal(own('행사장 등록해줘').q, '');
  assert.equal(own('정별에게 물 두 병 가져다 달라고 전해줘').text, '물 두 병 가져다 주세요'); assert.equal(own('전체에게 12시에 교대합니다라고 전해줘').do, 'all'); assert.equal(own('정별 주차장 B로 보내줘').post.id, 'b'); assert.equal(own('근무 시작 오후 2시 반으로 해줘').hm, '14:30'); assert.equal(own('정문을 남문으로 바꿔줘').name, '남문');
});
test('묻는 말은 시킨 것으로 보지 않는다', () => { for (const t of ['포지션 등록하려면 어떻게 해야 돼?', '정별 어디 있어?', '비상구 어디야', '내보내기는 어디 있어?']) assert.equal(own(t), null); assert.equal(work('포지션 등록 어떻게 해?'), null); });
test('해결했다는 말은 새 긴급이 아니다', () => { for (const t of ['해결했음', '긴급 해제해줘', '상황 해결했습니다', '긴급 상황 종료']) { assert.equal(solvedText(t), true, t); assert.equal(classify(t).urgent, false, t); } for (const t of ['아직 해결 안 됐어요', '해결해 주세요', '상황 발생', '긴급 해제는 어떻게 해']) assert.equal(solvedText(t), false, t); assert.equal(classify('긴급 상황입니다').urgent, true); });
test('여러 번 누른 긴급이 근무자 휴대폰에서도 모두 풀린다', () => {
  const b = createBoard({ event: 'E', posts: posts.map(p => ({ ...p })) }), S = b.state, { worker: w } = b.add({ name: '가온', phone: '', post: 'g' }, 'u1'); b.consent(w.id, 1); b.start(w.id); const m1 = b.say(w.id, '상황 발생', 10, true), m2 = b.say(w.id, '빨리요 긴급', 20, true); assert.equal(b.urgentsOf(w.id).length, 2); for (const u of b.urgentsOf(w.id)) b.resolve(u.id, 30); assert.equal(b.emergency(), null);
  const tree = {}; for (const [k, v] of Object.entries(ownerView(S, tree))) { const p = k.split('/'), last = p.pop(); let t = tree; for (const x of p) t = t[x] ??= {}; if (v !== null) t[last] = v; }
  const c = createBoard({ event: '', posts: [] }), M = c.state; hydrate(M, tree, { self: 'u1' }); M.log.push({ ...m1, resolved: false, urgent: true }, { ...m2, resolved: false, urgent: true }); hydrate(M, tree, { self: 'u1' }); assert.ok(M.log.filter(x => x.urgent).every(x => x.resolved));
});
test('교대: 두 자리 세 명, 1시간 근무 30분 휴식', () => {
  const T0 = Date.UTC(2026, 0, 1), g = { posts: ['g', 'i'], people: ['A', 'B', 'C'], work: 60, mode: 'push', from: T0 }; assert.deepEqual(beat(g), { step: 30, rest: 30 }); assert.equal(beat({ ...g, people: ['A', 'B'] }).error !== undefined, true);
  assert.deepEqual(slots(g, 1), { at: [2, 0], idle: [1] }); assert.deepEqual(reliefAt(g, 'g', T0), { now: 'A', next: 'C', at: T0 + 18e5 }); assert.deepEqual(turnOf(g, 'C', T0), { post: null, at: T0 + 18e5, by: null, to: 'g', who: 'A' });
  for (const mode of ['push', 'swap']) { const run = {}; for (let k = 0; k < 24; k++) { const s = slots({ ...g, mode }, k); assert.equal(new Set([...s.at, ...s.idle]).size, 3); for (const p of [0, 1, 2]) (run[p] ??= []).push(s.at.includes(p) ? 1 : 0); } for (const r of Object.values(run)) assert.match(r.join('').slice(3), /^(1{0,2})(0|011)*(0?1{0,2})$/); }
  assert.equal(table(g, T0, 3).length, 3); assert.match(turnText(g, 'A', T0 + 6e5, x => x), /B|C/);
  const q = shiftAsked('안내소 정문에 김하늘 정별 이바다, 두 시간 근무 30분 휴식', posts, workers.map(w => w.name)); assert.deepEqual([q.posts, q.people, q.work, q.rest], [['i', 'g'], ['김하늘', '정별', '이바다'], 120, 30]);
});
test('교대 시간표와 파일의 교대자', () => {
  const at = h => new Date(2026, 0, 1, h).getTime(), g = { rows: [{ post: 'g', name: 'A', from: '09:00', to: '13:00' }, { post: 'g', name: 'B', from: '13:00', to: '18:00' }] }; assert.deepEqual(reliefAt(g, 'g', at(10)), { now: 'A', next: 'B', at: at(13) }); assert.equal(turnOf(g, 'A', at(10)).by, 'B'); assert.equal(turnOf(g, 'B', at(10)).post, null);
  assert.deepEqual(crewRows([[['포지션', '이름', '전화번호', '근무시간', '교대자'], ['정문', '김하늘', '010-1111-2222', '09:00~13:00', '이바다']]]), [{ post: '정문', name: '김하늘', phone: '010-1111-2222', relief: '이바다', from: '09:00', to: '13:00' }]);
});
test('물어보기: 교대, 안전, 사용법, 가까운 곳', () => {
  const now = Date.now(), shifts = [{ posts: ['g', 'i'], people: ['김하늘', '정별', '이바다'], work: 60, mode: 'push', from: now - 12e5 }], c = { role: 'worker', site: sites[0], posts, places: [], me: { name: '김하늘' }, post: posts[0], shifts, now, near: k => k === 'toilets' ? [{ name: '공중화장실', lat: 37, lng: 127, meters: 120 }] : [] };
  assert.match(answer('내 다음 교대 언제 와?', c).text, /이바다님이 .*10분 뒤/); assert.match(answer('사람이 쓰러졌어', c).text, /119/); assert.equal(answer('사람이 쓰러졌어', c).sos, true); assert.match(answer('포지션 등록하려면 어떻게 해야 돼?', c).text, /길게/); assert.match(answer('가까운 화장실 어디야?', c).text, /120m/); assert.match(answer('긴급은 언제 눌러?', c).text, /\[긴급\]/); assert.match(answer('영상이 안 이어지면 어떻게 해?', { ...c, role: 'owner' }).text, /영상/); assert.equal(answer('ㅁㄴㅇㄹ', c), null);
});
test('무전: 이름을 부르면 모두에게', () => {
  assert.equal(calledIn('이바다님, 어디세요', workers, posts).worker.id, 'w2'); assert.ok(calledIn('모두 들으세요', workers)); assert.ok(calledIn('안내소 나와라', workers, posts).post); assert.equal(calledIn('정문에 사람이 많아요', workers, posts), null);
  const b = createBoard({ event: 'E', posts: posts.map(p => ({ ...p })) }), ids = ['가온', '나리', '다온'].map((name, i) => { const { worker: w } = b.add({ name, phone: '', post: 'g' }, `u${i}`); b.consent(w.id, 1); b.start(w.id); return w.id; }); b.rest(ids[2]); const m = b.say(ids[0], '나리님 와 주세요', 5); assert.deepEqual(b.radio(m.id, 6).map(w => w.id), [ids[1]]); assert.equal(b.find(ids[1]).radio.name, '정문 가온');
});
test('저장소로 오가는 교대표와 무전', () => {
  const b = createBoard({ event: 'E', posts: posts.map(p => ({ ...p })) }), S = b.state; for (const [i, name] of ['A', 'B', 'C', 'D'].entries()) { const { worker: w } = b.add({ name, phone: '', post: 'g' }, `u${i}`); b.consent(w.id, 1); b.start(w.id); } S.shifts = [{ id: 't', site: 'main', posts: ['g', 'i'], people: ['A', 'B', 'C'], work: 60, mode: 'push', from: 5 }]; const v = ownerView(S, {}); assert.ok(v['to/main/u0/shift']); assert.equal(v['to/main/u3/shift'], null); assert.equal(v['map/main/posts/i'].vacant, true); assert.equal(v['map/main/posts/g'].vacant, null);
  const O = createBoard({ event: '', posts: [] }).state; hydrate(O, { map: { main: { info: { name: 'E', kind: 'outdoor', lay: '{"lat":1,"lng":2,"wide":3,"turn":0}' }, posts: {} } }, office: { main: { shift: v['office/main/shift'] } }, members: { main: { u0: { name: 'A', post: 'g', state: 'ok' } } }, log: { main: { m: { w: 'u0', text: '모두 들어요', at: 3, kind: '무전교대', open: true } } } }); assert.equal(O.shifts[0].work, 60); assert.equal(O.sites[0].lay ? O.sites[0].lay.wide : O.sites.find(x => x.lay).lay.wide, 3); assert.equal(O.log[0].kind, '교대'); assert.equal(O.log[0].radio, true);
});
test('설명서와 시험표', () => { assert.ok(GUIDE.flatMap(g => g[1]).length > 120); const names = GUIDE.flatMap(g => g[1].map(x => x[0])); assert.equal(new Set(names).size, names.length); assert.ok(CHECKS.flatMap(c => c[2]).every(x => x.length === 3)); });
test('총괄이 근무자를 물으면 위치, 하는 일, 휴게 시간', () => {
  const now = Date.now(), c = { role: 'owner', site: sites[0], posts, now, shifts: [{ posts: ['g', 'i'], people: ['김하늘', '정별', '이바다'], work: 60, mode: 'push', from: now - 12e5 }], workers: [{ name: '이바다', post: 'b', status: 'placed', pos: { lat: posts[2].lat, lng: 127 }, info: { awake: true, last: '물이 부족해요', told: '문 앞을 봐 주세요' } }, { name: '순찰1 강산', post: 'g', status: 'moving', pos: { lat: 37.01, lng: 127 }, order: { to: 'i', departed: 1 }, info: { awake: true } }] };
  assert.match(answer('이바다 지금 근무지 위치가 어디야?', c).text, /주차장 B.*그 자리에/); assert.match(answer('이바다 지금 휴게 시간 얼마나 남았어?', c).text, /10분 남았어요/); assert.match(answer('이바다 지금 무슨 일 하고 있어?', c).text, /문 앞을 봐 주세요.*물이 부족해요/); assert.match(answer('강산 뭐 하고 있어', c).text, /안내소.*이동하고 있어요/); assert.match(answer('지금 쉬는 사람 누구야?', c).text, /1명.*이바다/); assert.match(answer('각 근무자 위치 알려줘', c).text, /2명.*이바다: 주차장 B/); assert.equal(own('이바다 위치 알려줘'), null); assert.equal(own('각 근무자 위치 알려줘'), null);
});
import { platesIn, carsSaid } from '../lib/cars.js'; import { findDoc, docText, mask } from '../lib/docs.js';
test('차량 번호를 부르면 올리고, 들어왔다고 하면 지운다', () => {
  assert.deepEqual(platesIn('VIP 차량 12가 3456, 123나7890 그리고 5555번 들어올 거야 010-1234-5678'), ['12가 3456', '123나 7890', '5555']); assert.deepEqual(platesIn('삼사오육 들어왔어요'), ['3456']); assert.deepEqual(platesIn('2026년 1000명 1500원'), []);
  const r = own('주차장 B로 VIP 차량 12가 3456, 34나 7890 번호 들어올 거야'); assert.equal(r.do, 'cars'); assert.deepEqual([r.plates, r.label, r.posts.map(p => p.id)], [['12가 3456', '34나 7890'], 'VIP', ['b']]);
  const cars = [{ id: '1', plate: '12가 3456', in: null }, { id: '2', plate: '34나 7890', in: null }]; assert.deepEqual(carsSaid('3456 들어왔어요', cars).map(c => c.id), ['1']); assert.deepEqual(carsSaid('3456 번 차 어디', cars), []); assert.equal(command('7890 입차했습니다', { role: 'worker', posts, sites, workers, cars }).do, 'carIn');
});
test('자리마다 할 일과 서류', async () => {
  const text = '1. 행사 개요\n행사 기간: 4월 25일부터 5월 5일까지\n2. 비상 대피 계획\n관람객은 제2주차장 옆 잔디광장으로 대피한다.\n안내 방송 후 5분 안에 대피를 끝낸다.\n3. 정문 근무자 임무\n정문 근무자는 입장객 수를 30분마다 상황실에 보고한다.\n4. 반입 금지 물품\n주류, 풍선, 드론은 들여올 수 없다.', docs = [{ name: '안전계획서', text }], c = { role: 'worker', site: sites[0], posts, places: [], post: posts[0], docs };
  assert.match(answer('비상 대피 어디로 해?', c).text, /잔디광장/); assert.match(answer('드론 들여와도 돼?', c).text, /들여올 수 없다/); const d = answer('내가 해야 할 일이 뭐야?', c).text; assert.match(d, /정문에서 보통 하는 일/); assert.match(d, /30분마다/); assert.match(answer('주차장에서는 뭘 주의해야 돼? 주의사항', { ...c, docs: [] }).text, /소방차 길/); assert.equal(findDoc('점심 메뉴 뭐야', docs), null);
  assert.equal(mask('담당 010-1234-5678, 119'), '담당 (휴대전화 가림), 119'); assert.match((await docText(new TextEncoder().encode('가\n\n나  다'), 'a.txt')).text, /^가\n나 다$/);
});
test('차량과 서류가 저장소로 오간다', () => {
  const b = createBoard({ event: 'E', posts: posts.map(p => ({ ...p })) }), S = b.state; const { worker: w } = b.add({ name: 'A', phone: '', post: 'b' }, 'u0'); b.consent(w.id, 1); b.start(w.id); S.cars = [{ id: 'c1', site: 'main', post: 'b', plate: '12가 3456', at: 1, in: null }, { id: 'c2', site: 'main', post: 'g', plate: '1111', at: 1, in: null }]; S.docs = [{ id: 'd1', site: 'main', open: true, name: 'x', text: 't', at: 1 }, { id: 'd2', site: 'main', open: false, name: 'y', text: 't', at: 1 }];
  const v = ownerView(S, {}); assert.equal(JSON.parse(v['to/main/u0/cars']).length, 1); assert.ok(v['map/main/docs/d1']); assert.ok(v['office/main/docs/d2']); assert.equal(v['map/main/docs/d2'], undefined);
  const O = createBoard({ event: '', posts: [] }).state; hydrate(O, { map: { main: { info: { name: 'E', kind: 'outdoor' }, docs: { d1: v['map/main/docs/d1'] } } }, office: { main: { cars: v['office/main/cars'], docs: { d2: v['office/main/docs/d2'] } } } }); assert.deepEqual(O.docs.map(d => d.open), [true, false]); assert.equal(O.cars.length, 2);
});
import { hush, isClip } from '../lib/voice.js';
test('진짜 목소리: 조용해지면 멈추고, 목소리 파일만 튼다', () => { const h = hush(); assert.equal(h(.1, 0), null); assert.equal(h(.001, 1000), null); assert.equal(h(.001, 1700), 'done'); const n = hush(); n(0, 0); assert.equal(n(0, 6100), 'none'); assert.ok(isClip('data:audio/webm;base64,AA')); assert.equal(isClip('data:text/html,x'), false); assert.equal(isClip('https://x'), false); });
test('금일 전파사항', () => { assert.deepEqual(work('금일 전파사항에 후문 공사 중이라고 추가해줘'), { do: 'brief', text: '후문 공사 중' }); assert.equal(own('금일 전파사항 보여줘').text, ''); assert.equal(own('금일 전파사항 뭐야?'), null);
  const b = createBoard({ event: 'E', posts: posts.map(p => ({ ...p })) }), S = b.state, t = Date.now(), n = b.brief('main', '상황실 전파사항: 우산', t); assert.equal(b.briefs('main', t).length, 1); assert.equal(b.briefs('main', t + 864e5).length, 0); const tree = { notices: { main: { [n.id]: { text: n.text, at: n.at } } } }; b.dropNotice(n.id); assert.equal(ownerView(S, tree)[`notices/main/${n.id}`], null); });
import { report, termOf } from '../lib/report.js'; import { album } from '../lib/journal.js';
test('on AI 업무 일지: 전문 용어와 완성된 문장', () => {
  const b = createBoard({ event: '이천 행사장', posts: posts.map(p => ({ ...p })) }), t = new Date(2026, 11, 24, 14).getTime(), { worker: w } = b.add({ name: '박구름', phone: '', post: 'g' }, 'u1'); b.consent('u1', t); b.start('u1'); b.brief('main', '상황실 전파사항: 비 예보', t); b.notice('main', 'all', '안전모와 조끼를 꼭 착용하세요', t + 1); const m = b.say('u1', '사람이 너무 많이 몰려요', t + 6e4); b.reply(m.id, '지원 보냈습니다', t + 12e4); const u = b.say('u1', '다친 사람이 있어요', t + 18e4); b.resolve(u.id, t + 66e4); b.say('u1', '손님이 항의해요', t + 7e5);
  const r = report(b, 'main', '2026-12-24'); console.log(Object.values(r).slice(0, 5).filter(x => typeof x === 'string').join('\n---\n')); assert.match(r.head, /2026년 12월 24일 이천 행사장.*긴급 상황은 1건 발생하여 모두 조치 완료함/); assert.match(r.work, /정문 근무자 박구름이 인파 밀집을 보고함/); assert.match(r.special, /부상자 발생을 긴급 보고함.*14:11 상황이 종료됨\(소요 시간 8분\)/); assert.match(r.special, /민원/); assert.match(r.orders, /전체 근무자에게 안전장구 착용을 지시함/); assert.match(r.talk, /정문 박구름: 사람이 너무 많이 몰려요/);
  assert.equal(termOf('안녕하세요'), null); assert.equal(own('오늘 업무 일지 정리해줘').do, 'report'); assert.equal(album(Array.from({ length: 30 }, (_, i) => ({ id: i, at: i, text: i === 7 ? '파손' : 'x' }))).length, 8);
});
import { smallTalk, sums, koNumber } from '../lib/chat.js'; import { weatherText } from '../lib/weather.js';
test('일상 이야기와 날씨', () => {
  const now = new Date(2026, 11, 24, 14, 5).getTime(); assert.match(smallTalk('지금 몇 시야?', now), /오후 2시 5분/); assert.match(smallTalk('오늘 며칠이야', now), /12월 24일 목요일/); assert.match(smallTalk('크리스마스까지 며칠 남았어', now), /1일 남았어요/); assert.equal(sums('1200 곱하기 3은?'), '답은 3,600이에요!'); assert.equal(koNumber('만오천'), 15000); assert.ok(smallTalk('너무 힘들어', now, () => 0)); assert.equal(smallTalk('정문 근무 몇 시 시작이야', now), null); assert.equal(answer('안녕', { role: 'owner', site: sites[0], posts, workers: [] }).cheer, true);
  const ts = Array.from({ length: 48 }, (_, i) => ({ time: new Date(now - 3e5 + i * 36e5).toISOString(), data: { instant: { details: { air_temperature: i < 10 ? 2 - i : -7, wind_speed: 3 } }, next_1_hours: { summary: { symbol_code: i > 14 && i < 20 ? 'snow' : 'cloudy' }, details: { precipitation_amount: i > 14 && i < 20 ? 1 : 0 } } } })); const j = { properties: { timeseries: ts } };
  assert.match(weatherText(j, 0, now, '이천'), /이천은 지금 흐림, 2도예요.*비나 눈 소식은 없어요/); assert.match(weatherText(j, 1, now), /내일.*눈 소식.*미끄러우니/); assert.equal(weatherText({}, 0, now), null);
});
