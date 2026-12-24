import { distance } from './geo.js';

export const STATUS = { invited: '링크 보냄', ready: '근무 전', placed: '배치 중', moving: '이동 중', rest: '쉬는 중', done: '근무 끝' };
const WORKING = ['placed', 'moving'];
const URGENT = /긴급|상황이? ?발생|비상(?!구|등|계단)|응급|위급|다쳤|다친|쓰러|쓰러졌|피가|불이? ?(났|나요|붙)|화재|싸움|폭행|미아|아이를? ?(잃|찾)|아이가 (없|안 보)|119|112|살려|깔렸|무너/;
const KINDS = [['교대', /교대|화장실|바꿔|쉬고 ?싶/], ['물품', /물(이|좀|병)|생수|부족|떨어졌|모자라|무전기|장갑|봉투/], ['혼잡', /몰려|붐벼|혼잡|줄이 ?(길|너무)|사람이 (너무 )?많/], ['주차', /주차|차가|만차/]];
/** 말한 내용에서 급한 일인지, 어떤 요청인지 가려낸다 */
const ANSWER = /(가겠습니다|갈게요|가는 중|도착|알겠습니다|확인했)/; // 요청이 아니라 대답
export const classify = text => ({ urgent: URGENT.test(text), kind: URGENT.test(text) ? '긴급' : ANSWER.test(text) ? '알림' : KINDS.find(([, re]) => re.test(text))?.[0] ?? '알림' });

/** 010-1234-5678 모양으로. 번호가 아니면 빈 글 */
export function phoneText(raw = '') {
  const d = raw.replace(/\D/g, '');
  return /^01\d{8,9}$/.test(d) ? d.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3') : '';
}
/** 추측할 수 없는 개인 링크 번호 */
export const newKey = (random = n => crypto.getRandomValues(new Uint8Array(n))) => [...random(16)].map(b => b.toString(36).padStart(2, '0')).join('').slice(0, 26);
export const inviteText = (w, event, url) => `${w.name}님, ${event} 근무자 지도입니다.\n아래 링크를 열고 안내를 읽은 뒤 동의하면 시작됩니다.\n${url}`;

const MOVE = /이동|옮|교대|지원|로 ?(가|와|오)|가 ?(세요|주|줘|라|봐|서|시)|와 ?(주|줘|라)|오(세요|시)/;
/** 말 속에서 포지션 이름을 찾는다. 띄어쓰기와 '에이, 비' 같은 소리도 맞춘다 */
export function findPost(text, posts) {
  const tidy = s => s.replace(/\s+/g, '').toUpperCase().replace(/주차장(에이|A)/g, '주차장A').replace(/주차장(비|B|삐)/g, '주차장B');
  const said = tidy(text); let best = null, where = -1;
  for (const p of posts) { const i = said.lastIndexOf(tidy(p.name)); if (i > where || (i === where && i >= 0 && p.name.length > best.name.length)) { best = p; where = i; } }
  return where >= 0 ? best : null;
}

