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

export const codeOf = s => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
export async function start(board, { makePlan, posts, center }) {
  const S = board.state, sid = new URLSearchParams(location.hash.slice(1)).get('s'), role = sid ? 'worker' : 'owner', tree = {}, pics = new Map(), wanted = new Set(), sent = new Set(), calls = {}; S.sites.length = 0;
  const here = location.href; screen('근무자 맵', '연결하고 있어요');
  if (/KAKAOTALK/i.test(navigator.userAgent)) { screen('크롬에서 열어 주세요', '카카오톡 안에서는 위치와 마이크가 잘 안 될 수 있어요.', h('a', { className: 'main', href: `kakaotalk://web/openExternal?url=${encodeURIComponent(here)}`, textContent: '크롬으로 열기' })); return new Promise(() => {}); }
  const app = initializeApp(LOCAL ? { ...CONFIG, projectId: 'staff-map-test', databaseURL: 'http://127.0.0.1:9000?ns=staff-map-test-default-rtdb' } : CONFIG, role), auth = getAuth(app), db = getDatabase(app); if (LOCAL) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectDatabaseEmulator(db, '127.0.0.1', 9000); }
  const put = (path, v) => { const k = path.split('/'), last = k.pop(); let t = tree; for (const x of k) t = t[x] ??= {}; if (v === null) delete t[last]; else t[last] = v; };
  /** 계속 듣는다. 처음 값을 받으면 끝나는 약속을 돌려준다 */
  const listen = (path, fn, onStop) => { let stop; const first = new Promise((ok, no) => { stop = onValue(ref(db, path), s => { fn(s.val()); ok(); }, e => { onStop?.(e); no(e); }); }); first.catch(() => {}); return { first, stop: () => stop() }; };
  const api = { role, sid, uid: null, ready: false, offline: false, trouble: '', onchange: () => {}, lastPos: -Infinity, hold: 0 };
  let dirty = false; const fresh = () => { if (!api.ready || dirty || api.hold) return; dirty = true; queueMicrotask(() => { dirty = false; load(); api.onchange(); }); };
  const load = () => hydrate(S, tree, { self: role === 'worker' ? api.uid : null, pics, makePlan });
  const fail = what => e => { console.warn(what, e?.code ?? e); api.trouble = `${what} 보내지 못했어요. 인터넷을 확인해 주세요.`; };
  onValue(ref(db, '.info/connected'), s => { api.offline = !s.val(); if (!api.offline) api.trouble = ''; api.onchange(); });
  /** 사진은 볼 때 한 장씩 받는다 */
  api.pic = (site, id) => { if (pics.has(id) || wanted.has(id)) return; wanted.add(id); get(ref(db, `pics/${site}/${id}`)).then(s => { if (s.exists()) { pics.set(id, s.val()); fresh(); } else setTimeout(() => wanted.delete(id), 3000); }).catch(() => setTimeout(() => wanted.delete(id), 5000)); };
  api.logout = async () => { await signOut(auth); location.reload(); };

  if (role === 'owner') {
    const user = await new Promise(done => onAuthStateChanged(auth, u => {
      if (u) return done(u);
      screen('총괄 로그인', '구글 계정으로 들어와 주세요. 근무자는 받은 링크로 들어와야 해요.', h('button', { className: 'main', textContent: '구글로 로그인', onclick: async e => { const b = e.target; b.disabled = true; try { await (LOCAL ? signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify(window.testUser))) : signInWithPopup(auth, new GoogleAuthProvider())); } catch (x) { b.disabled = false; $('login').querySelector('p').textContent = x.code === 'auth/unauthorized-domain' ? 'Firebase의 승인된 도메인에 이 주소가 없어요.' : x.code === 'auth/popup-blocked' ? '로그인 창이 막혔어요. 팝업을 허용하고 다시 눌러 주세요.' : '로그인하지 못했어요. 다시 눌러 주세요.'; } } }));
    }));
    api.uid = user.uid; screen('근무자 맵', '근무지를 불러오고 있어요'); const val = async p => (await get(ref(db, p))).val();
    // 마스터가 아직 없으면 처음 로그인한 사람이 된다
    api.master = await get(ref(db, 'owner')).then(() => true, () => set(ref(db, 'owner'), user.uid).then(() => true, () => false));
    let org = 'main';
    if (!api.master) {
      org = await val(`chiefs/${user.uid}`); const mine = org && await val(`orgs/${org}`).catch(() => null);
      if (!mine || !(mine.until > Date.now())) return door(mine);
      api.org = mine; const stop = onValue(ref(db, `orgs/${org}`), s => { if (s.exists()) api.org = s.val(); }, () => location.reload()); void stop;
    }
    /** 허가받기: 마스터가 준 코드를 넣거나, 마스터에게 요청한다 */
    function door(old) {
      const f = (label, props) => { const i = h('input', props); return [i, h('label', { className: 'field' }, label, i)]; }, [code, codeL] = f('허가 코드', { placeholder: '예: ABCD-2345', maxLength: 12, autocapitalize: 'characters' }), [name, nameL] = f('내 이름', { maxLength: 20 }), [company, companyL] = f('회사 이름', { maxLength: 40, value: old?.name ?? '' }), note = h('p', { className: 'err' }); note.setAttribute('role', 'status');
      const useCode = async () => { const c = codeOf(code.value), n = name.value.trim(); if (!n) return void (note.textContent = '이름을 적어 주세요.'); if (c.length !== 8) return void (note.textContent = '코드 여덟 글자를 확인해 주세요.'); note.textContent = '확인하고 있어요';
        try { const x = await val(`codes/${c}`); if (!x) throw new Error('none'); await update(ref(db), { [`orgs/${x.org}`]: { name: x.name, chief: user.uid, chiefName: n, ...(user.email && { mail: user.email }), until: Date.now() + x.days * 864e5 - 60000, code: c }, [`chiefs/${user.uid}`]: x.org, [`codes/${c}`]: null }); location.reload(); } catch (e) { console.warn(e?.code ?? e); note.textContent = '쓸 수 없는 코드예요. 이미 썼거나 잘못 적었을 수 있어요.'; } };
      const askFor = async () => { const n = name.value.trim(), c = company.value.trim(); if (!n || !c) return void (note.textContent = '회사 이름과 내 이름을 적어 주세요.'); try { await set(ref(db, `orgAsks/${user.uid}`), { company: c, name: n, ...(user.email && { mail: user.email }), at: Date.now() }); note.textContent = '허가를 요청했어요. 허가되면 이 화면이 저절로 바뀌어요.'; } catch { note.textContent = '요청하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'; } };
      screen(old ? '사용 기간이 끝났어요' : '사용 허가가 필요해요', old ? `${old.name}의 자료는 그대로 있어요. 새 허가를 받으면 이어서 쓸 수 있어요.` : '이 앱은 만든 사람의 허가를 받아야 쓸 수 있어요.', nameL, codeL, h('button', { className: 'main', textContent: '코드로 시작하기', onclick: useCode }), companyL, h('button', { className: 'plain', textContent: '코드가 없어요. 허가 요청하기', onclick: askFor }), note, h('button', { className: 'plain', textContent: '다른 계정으로 로그인', onclick: api.logout }));
      let first = true; onValue(ref(db, `chiefs/${user.uid}`), async s => { if (first) { first = false; if (!old) return; } if (s.val()) { const o = await val(`orgs/${s.val()}`).catch(() => null); if (o?.until > Date.now()) location.reload(); } }); if (old) onValue(ref(db, `orgs/${org}/until`), s => { if (s.val() > Date.now()) location.reload(); });
      return new Promise(() => {});
    }
    const open = new Map(), making = new Set(), PER = ROOTS.filter(r => r !== 'pics');
    const watch = id => { if (open.has(id)) return open.get(id).first; const L = PER.map(r => listen(`${r}/${id}`, v => { put(`${r}/${id}`, v); fresh(); }, e => { console.warn(r, e?.code); if (open.has(id)) location.reload(); })), first = Promise.all(L.map(l => l.first)); open.set(id, { L, first }); /* 다 받기 전의 반쪽 내용으로 고쳐 쓰지 않는다 */ api.hold++; const done = () => { api.hold--; fresh(); }; first.then(done, done); return first; };
    const unwatch = id => { const x = open.get(id); open.delete(id); x?.L.forEach(l => l.stop()); for (const r of PER) put(`${r}/${id}`, null); };
    const oldRules = e => { console.warn(e?.code ?? e); screen('자물쇠 규칙을 새로 넣어 주세요', api.master ? 'Firebase에 넣은 규칙이 예전 것이에요. 아래를 눌러 규칙을 다시 복사해 붙여 넣고 게시한 뒤 새로고침해 주세요.' : '연결하지 못했어요. 잠시 뒤 다시 해 주세요.', ...(api.master ? [h('a', { className: 'main', href: '../firebase/', textContent: '규칙 넣으러 가기' })] : []), h('button', { className: 'plain', textContent: '새로고침', onclick: () => location.reload() })); return new Promise(() => {}); };
    try {
    let ids = Object.keys(await val(`orgSites/${org}`) ?? {});
    if (api.master && !ids.length) { const old = Object.keys(await val('lobby').catch(() => null) ?? {}); for (const id of old) await update(ref(db), { [`siteOrg/${id}`]: org, [`orgSites/${org}/${id}`]: true }); ids = old; } // 회사 기능이 생기기 전에 만든 근무지
    await Promise.all(ids.map(watch)); listen(`orgSites/${org}`, v => { for (const id of Object.keys(v ?? {})) if (!making.has(id)) watch(id); });
    load(); const old = stale(tree, Date.now()); if (Object.keys(old).length) await update(ref(db), old);
    } catch (e) { return oldRules(e); }
    if (!S.sites.length) { const { site } = board.addSite({ name: api.master ? '이천 도자기 축제 행사장' : `${api.org.name} 근무지`, kind: 'outdoor', center }); if (api.master) for (const p of posts) board.addPost(site.id, p); }
    api.push = () => {
      if (!api.ready || api.hold) return; if (!api.master && !(api.org.until > Date.now())) return location.reload();
      const c = changes(ownerView(S, tree), tree); for (const x of S.sites) if (!open.has(x.id) && !making.has(x.id)) { making.add(x.id); update(ref(db), { [`siteOrg/${x.id}`]: org, [`orgSites/${org}/${x.id}`]: true }).then(async () => { const all = changes(ownerView(S, tree), tree); await update(ref(db), Object.fromEntries(Object.entries(all).filter(([p]) => p.split('/')[1] === x.id))); await watch(x.id); making.delete(x.id); }).catch(e => { making.delete(x.id); fail('새 근무지를')(e); }); }
      const go = Object.fromEntries(Object.entries(c).filter(([p]) => open.has(p.split('/')[1]))); if (Object.keys(go).length) update(ref(db), go).catch(fail('바뀐 내용을'));
    };
    api.erase = async id => { unwatch(id); await update(ref(db), { ...Object.fromEntries(ROOTS.map(r => [`${r}/${id}`, null])), [`orgSites/${org}/${id}`]: null, [`siteOrg/${id}`]: null }); };
    api.link = x => `${location.origin}${location.pathname}${location.search || '?live'}#s=${x.id}`;
    if (api.master) {
      const M = api.companies = { orgs: {}, codes: {}, asks: {} }; for (const [k, p] of [['orgs', 'orgs'], ['codes', 'codes'], ['asks', 'orgAsks']]) listen(p, v => { M[k] = v ?? {}; api.onchange(); });
      const newId = () => `o${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36)}`;
      /** 한 번만 쓸 수 있는 코드. 쓰기 시작한 때부터 days일 동안 쓴다 */
      api.makeCode = async (name, days, o = newId()) => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', c = [...crypto.getRandomValues(new Uint32Array(8))].map(n => A[n % A.length]).join(''); await set(ref(db, `codes/${c}`), { org: o, name, days, at: Date.now() }); return c; };
      api.dropCode = c => set(ref(db, `codes/${c}`), null); api.setUntil = (o, t) => set(ref(db, `orgs/${o}/until`), t);
      api.allow = async (uid, a, days) => { const had = await val(`chiefs/${uid}`).catch(() => null) ?? Object.keys(M.orgs).find(o => M.orgs[o].chief === uid), o = had && M.orgs[had]?.chief === uid ? had : newId(); await update(ref(db), { [`orgs/${o}`]: { name: M.orgs[o]?.name ?? a.company, chief: uid, chiefName: a.name, ...(a.mail && { mail: a.mail }), until: Date.now() + days * 864e5 }, [`chiefs/${uid}`]: o, [`orgAsks/${uid}`]: null }); }; api.deny = uid => set(ref(db, `orgAsks/${uid}`), null);
    }
  } else {
    try { api.uid = (await new Promise(ok => { const off = onAuthStateChanged(auth, u => { off(); ok(u); }); }) ?? (await signInAnonymously(auth)).user).uid; } catch (e) { screen('연결하지 못했어요', '인터넷을 확인하고 다시 열어 주세요.', h('button', { className: 'main', textContent: '다시 하기', onclick: () => location.reload() })); return new Promise(() => {}); }
    const me = api.uid, inside = {}; let state = null, watching = null;
    /** 허락받은 뒤에 열리는 것들 */
    const enter = async () => { const L = [[`map/${sid}`], [`members/${sid}`], [`to/${sid}/${me}`], [`notices/${sid}`], [`marks/${sid}`]].map(([p]) => inside[p] ??= listen(p, v => { put(p, v); fresh(); }, () => { delete inside[p]; })); await Promise.all(L.map(l => l.first)); };
    const leave = () => { for (const k of Object.keys(inside)) { inside[k].stop(); delete inside[k]; } watching?.stop(); watching = null; for (const p of [`map/${sid}`, `to/${sid}/${me}`, `notices/${sid}`, `marks/${sid}`, `live/${sid}`]) put(p, null); };
    try { await listen(`lobby/${sid}`, v => { put(`lobby/${sid}`, v); fresh(); }).first; } catch { /* 아래에서 알린다 */ }
    if (!tree.lobby?.[sid]) { screen('이 링크는 쓸 수 없어요', '근무지가 없어졌거나 주소가 잘못됐어요. 총괄 팀장에게 새 링크를 받아 주세요.'); return new Promise(() => {}); }
    const boss = (await get(ref(db, `siteOrg/${sid}`))).val(); if (boss && boss !== 'main') { let until = null; const closed = () => screen('지금은 쓸 수 없어요', '이 회사의 사용 기간이 끝났어요. 총괄 팀장에게 알려 주세요. 위치는 보내지 않아요.'), check = () => { if (until > Date.now()) return false; if (api.ready) location.reload(); return true; }; await listen(`orgs/${boss}/until`, v => { until = v ?? 0; check(); }).first; if (check()) { closed(); onValue(ref(db, `orgs/${boss}/until`), s => { if (s.val() > Date.now()) location.reload(); }); return new Promise(() => {}); } setInterval(check, 30000); }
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
