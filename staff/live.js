// 여러 휴대폰을 잇는 부분. 체험판에서는 불러오지 않는다
import { initializeApp } from '../vendor/firebase/firebase-app.js';
import { getAuth, connectAuthEmulator, GoogleAuthProvider, signInWithPopup, signInWithCredential, signInAnonymously, signOut, onAuthStateChanged } from '../vendor/firebase/firebase-auth.js';
import { getDatabase, connectDatabaseEmulator, ref, onValue, get, set, update } from '../vendor/firebase/firebase-database.js';
import { ownerView, workerView, changes, hydrate, stale, clean, ROOTS } from '../lib/sync.js';

// 비밀번호가 아니라 저장소 주소다. 정보는 저장소의 보안 규칙이 지킨다
const CONFIG = { apiKey: 'AIzaSyDEo0MbQ4Pkkr6Jd0egiO5ch_Qsr-12pJs', authDomain: 'staff-map-5a1cc.firebaseapp.com', databaseURL: 'https://staff-map-5a1cc-default-rtdb.asia-southeast1.firebasedatabase.app', projectId: 'staff-map-5a1cc', appId: '1:178001870626:web:aed5e030b783ab2fb96f7b' };
const $ = id => document.getElementById(id), LOCAL = location.hostname === 'localhost' && new URLSearchParams(location.search).get('live') === 'test';
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
function screen(title, text, ...more) { $('login').hidden = false; $('login').replaceChildren(h('div', {}, h('h2', { textContent: title }), h('p', { textContent: text }), ...more)); }

