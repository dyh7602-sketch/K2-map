import { distance } from './geo.js';

export const STATUS = { invited: '링크 보냄', ready: '근무 전', placed: '배치 중', moving: '이동 중', rest: '쉬는 중', done: '근무 끝' };
const WORKING = ['placed', 'moving'];
const URGENT = /긴급|응급|위급|다쳤|다친|쓰러|쓰러졌|피가|불이? ?(났|나요|붙)|화재|싸움|폭행|미아|아이를? ?(잃|찾)|아이가 (없|안 보)|119|112|살려|깔렸|무너/;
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
      const w = { id: key, name: clean, phone: tel, post: p, status: 'invited', consent: null, pos: null, seen: null, trail: [], order: null, bubble: null };
      s.workers.push(w); return { worker: w };
    },
    consent(id, now) { const w = find(id); w.consent = now; w.status = 'ready'; },
    withdraw(id) { const w = find(id); Object.assign(w, { consent: null, status: 'invited', pos: null, seen: null, trail: [], order: null, bubble: null }); },
    start(id) { const w = find(id); if (w.consent) w.status = w.order?.departed ? 'moving' : 'placed'; },
    rest(id) { const w = find(id); w.status = 'rest'; w.pos = null; },
    end(id) { const w = find(id); Object.assign(w, { status: 'done', pos: null, trail: [], order: null, bubble: null }); },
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
    resolve(messageId) { const m = s.log.find(x => x.id === messageId), w = find(m.worker); m.open = false; if (w.bubble === m.id) w.bubble = null; },
    order(id, postId, now) { const w = find(id); if (!WORKING.includes(w.status)) return false; w.order = { to: postId, at: now, departed: null }; return true; },
    depart(id, now) { const w = find(id); if (!w.order) return; w.order.departed = now; w.status = 'moving'; w.trail = w.pos ? [{ ...w.pos, at: now }] : []; },
    arrive(id) { const w = find(id); if (!w.order) return; w.post = w.order.to; w.order = null; w.status = 'placed'; },
    remaining(id) { const w = find(id); return w.order && w.pos ? distance(w.pos, post(w.order.to)) : null; },
    message: id => s.log.find(m => m.id === id),
  };
}
export const agoText = (at, now) => { const m = Math.floor((now - at) / 60000); return at === null ? '위치 없음' : m < 1 ? '방금' : m < 60 ? `${m}분 전` : `${Math.floor(m / 60)}시간 전`; };