export function createBoard({ event, posts, workers = [], log = [] }) {
  const s = { event, posts, workers, log };
  const find = id => s.workers.find(w => w.id === id), post = id => s.posts.find(p => p.id === id);
  const note = (now, w, text, extra = {}) => { const m = { id: `${now}-${s.log.length}`, at: now, worker: w.id, from: 'worker', text, urgent: false, kind: '알림', open: false, ...extra }; s.log.push(m); return m; };
  return {
    state: s, find, post,
    add({ name, phone, post: p }, key = newKey()) {
      const clean = name.trim(), tel = phoneText(phone);
      if (!clean) return { error: '이름을 적어 주세요.' };
      if (phone.trim() && !tel) return { error: '전화번호를 010으로 시작하는 번호로 적어 주세요.' };
      const w = { id: key, name: clean, phone: tel, post: p, status: 'invited', consent: null, pos: null, seen: null, trail: [], order: null, bubble: null, call: null, viewer: false };
      s.workers.push(w); return { worker: w };
    },
    consent(id, now) { const w = find(id); w.consent = now; w.status = 'ready'; },
    withdraw(id) { const w = find(id); Object.assign(w, { consent: null, status: 'invited', pos: null, seen: null, trail: [], order: null, bubble: null, call: null, viewer: false }); },
    start(id) { const w = find(id); if (w.consent) w.status = w.order?.departed ? 'moving' : 'placed'; },
    rest(id) { const w = find(id); w.status = 'rest'; w.pos = null; },
    end(id) { const w = find(id); Object.assign(w, { status: 'done', pos: null, trail: [], order: null, bubble: null, call: null }); },
    /** 동의했고 근무 중일 때만 위치를 받는다 */
    move(id, pos, now) {
      const w = find(id);
      if (!w?.consent || !WORKING.includes(w.status)) return false;
      w.pos = pos; w.seen = now;
      const last = w.trail.at(-1);
      if (!last || distance(last, pos) >= 5) w.trail.push({ ...pos, at: now });
      if (w.trail.length > 600) w.trail.shift();
      return true;
    },
    say(id, text, now, urgent = false) {
      const w = find(id), clean = text.trim().slice(0, 200);
      if (!clean || !w?.consent) return null;
      const c = classify(clean), m = note(now, w, clean, { urgent: urgent || c.urgent, kind: urgent ? '긴급' : c.kind, open: urgent || c.kind !== '알림' });
      w.bubble = m.id; return m;
    },
    reply(messageId, text, now) { const m = s.log.find(x => x.id === messageId); m.open = false; m.reply = { text, at: now }; const w = find(m.worker); if (w.bubble === m.id && !m.urgent) w.bubble = null; w.inbox = { text, at: now }; },
    resolve(messageId) { const m = s.log.find(x => x.id === messageId), w = find(m.worker); m.open = false; m.resolved = true; if (w.bubble === m.id) w.bubble = null; },
    /** 해결되지 않은 긴급. 뒤에 다른 말을 해도 사라지지 않고, 답하지 않은 것부터 */
    emergency(id) { const all = s.log.filter(m => m.urgent && !m.resolved && (!id || m.worker === id)); return all.findLast(m => !m.reply) ?? all.at(-1) ?? null; },
    /** 상황실이 한 사람을 부른다. 말 속에 포지션이 있으면 이동 지시도 함께 보낸다 */
    call(id, text, now) {
      const w = find(id), clean = text.trim().slice(0, 200);
      if (!clean || !WORKING.includes(w?.status)) return null;
      const to = findPost(clean, s.posts), moves = !!to && to.id !== w.post && MOVE.test(clean);
      if (moves) w.order = { to: to.id, at: now, departed: null };
      const m = { id: `${now}-${s.log.length}`, at: now, worker: id, from: 'tower', text: clean, urgent: false, kind: moves ? '이동' : '호출', open: false };
      s.log.push(m); w.call = { id: m.id, text: clean, at: now, heard: false }; return m;
    },
    heard(id) { const w = find(id); if (w.call) w.call.heard = true; },
    /** 총괄 팀장이 정한 사람만 전체 맵을 본다 */
    setViewer(id, on) { find(id).viewer = on; },
    setAllViewers(on) { for (const w of s.workers) w.viewer = on; },
    canSeeAll(id) { const w = find(id); return !!(w?.viewer && w.consent && [...WORKING, 'rest'].includes(w.status)); },
    visibleTo(id) { return this.canSeeAll(id) ? s.workers.filter(w => w.pos) : s.workers.filter(w => w.id === id && w.pos); },
    order(id, postId, now) { const w = find(id); if (!WORKING.includes(w.status)) return false; w.order = { to: postId, at: now, departed: null }; return true; },
    depart(id, now) { const w = find(id); if (!w.order) return; w.order.departed = now; w.status = 'moving'; w.trail = w.pos ? [{ ...w.pos, at: now }] : []; },
    arrive(id) { const w = find(id); if (!w.order) return; w.post = w.order.to; w.order = null; w.status = 'placed'; },
    remaining(id) { const w = find(id); return w.order && w.pos ? distance(w.pos, post(w.order.to)) : null; },
    message: id => s.log.find(m => m.id === id),
  };
}
export const agoText = (at, now) => { const m = Math.floor((now - at) / 60000); return at === null ? '위치 없음' : m < 1 ? '방금' : m < 60 ? `${m}분 전` : `${Math.floor(m / 60)}시간 전`; };
