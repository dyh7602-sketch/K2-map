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