export async function start(board, { makePlan, posts, center }) {
  const S = board.state, sid = new URLSearchParams(location.hash.slice(1)).get('s'), role = sid ? 'worker' : 'owner', tree = {}, pics = new Map(), wanted = new Set(), sent = new Set(), calls = {}; S.sites.length = 0;
  const here = location.href; screen('근무자 맵', '연결하고 있어요');
  if (/KAKAOTALK/i.test(navigator.userAgent)) { screen('크롬에서 열어 주세요', '카카오톡 안에서는 위치와 마이크가 잘 안 될 수 있어요.', h('a', { className: 'main', href: `kakaotalk://web/openExternal?url=${encodeURIComponent(here)}`, textContent: '크롬으로 열기' })); return new Promise(() => {}); }
  const app = initializeApp(LOCAL ? { ...CONFIG, projectId: 'staff-map-test', databaseURL: 'http://127.0.0.1:9000?ns=staff-map-test-default-rtdb' } : CONFIG, role), auth = getAuth(app), db = getDatabase(app); if (LOCAL) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectDatabaseEmulator(db, '127.0.0.1', 9000); }
  const put = (path, v) => { const k = path.split('/'), last = k.pop(); let t = tree; for (const x of k) t = t[x] ??= {}; if (v === null) delete t[last]; else t[last] = v; };
  /** 계속 듣는다. 처음 값을 받으면 끝나는 약속을 돌려준다 */
  const listen = (path, fn, onStop) => { let stop; const first = new Promise((ok, no) => { stop = onValue(ref(db, path), s => { fn(s.val()); ok(); }, e => { onStop?.(e); no(e); }); }); first.catch(() => {}); return { first, stop: () => stop() }; };
  const api = { role, sid, uid: null, ready: false, offline: false, trouble: '', onchange: () => {}, lastPos: -Infinity };
  let dirty = false; const fresh = () => { if (!api.ready || dirty) return; dirty = true; queueMicrotask(() => { dirty = false; load(); api.onchange(); }); };
  const load = () => hydrate(S, tree, { self: role === 'worker' ? api.uid : null, pics, makePlan });
  const fail = what => e => { console.warn(what, e?.code ?? e); api.trouble = `${what} 보내지 못했어요. 인터넷을 확인해 주세요.`; };
  onValue(ref(db, '.info/connected'), s => { api.offline = !s.val(); if (!api.offline) api.trouble = ''; api.onchange(); });
  /** 사진은 볼 때 한 장씩 받는다 */
  api.pic = (site, id) => { if (pics.has(id) || wanted.has(id)) return; wanted.add(id); get(ref(db, `pics/${site}/${id}`)).then(s => { if (s.exists()) { pics.set(id, s.val()); fresh(); } else setTimeout(() => wanted.delete(id), 3000); }).catch(() => setTimeout(() => wanted.delete(id), 5000)); };
  api.logout = async () => { await signOut(auth); location.reload(); };

  if (role === 'owner') {
    const user = await new Promise(done => {
      const off = onAuthStateChanged(auth, async u => {
        if (u) { try { await get(ref(db, 'owner')).catch(() => set(ref(db, 'owner'), u.uid)); /* 아직 총괄이 없으면 처음 로그인한 사람이 된다 */ off(); return done(u); } catch (e) { console.warn(e?.code ?? e); screen('이 계정은 총괄이 아니에요', `${u.email ?? ''} 계정으로는 들어올 수 없어요. 근무자라면 받은 링크로 들어와 주세요. 총괄이라면 Firebase 규칙을 게시했는지 확인해 주세요.`, h('button', { className: 'main', textContent: '다른 계정으로 로그인', onclick: api.logout })); return; } }
        screen('총괄 로그인', '총괄 팀장의 구글 계정으로 들어와 주세요. 근무자는 받은 링크로 들어와야 해요.', h('button', { className: 'main', textContent: '구글로 로그인', onclick: async e => { const b = e.target; b.disabled = true; try { await (LOCAL ? signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify(window.testUser))) : signInWithPopup(auth, new GoogleAuthProvider())); } catch (x) { b.disabled = false; $('login').querySelector('p').textContent = x.code === 'auth/unauthorized-domain' ? 'Firebase의 승인된 도메인에 이 주소가 없어요.' : x.code === 'auth/popup-blocked' ? '로그인 창이 막혔어요. 팝업을 허용하고 다시 눌러 주세요.' : '로그인하지 못했어요. 다시 눌러 주세요.'; } } }));
      });
    });
    api.uid = user.uid; screen('근무자 맵', '근무지를 불러오고 있어요');
    await Promise.all(ROOTS.filter(r => r !== 'pics').map(r => listen(r, v => { if (v === null) delete tree[r]; else tree[r] = v; fresh(); }, e => { api.trouble = '연결이 끊겼어요. 새로고침해 주세요.'; console.warn(r, e?.code); }).first));
    load(); const old = stale(tree, Date.now()); if (Object.keys(old).length) await update(ref(db), old);
    if (!S.sites.length) { const { site } = board.addSite({ name: '이천 도자기 축제 행사장', kind: 'outdoor', center }); for (const p of posts) board.addPost(site.id, p); }
    api.push = () => { if (!api.ready) return; const c = changes(ownerView(S, tree), tree); if (Object.keys(c).length) update(ref(db), c).catch(fail('바뀐 내용을')); };
    api.erase = async id => { await update(ref(db), Object.fromEntries(ROOTS.map(r => [`${r}/${id}`, null]))); };
    api.link = x => `${location.origin}${location.pathname}${location.search || '?live'}#s=${x.id}`;
  } else {
    try { api.uid = (await new Promise(ok => { const off = onAuthStateChanged(auth, u => { off(); ok(u); }); }) ?? (await signInAnonymously(auth)).user).uid; } catch (e) { screen('연결하지 못했어요', '인터넷을 확인하고 다시 열어 주세요.', h('button', { className: 'main', textContent: '다시 하기', onclick: () => location.reload() })); return new Promise(() => {}); }
    const me = api.uid, inside = {}; let state = null, watching = null;
    /** 허락받은 뒤에 열리는 것들 */
    const enter = async () => { const L = [[`map/${sid}`], [`members/${sid}`], [`to/${sid}/${me}`], [`notices/${sid}`], [`marks/${sid}`]].map(([p]) => inside[p] ??= listen(p, v => { put(p, v); fresh(); }, () => { delete inside[p]; })); await Promise.all(L.map(l => l.first)); };
    const leave = () => { for (const k of Object.keys(inside)) { inside[k].stop(); delete inside[k]; } watching?.stop(); watching = null; for (const p of [`map/${sid}`, `to/${sid}/${me}`, `notices/${sid}`, `marks/${sid}`, `live/${sid}`]) put(p, null); };
    try { await listen(`lobby/${sid}`, v => { put(`lobby/${sid}`, v); fresh(); }).first; } catch { /* 아래에서 알린다 */ }
    if (!tree.lobby?.[sid]) { screen('이 링크는 쓸 수 없어요', '근무지가 없어졌거나 주소가 잘못됐어요. 총괄 팀장에게 새 링크를 받아 주세요.'); return new Promise(() => {}); }
    await listen(`requests/${sid}/${me}`, v => { put(`requests/${sid}/${me}`, v); fresh(); }).first;
    const mine = (await get(ref(db, `members/${sid}/${me}`))).val();
    if (mine?.state === 'ok') { state = 'ok'; await enter(); put(`live/${sid}/${me}`, (await get(ref(db, `live/${sid}/${me}`))).val()); } else put(`members/${sid}/${me}`, mine);
    listen(`members/${sid}/${me}`, async v => { const s = v?.state ?? null; if (s === state) return; state = s; if (s === 'ok') { try { await enter(); } catch { state = null; return; } } else { leave(); tree.members = { [sid]: v ? { [me]: v } : {} }; } fresh(); });
    load();
    api.ask = info => { const q = { name: info.name.trim(), phone: info.phone, post: info.post, at: Date.now() }; put(`requests/${sid}/${me}`, q); return set(ref(db, `requests/${sid}/${me}`), q); };
    /** 근무자가 넣은 장소 이름은 바로 모두의 지도에 나온다 */
    api.mark = x => { const p = `marks/${sid}/${x.id}`, v = { w: me, name: x.name, lat: x.lat, lng: x.lng, at: Date.now() }; put(p, v); return set(ref(db, p), v).catch(e => { put(p, null); fresh(); throw e; }); };
    api.push = () => {
      const w = board.find(me); if (!api.ready || !w) return; const now = Date.now(), c = changes(workerView(S, w), tree, { now, lastPos: api.lastPos, moving: w.status === 'moving' });
      for (const [p, v] of Object.entries(c)) { if (v?.pos) api.lastPos = now; const before = tree.live?.[sid]?.[me] ?? null; put(p, v); set(ref(db, p), v).catch(e => { put(p, before); fail('내 상태를')(e); }); }
      if (w.consent) for (const m of S.log) if (m.worker === me && m.from === 'worker' && !m.loose && !sent.has(m.id)) {
        sent.add(m.id); const up = [set(ref(db, `log/${sid}/${m.id}`), clean({ w: me, text: m.text, at: m.at, kind: m.kind, place: m.place, urgent: m.urgent, open: m.open, pic: m.media?.type }))]; if (m.media) up.push(set(ref(db, `pics/${sid}/${m.id}`), clean({ w: me, url: m.media.still, width: m.media.w, height: m.media.h, at: m.at })));
        Promise.all(up).catch(fail('메시지를'));
      }
      for (const n of board.noticesFor(me)) if (n.read[me] && calls[n.id] !== 1) { calls[n.id] = 1; set(ref(db, `read/${sid}/${n.id}/${me}`), n.read[me]).catch(fail('확인을')); }
      // 전체 맵을 허락받은 동안에만 동료의 위치를 듣는다
      const see = board.canSeeAll(me); if (see && !watching) { watching = listen(`live/${sid}`, v => { const own = tree.live?.[sid]?.[me]; put(`live/${sid}`, v); if (own) put(`live/${sid}/${me}`, own); fresh(); }, () => { watching = null; }); } else if (!see && watching) { watching.stop(); watching = null; const own = tree.live?.[sid]?.[me]; put(`live/${sid}`, own ? { [me]: own } : null); fresh(); }
    };
  }
  api.ready = true; $('login').hidden = true; return api;
}
