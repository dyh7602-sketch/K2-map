// 여러 휴대폰을 잇는 부분. 연습 화면에서는 불러오지 않는다
import { glue } from '../lib/reel.js';
import { initializeApp } from '../vendor/firebase/firebase-app.js';
import { getAuth, connectAuthEmulator, GoogleAuthProvider, signInWithPopup, signInWithCredential, signInAnonymously, signOut, onAuthStateChanged } from '../vendor/firebase/firebase-auth.js';
import { getDatabase, connectDatabaseEmulator, ref, onValue, onDisconnect, get, set, update } from '../vendor/firebase/firebase-database.js';
import { phoneText } from '../lib/staff.js';
import { liveCasts } from '../lib/cast.js';
import { sealer, siteKey, newKey, lockKey, openKey, units, bizNumber, bizText, weakPass, b64, un64 } from '../lib/seal.js';
import { ownerView, workerView, changes, hydrate, stale, keptPics, clean, ROOTS } from '../lib/sync.js';

// 비밀번호가 아니라 저장소 주소다. 정보는 저장소의 보안 규칙이 지킨다
const CONFIG = { apiKey: 'AIzaSyDEo0MbQ4Pkkr6Jd0egiO5ch_Qsr-12pJs', authDomain: 'staff-map-5a1cc.firebaseapp.com', databaseURL: 'https://staff-map-5a1cc-default-rtdb.asia-southeast1.firebasedatabase.app', projectId: 'staff-map-5a1cc', appId: '1:178001870626:web:aed5e030b783ab2fb96f7b' };
const $ = id => document.getElementById(id), LOCAL = location.hostname === 'localhost' && new URLSearchParams(location.search).get('live') === 'test';
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
function screen(title, text, ...more) { $('login').hidden = false; $('login').replaceChildren(h('div', {}, h('h2', { textContent: title }), h('p', { textContent: text }), ...more)); }

/** 신청한 회사 칸에는 전화번호가 함께 들어 있다: '가나 경비 · 010-0000-0000' */
export const splitAsk = a => { const m = /^(.*) · (01[\d-]+)$/.exec(a.company); return { company: m?.[1] ?? a.company, phone: m?.[2] ?? '', name: a.name }; };
export const codeOf = s => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
export async function start(board, { makePlan, center }) {
  const S = board.state, own = new URLSearchParams(location.hash.slice(1)), sid = own.get('s'), role = sid ? 'worker' : 'owner', tree = {}, pics = new Map(), wanted = new Set(), sent = new Set(), calls = {}; S.sites.length = 0;
  const here = location.href, wantsIn = new URLSearchParams(location.search).has('join'); document.title = 'ON-지기'; screen('ON-지기', '연결하고 있어요');
  if (/KAKAOTALK/i.test(navigator.userAgent)) { screen('크롬에서 열어 주세요', '카카오톡 안에서는 위치와 마이크가 잘 안 될 수 있어요.', h('a', { className: 'main', href: `kakaotalk://web/openExternal?url=${encodeURIComponent(here)}`, textContent: '크롬으로 열기' })); return new Promise(() => {}); }
  const app = initializeApp(LOCAL ? { ...CONFIG, projectId: 'staff-map-test', databaseURL: 'http://127.0.0.1:9000?ns=staff-map-test-default-rtdb' } : CONFIG, role), auth = getAuth(app), db = getDatabase(app); if (LOCAL) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectDatabaseEmulator(db, '127.0.0.1', 9000); }
  // 다른 회사의 자료는 휴대폰 안에서 잠가서 보내고, 받아서 연다. 저장소를 보는 사람(관리자·개발자)에게는 내용이 보이지 않는다
  const seal = sealer(), store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* 저장이 막힌 휴대폰에서는 열 때마다 적는다 */ } } };
  const send = async (path, v) => set(ref(db, path), await seal.lock(path, v)), sendAll = async map => update(ref(db), await seal.lockAll(map)), read = async path => seal.open(path, (await get(ref(db, path))).val());
  const put = (path, v) => { const k = path.split('/'), last = k.pop(); let t = tree; for (const x of k) t = t[x] ??= {}; if (v === null) delete t[last]; else t[last] = v; };
  /** 계속 듣는다. 처음 값을 받으면 끝나는 약속을 돌려준다 */
  const listen = (path, fn, onStop) => { let stop; const first = new Promise((ok, no) => { let turn = 0; stop = onValue(ref(db, path), s => { const raw = s.val(), now = seal.quick(raw), mine = ++turn; if (now) { fn(now[0]); return ok(); } seal.open(path, raw).then(v => { if (mine === turn) fn(v); ok(); }); }, e => { onStop?.(e); no(e); }); }); first.catch(() => {}); return { first, stop: () => stop() }; };
  const api = { role, sid, uid: null, ready: false, offline: false, trouble: '', onchange: () => {}, lastPos: -Infinity, hold: 0 };
  let dirty = false; const fresh = () => { if (!api.ready || dirty || api.hold) return; dirty = true; queueMicrotask(() => { dirty = false; load(); api.onchange(); }); };
  const load = () => hydrate(S, tree, { self: role === 'worker' ? api.uid : null, pics, makePlan });
  const fail = what => e => { console.warn(what, e?.code ?? e); api.trouble = `${what} 보내지 못했어요. 인터넷을 확인해 주세요.`; };
  onValue(ref(db, '.info/connected'), s => { api.offline = !s.val(); if (!api.offline) api.trouble = ''; api.onchange(); });
  api.picOf = id => pics.get(id)?.url ?? '';
  /** 사진은 볼 때 한 장씩 받는다 */
  /** 상황실이 보낸 파일의 속: 누를 때만 받아 온다 */ api.file = (site, id) => read(`files/${site}/${id}`).then(v => v?.data ?? null); api.putFile = async (site, id, v) => { const p = `files/${site}/${id}`; await set(ref(db, p), await seal.lock(p, v)); }; api.dropFile = (site, id) => set(ref(db, `files/${site}/${id}`), null).catch(() => {});
  api.pic = (site, id) => { if (pics.has(id) || wanted.has(id)) return; wanted.add(id); read(`pics/${site}/${id}`).then(v => { if (v?.url) { pics.set(id, v); fresh(); } else setTimeout(() => wanted.delete(id), 3000); }).catch(() => setTimeout(() => wanted.delete(id), 5000)); };
  api.logout = async () => { for (const k of Object.keys(localStorage)) if (k.startsWith('onj-')) store.set(k, null); await signOut(auth); location.reload(); };

  const google = new GoogleAuthProvider(); google.setCustomParameters({ prompt: 'select_account' }); // 어느 계정으로 들어갈지 늘 고르게 한다
  if (role === 'owner') {
    /** 회사 등록: 회사 정보를 먼저 적고, 신청을 누르면 구글 로그인을 거쳐 신청이 간다 */
    const firstForm = () => {
      const old = (() => { try { return JSON.parse(sessionStorage.getItem('onj-first') ?? '{}'); } catch { return {}; } })(), f = (label, id, props) => { const i = h('input', { id, value: old[id] ?? '', ...props }); return [i, h('label', { className: 'field' }, label, i)]; }, [company, cL] = f('회사 이름', 'fCompany', { maxLength: 22 }), [biz, bL] = f('사업자등록번호', 'fBiz', { inputMode: 'numeric', maxLength: 12, placeholder: '000-00-00000' }), [name, nL] = f('총괄 이름', 'fChief', { maxLength: 20 }), [phone, pL] = f('코드를 받을 전화번호', 'fTel', { type: 'tel', inputMode: 'tel', maxLength: 16, placeholder: '010-0000-0000' }), note = h('p', { className: 'err' }); note.setAttribute('role', 'status');
      const enter = async (b, sending) => { if (sending) { const t = !company.value.trim() ? '회사 이름을 적어 주세요.' : !bizNumber(biz.value) ? '사업자등록번호 열 자리를 확인해 주세요.' : !name.value.trim() ? '총괄 이름을 적어 주세요.' : !phoneText(phone.value) ? '전화번호를 010으로 시작하는 번호로 적어 주세요.' : ''; note.textContent = t; if (t) return; try { sessionStorage.setItem('onj-first', JSON.stringify({ fCompany: company.value.trim(), fBiz: biz.value, fChief: name.value.trim(), fTel: phone.value, go: true })); } catch { /* 다시 적으면 된다 */ } } b.disabled = true; note.textContent = '구글 계정을 골라 주세요'; try { await (LOCAL ? signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify(window.testUser))) : signInWithPopup(auth, google)); } catch (x) { console.warn(x?.code ?? x); b.disabled = false; note.textContent = x.code === 'auth/popup-blocked' ? '로그인 창이 막혔어요. 팝업을 허용하고 다시 눌러 주세요.' : '로그인하지 못했어요. 다시 눌러 주세요.'; } };
      screen('회사 등록', '회사 정보를 적고 신청해 주세요. 관리자가 등록하면 문자로 사용 코드가 와요. 코드를 넣어야 지도가 열려요.', cL, bL, nL, pL, h('button', { className: 'main', textContent: '회사 등록 신청하기', onclick: e => enter(e.target, true) }), note, h('p', { className: 'hint', textContent: '누르면 구글 계정을 골라요. 이 계정이 총괄이 돼요.' }), h('button', { className: 'plain', textContent: '이미 신청했어요 · 받은 코드 넣기', onclick: e => enter(e.target, false) }));
    };
    const user = await new Promise(done => onAuthStateChanged(auth, u => {
      if (u) return done(u);
      if (wantsIn) return firstForm();
      screen(wantsIn ? '회사 등록' : new URLSearchParams(location.search).has('admin') ? '관리자 K2 로그인' : '총괄 로그인', wantsIn ? '먼저 구글 계정으로 들어와 주세요. 그다음 허가를 신청할 수 있어요.' : '구글 계정으로 들어와 주세요. 근무자는 받은 링크로 들어와야 해요.', h('button', { className: 'main', textContent: '구글로 로그인', onclick: async e => { const b = e.target; b.disabled = true; try { await (LOCAL ? signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify(window.testUser))) : signInWithPopup(auth, google)); } catch (x) { b.disabled = false; $('login').querySelector('p').textContent = x.code === 'auth/unauthorized-domain' ? 'Firebase의 승인된 도메인에 이 주소가 없어요.' : x.code === 'auth/popup-blocked' ? '로그인 창이 막혔어요. 팝업을 허용하고 다시 눌러 주세요.' : '로그인하지 못했어요. 다시 눌러 주세요.'; } } }));
    }));
    api.uid = user.uid; screen('ON-지기', '근무지를 불러오고 있어요'); const val = async p => (await get(ref(db, p))).val();
    // 마스터가 아직 없으면 처음 로그인한 사람이 된다
    api.master = await get(ref(db, 'owner')).then(() => true, () => set(ref(db, 'owner'), user.uid).then(() => true, () => false));
    // 함께 맡은 행사장: 1번 총괄이 보낸 링크로 들어온다. 규칙이 예전 것이면 이 기능만 빠진다
    const mineCo = `coOf/${user.uid}`, coUntil = {}, coList = {}, alive = async id => { const o = await val(`siteOrg/${id}`); return !o || o === 'main' ? Infinity : await val(`orgs/${o}/until`).catch(() => 0) ?? 0; };
    if (own.get('co')) await enterCo(codeOf(own.get('co')));
    const coAll = Object.keys(await val(mineCo).catch(() => null) ?? {}), coIds = []; for (const id of coAll) { if (!await val(`co/${id}/${user.uid}`).catch(() => null)) { set(ref(db, `${mineCo}/${id}`), null).catch(() => {}); continue; } coUntil[id] = await alive(id); if (coUntil[id] > Date.now() && await useKey(id)) coIds.push(id); }
    /** 잠긴 행사장이면 이 휴대폰에 있는 열쇠로 연다. 열쇠가 없으면 새 링크를 받아야 한다 */
    async function useKey(id) { const k = store.get(`onj-s-${id}`); if (k) await seal.add(id, un64(k)); const x = await val(`lobby/${id}`).catch(() => null); if (!x?.e || k && !(await seal.open(`lobby/${id}`, x)).sealed) return true; api.lostKey = true; return false; }
    async function enterCo(c) {
      const clear = () => { history.replaceState(null, '', `${location.pathname}${location.search}`); own.delete('co'); }, x = await val(`coCodes/${c}`).catch(() => null), key = own.get('e'); if (x && own.get('t')) Object.assign(x, { title: own.get('t').slice(0, 40), name: (own.get('n') ?? '').slice(0, 20) }); if (x && key) store.set(`onj-s-${x.site}`, key);
      if (!x) { if (!Object.keys(await val(mineCo).catch(() => null) ?? {}).length) await new Promise(ok => screen('쓸 수 없는 링크예요', '이미 썼거나 7일이 지났어요. 1번 총괄에게 새 링크를 받아 주세요.', h('button', { className: 'main', textContent: '처음 화면으로', onclick: ok }))); return clear(); }
      if (await val(`siteOrg/${x.site}`).then(async o => (!o || o === 'main' ? api.master : await val(`chiefs/${user.uid}`) === o))) { await new Promise(ok => screen('내 행사장이에요', `“${x.title}”은 이미 회원님이 1번 총괄이에요. 이 링크는 함께 맡을 다른 사람에게 보내 주세요.`, h('button', { className: 'main', textContent: '알겠어요', onclick: ok }))); return clear(); }
      await new Promise(ok => { const i = h('input', { maxLength: 20, value: x.name, id: 'coName' }), note = h('p', { className: 'err' }); screen(`“${x.title}” 총괄로 들어가기`, '1번 총괄이 함께 맡아 달라고 했어요. 어느 도시에 있어도 이 행사장을 보고 관리할 수 있어요.', h('label', { className: 'field' }, '내 이름', i), h('button', { className: 'main', textContent: '들어가기', onclick: async () => { const n = i.value.trim(); if (!n) return void (note.textContent = '이름을 적어 주세요.'); try { await update(ref(db), { [`co/${x.site}/${user.uid}`]: { name: key ? '총괄' : n, code: c, at: Date.now(), ...(key && { e: (await (async () => { await seal.add(x.site, un64(key)); return seal.lock(`co/${x.site}/${user.uid}`, { label: n }); })()).e }) }, [`${mineCo}/${x.site}`]: true, [`coCodes/${c}`]: null }); ok(); } catch (e) { console.warn(e?.code ?? e); note.textContent = '들어가지 못했어요. 1번 총괄에게 새 링크를 받아 주세요.'; } } }), note); });
      clear(); screen('ON-지기', '근무지를 불러오고 있어요');
    }
    /** [회사 등록하기]로 왔는데 이 휴대폰이 이미 총괄이나 관리자로 로그인돼 있으면, 지도로 보내지 않는다 */
    const already = (who, done = false) => new Promise(() => screen('회사 등록', `이 휴대폰은 지금 ${who}로 로그인돼 있어요. 새로 등록할 회사는 그 회사 사람의 구글 계정으로 신청해야 해요. 등록이 끝나기 전에는 지도가 열리지 않아요.`, h('button', { className: 'main', textContent: '다른 구글 계정으로 회사 등록하기', onclick: async () => { for (const k of Object.keys(localStorage)) if (k.startsWith('onj-')) store.set(k, null); await signOut(auth); location.reload(); } }), ...(done ? [h('button', { className: 'plain', textContent: '등록이 끝난 회사예요 · 총괄로 들어가기', onclick: () => { location.replace(`${location.pathname}${location.search.replace(/&(join|admin)/g, '')}`); } })] : []), ...(api.master ? [h('button', { className: 'plain', textContent: '등록할 회사에 주소 보내기', onclick: async e => { const t = `ON-지기 회사 등록 주소예요. 구글로 로그인하고 사업자등록번호를 넣어 허가를 신청해 주세요.\n${location.origin}${location.pathname}?live&join`; try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); e.target.textContent = '주소를 복사했어요'; } } catch { /* 보내기를 그만둔 것 */ } } })] : [])));
    if (wantsIn && api.master) await already('관리자 K2');
    let org = 'main';
    if (!api.master) {
      org = await val(`chiefs/${user.uid}`); const mine = org && await val(`orgs/${org}`).catch(() => null);
      if (!mine || !(mine.until > Date.now())) { if (!coIds.length || wantsIn) { if (api.lostKey && !wantsIn) return (screen('이 휴대폰에는 열쇠가 없어요', '맡은 행사장의 자료가 잠겨 있어요. 1번 총괄에게 총괄 링크를 다시 받아 이 휴대폰에서 열어 주세요.', h('button', { className: 'plain', textContent: '다른 계정으로 로그인', onclick: api.logout })), new Promise(() => {})); return door(mine); } org = null; }
      if (wantsIn && org) await already(`“${mine.name}” 총괄`, true);
      api.org = org ? mine : { name: '함께 맡은 행사장', until: Infinity }; if (org) onValue(ref(db, `orgs/${org}`), s => { if (s.exists()) api.org = s.val(); }, () => { if (!api.leaving) location.reload(); });
    }
    /** 회사 등록: 관리자에게 신청하고, 관리자가 만들어 준 코드를 넣어야 쓸 수 있다 */
    async function door(old) {
      const f = (label, props) => { const i = h('input', props); return [i, h('label', { className: 'field' }, label, i)]; }, asked = await val(`orgAsks/${user.uid}`).catch(() => null), had = asked && splitAsk(asked);
      const [biz, bizL] = f('사업자등록번호', { id: 'dBiz', inputMode: 'numeric', maxLength: 12, placeholder: '000-00-00000', value: bizText(asked?.biz ?? old?.biz ?? '') }), [company, companyL] = f('회사 이름', { id: 'dCompany', maxLength: 22, value: had?.company ?? old?.name ?? '' }), [name, nameL] = f('총괄 이름', { id: 'dName', maxLength: 20, value: had?.name ?? old?.chiefName ?? '' }), [phone, phoneL] = f('코드를 받을 전화번호', { id: 'dPhone', type: 'tel', inputMode: 'tel', maxLength: 16, placeholder: '010-0000-0000', value: had?.phone ?? '' }), [code, codeL] = f('받은 코드', { id: 'dCode', placeholder: '예: ABCD-2345', maxLength: 12, autocapitalize: 'characters' });
      const note = h('p', { className: 'err' }), note2 = h('p', { className: 'err' }), tell = h('div', { className: 'tellBoss', hidden: true }); for (const n of [note, note2]) n.setAttribute('role', 'status');
      const boss = await val('contact').catch(() => null);
      const after = (go = false) => {
        const t = `[ON-지기 회사 등록 신청]\n회사: ${company.value.trim()}\n사업자번호: ${bizText(bizNumber(biz.value))}\n총괄: ${name.value.trim()} ${phoneText(phone.value) ?? phone.value}\n등록하고 사용 코드를 보내 주세요.\n${location.origin}${location.pathname}?live`, href = `sms:${boss ?? ''}?body=${encodeURIComponent(t)}`; tell.hidden = false;
        tell.replaceChildren(h('b', { textContent: '신청했어요. 이제 관리자에게 문자를 보내 주세요' }), h('p', { textContent: boss ? '문자 글이 준비돼요. 보내기만 누르면 관리자에게 가요. 관리자가 등록하면 사용 코드가 문자로 와요.' : '받는 사람에 이 앱을 소개해 준 관리자를 고르세요. 관리자가 등록하면 사용 코드가 문자로 와요.' }), h('a', { className: 'main', href, textContent: '관리자에게 문자 보내기' }), ...(navigator.share ? [h('button', { className: 'plain', textContent: '카톡 등으로 알리기', onclick: () => navigator.share({ text: t }).catch(() => {}) })] : [])); tell.scrollIntoView({ block: 'center' }); if (go) location.href = href;
      };
      const askFor = async () => { const no = bizNumber(biz.value); if (!no) return void (note.textContent = '사업자등록번호 열 자리를 확인해 주세요.'); const n = name.value.trim(), c = company.value.trim().replaceAll(' · ', ' '), p = phoneText(phone.value); if (!n || !c || !p) return void (note.textContent = !c ? '회사 이름을 적어 주세요.' : !n ? '총괄 이름을 적어 주세요.' : '전화번호를 010으로 시작하는 번호로 적어 주세요.'); note.textContent = ''; try { await set(ref(db, `orgAsks/${user.uid}`), { company: `${c} · ${p}`, name: n, biz: no, ...(user.email && { mail: user.email }), at: Date.now() }); after(true); waitAsk(); } catch (e) { console.warn(e?.code ?? e); note.textContent = '신청하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'; } };
      const useCode = async () => { const c = codeOf(code.value), n = name.value.trim(); if (c.length !== 8) return void (note2.textContent = '코드 여덟 글자를 확인해 주세요.'); if (!n) return void (note2.textContent = '위 칸에 총괄 이름을 적어 주세요.'); const no = bizNumber(biz.value); if (!no) return void (note2.textContent = '위 칸에 사업자등록번호 열 자리를 적어 주세요.'); note2.textContent = '확인하고 있어요';
        try { const x = await val(`codes/${c}`); if (!x) throw new Error('none'); await update(ref(db), { ...Object.fromEntries(Object.entries({ name: x.name, chief: user.uid, chiefName: n, mail: user.email ?? null, until: Date.now() + x.days * 864e5 - 60000, code: c, biz: no }).map(([k, v]) => [`orgs/${x.org}/${k}`, v])), [`chiefs/${user.uid}`]: x.org, [`codes/${c}`]: null }); await set(ref(db, `orgAsks/${user.uid}`), null).catch(() => {}); /* 등록이 끝났으니 이제 총괄 화면으로 */ location.replace(`${location.pathname}${location.search.replace(/&(join|admin)/g, '')}`); if (!wantsIn) location.reload(); } catch (e) { console.warn(e?.code ?? e); note2.textContent = '쓸 수 없는 코드예요. 이미 썼거나 잘못 적었을 수 있어요.'; } };
      screen('회사 등록', old ? `${old.name}의 사용 기간이 끝났어요. 하루 안에 새 코드를 받으면 이어서 쓸 수 있고, 그 뒤에는 자료가 모두 지워져요.` : '회사를 등록하고 관리자에게 사용 코드를 받아야 쓸 수 있어요.', h('h3', { textContent: '① 회사 등록 신청하기' }), companyL, bizL, nameL, phoneL, h('button', { className: 'main', textContent: had ? '다시 신청하기' : '회사 등록 신청하기', onclick: askFor }), note, tell, h('h3', { textContent: '② 받은 사용 코드 넣기' }), codeL, h('button', { className: 'main', textContent: '코드로 시작하기', onclick: useCode }), note2, h('button', { className: 'plain', textContent: '다른 계정으로 로그인', onclick: api.logout })); if (had) after();
      let waiting = false; function waitAsk() { if (waiting) return; waiting = true; onValue(ref(db, `orgAsks/${user.uid}`), s => { if (waiting && !s.exists()) { waiting = false; $('login').querySelector('p').textContent = '관리자가 신청을 확인했어요. 등록됐다면 문자로 온 사용 코드를 아래에 넣어 주세요.'; $('dCode')?.focus(); } }); }
      if (had) waitAsk(); try { const x = JSON.parse(sessionStorage.getItem('onj-first') ?? 'null'); sessionStorage.removeItem('onj-first'); if (x?.go) { company.value = x.fCompany; biz.value = x.fBiz; name.value = x.fChief; phone.value = x.fTel; askFor(); } } catch { /* 직접 신청하면 된다 */ }
      if (old) onValue(ref(db, `orgs/${org}/until`), s => { if (s.val() > Date.now()) location.reload(); });
      return new Promise(() => {});
    }
    // 회사 비밀번호: 처음 한 번 만들고, 다른 휴대폰에서는 적어야 열린다
    api.siteKeys = new Map(); let orgKey = null; const addSite = async id => { if (orgKey && !seal.has(id)) { const k = await siteKey(orgKey, id); api.siteKeys.set(id, b64(k)); await seal.add(id, k); } };
    if (org && org !== 'main') orgKey = await openCompany();
    async function openCompany() {
      const slot = `onj-o-${org}`, had = store.get(slot), lock = api.org.lock, field = (label, id) => { const i = h('input', { type: 'password', id, maxLength: 60, autocomplete: 'off' }); return [i, h('label', { className: 'field' }, label, i)]; }; if (had && lock) return un64(had);
      if (lock) return new Promise(ok => { const [i, l] = field('회사 비밀번호', 'kPass'), note = h('p', { className: 'err' }), b = h('button', { className: 'main', textContent: '열기', onclick: async () => { b.disabled = true; note.textContent = '확인하고 있어요'; const k = await openKey(lock, i.value); b.disabled = false; if (!k) return void (note.textContent = '비밀번호가 달라요. 다시 적어 주세요.'); store.set(slot, b64(k)); screen('ON-지기', '근무지를 불러오고 있어요'); ok(k); } }); note.setAttribute('role', 'status'); i.onkeydown = e => { if (e.key === 'Enter') b.click(); };
        const wipe = h('button', { className: 'plain', textContent: '비밀번호를 잊었어요', onclick: async () => { if (!wipe.dataset.sure) { wipe.dataset.sure = 1; note.textContent = '비밀번호는 아무도 다시 알려 줄 수 없어요. 새로 시작하면 이 회사의 행사장, 근무자, 기록이 모두 지워져요.'; wipe.textContent = '모두 지우고 새로 시작하기'; return; } wipe.disabled = true; try { for (const id of Object.keys(await val(`orgSites/${org}`) ?? {})) { await set(ref(db, `cast/${id}`), null).catch(() => {}); await update(ref(db), { ...Object.fromEntries(ROOTS.map(r => [`${r}/${id}`, null])), [`orgSites/${org}/${id}`]: null, [`siteOrg/${id}`]: null }); } await set(ref(db, `orgs/${org}/lock`), null); location.reload(); } catch (e) { console.warn(e?.code ?? e); wipe.disabled = false; note.textContent = '지우지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'; } } });
        screen(`${api.org.name}`, '이 회사의 근무 자료는 비밀번호로 잠겨 있어요. 앱 관리자도 볼 수 없어요.', l, b, note, wipe, h('button', { className: 'plain', textContent: '다른 계정으로 로그인', onclick: api.logout })); });
      return new Promise(ok => { const [i, l] = field('새 비밀번호 (여덟 글자 넘게)', 'kNew'), [i2, l2] = field('한 번 더', 'kAgain'), note = h('p', { className: 'err' }), b = h('button', { className: 'main', textContent: '비밀번호 만들기', onclick: async () => { const bad = weakPass(i.value) ?? (i.value !== i2.value ? '두 비밀번호가 달라요.' : null); if (bad) return void (note.textContent = bad); b.disabled = true; note.textContent = '자료를 잠그고 있어요'; try { const k = newKey(); await set(ref(db, `orgs/${org}/lock`), await lockKey(k, i.value)); store.set(slot, b64(k)); screen('ON-지기', '근무지를 불러오고 있어요'); ok(k); } catch (e) { console.warn(e?.code ?? e); b.disabled = false; note.textContent = '만들지 못했어요. 관리자가 자물쇠 규칙을 새로 넣어야 해요.'; } } }); note.setAttribute('role', 'status');
        screen(`${api.org.name} 비밀번호 만들기`, '근무자 이름, 위치, 대화, 사진을 이 비밀번호로 잠가요. 앱 관리자와 다른 회사는 볼 수 없어요.', l, l2, h('p', { className: 'hint', textContent: '잊어버리면 아무도 되찾아 줄 수 없고, 자료를 모두 지우고 새로 시작해야 해요. 꼭 적어 두세요.' }), b, note); });
    }
    /** 비밀번호가 생기기 전에 만든 행사장을 잠근다 */
    const closeOld = async id => { const x = await val(`lobby/${id}`); if (!x || x.e) return; for (const root of ROOTS.filter(r => r !== 'pics')) { const v = await val(`${root}/${id}`); const list = units(root, id, v); if (list.length) await sendAll(Object.fromEntries(list)); } for (const m of Object.keys(await val(`log/${id}`) ?? {})) { const p = await val(`pics/${id}/${m}`).catch(() => null); if (p && !p.e) await send(`pics/${id}/${m}`, p); } };
    // 실시간 영상: 상황실은 켜져 있는 영상을 보기만 한다. 규칙이 예전 것이면 이 기능만 빠진다
    const castOf = {}, castStop = new Map(); api.casts = () => liveCasts(castOf); api.oncast = () => {};
    const watchCast = id => { if (castStop.has(id)) return; const l = listen(`cast/${id}`, v => { castOf[id] = v; api.oncast(); }, () => { castStop.delete(id); delete castOf[id]; }); castStop.set(id, l); };
    /** 근무자가 보낸 목소리. 1분 반 뒤에 저장소에서 지워지고, 이 휴대폰은 최근 것만 기억한다 */
    /** 근무자가 찍어 보낸 영상 가운데 조각이 다 온 것 */
    api.videosIn = () => Object.entries(castOf).flatMap(([site, people]) => Object.entries(people ?? {}).flatMap(([w, c]) => Object.keys(c?.ans ?? {}).filter(k => k[0] === 'c' && `${c.ans[k]}`[0] === '{').map(k => { const v = glue(c.ans, k.slice(1)); return v && { ...v, id: k.slice(1), w, site }; }).filter(Boolean)));
    api.clipOf = (site, who, id) => castOf[site]?.[who]?.ans?.[`v${id}`] ?? null;
    /** 상황실 목소리: 모두에게는 행사장 칸 하나, 한 사람에게는 그 사람 칸 하나. 새것이 앞의 것을 덮는다 */
    api.sendVoice = (site, who, id, url) => { const p = who ? `to/${site}/${who}/voice` : `map/${site}/voice`; clearTimeout(api.sendVoice[p]); api.sendVoice[p] = setTimeout(() => set(ref(db, p), null).catch(() => {}), 12e4); return send(p, { id, url, at: Date.now() }).catch(fail('목소리를')); };
    api.askCast = async (c, sdp) => { const rid = crypto.randomUUID().slice(0, 18), p = `cast/${c.site}/${c.id}/ask/${rid}`; await send(p, sdp); onDisconnect(ref(db, p)).remove().catch(() => {}); return rid; };
    api.leaveCast = (c, rid) => { onDisconnect(ref(db, `cast/${c.site}/${c.id}/ask/${rid}`)).cancel().catch(() => {}); set(ref(db, `cast/${c.site}/${c.id}/ask/${rid}`), null).catch(() => {}); };
    const coStop = new Map(), watchCo = id => { if (!coStop.has(id)) coStop.set(id, listen(`co/${id}`, v => { coList[id] = v ?? null; if (api.ready) api.onchange(); }, () => { coStop.delete(id); delete coList[id]; })); };
    /** 행사장을 없앨 때: 영상 쪽지와 함께 맡은 총괄도 지운다 */
    const dropCasts = async ids => { await dropLive(ids); await Promise.all(ids.filter(id => coStop.has(id)).map(id => update(ref(db), { [`co/${id}`]: null, ...Object.fromEntries(Object.keys(coList[id] ?? {}).map(u => [`coOf/${u}/${id}`, null])) }).catch(() => {}))); };
    const dropLive = ids => Promise.all(ids.flatMap(id => [set(ref(db, `cast/${id}`), null).catch(() => {}), set(ref(db, `chiefPos/${id}`), null).catch(() => {}), set(ref(db, `files/${id}`), null).catch(() => {})]));
    const open = new Map(), making = new Set(), PER = ROOTS.filter(r => r !== 'pics');
    const watch = id => { if (open.has(id)) return open.get(id).first; watchCast(id); watchCo(id); const L = PER.map(r => listen(`${r}/${id}`, v => { put(`${r}/${id}`, v); fresh(); }, e => { console.warn(r, e?.code); if (open.has(id) && !api.leaving) location.reload(); })), first = Promise.all(L.map(l => l.first)); open.set(id, { L, first }); /* 다 받기 전의 반쪽 내용으로 고쳐 쓰지 않는다 */ api.hold++; const done = () => { api.hold--; if (!api.hold && api.ready) api.push(); fresh(); }; first.then(done, done); return first; };
    const unwatch = id => { const x = open.get(id); open.delete(id); x?.L.forEach(l => l.stop()); castStop.get(id)?.stop(); castStop.delete(id); delete castOf[id]; for (const r of PER) put(`${r}/${id}`, null); };
    const oldRules = e => { console.warn(e?.code ?? e); screen('자물쇠 규칙을 새로 넣어 주세요', api.master ? 'Firebase에 넣은 규칙이 예전 것이에요. 아래를 눌러 규칙을 다시 복사해 붙여 넣고 게시한 뒤 새로고침해 주세요.' : '연결하지 못했어요. 잠시 뒤 다시 해 주세요.', ...(api.master ? [h('a', { className: 'main', href: '../firebase/', textContent: '규칙 넣으러 가기' })] : []), h('button', { className: 'plain', textContent: '새로고침', onclick: () => location.reload() })); return new Promise(() => {}); };
    try {
    let ids = org ? Object.keys(await val(`orgSites/${org}`) ?? {}) : [];
    if (api.master && !ids.length) { const old = Object.keys(await val('lobby').catch(() => null) ?? {}); for (const id of old) await update(ref(db), { [`siteOrg/${id}`]: org, [`orgSites/${org}/${id}`]: true }); ids = old; } // 회사 기능이 생기기 전에 만든 근무지
    for (const id of ids) { await addSite(id); if (orgKey) await closeOld(id); }
    await Promise.all([...ids, ...coIds].map(watch)); listen(mineCo, v => { const now = Object.keys(v ?? {}); if (api.ready && !api.leaving && (now.some(id => !coAll.includes(id)) || coIds.some(id => !now.includes(id)))) location.reload(); }, () => {}); for (const id of coIds) { const o = await val(`siteOrg/${id}`); if (o && o !== 'main') listen(`orgs/${o}/until`, t => { coUntil[id] = t ?? 0; }); }
    if (org) listen(`orgSites/${org}`, v => { for (const id of Object.keys(v ?? {})) if (!making.has(id)) addSite(id).then(() => watch(id)); });
    load(); const old = stale(tree, Date.now()); if (Object.keys(old).length) await update(ref(db), old);
    } catch (e) { return oldRules(e); }
    /** 행사장마다 1번 총괄인지, 함께 맡은 총괄은 몇 번째인지 */
    api.canMake = !!org; api.first = id => !coIds.includes(id); api.coOf = id => Object.entries(coList[id] ?? {}).sort((a, b) => a[1].at - b[1].at).map(([uid, x]) => ({ uid, name: x.label ?? x.name, me: uid === user.uid })); api.turn = id => api.first(id) ? 0 : 1 + Math.max(0, api.coOf(id).findIndex(x => x.me));
    api.inviteCo = async (x, name) => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', c = [...crypto.getRandomValues(new Uint32Array(8))].map(n => A[n % A.length]).join(''); const key = api.siteKeys.get(x.id); await set(ref(db, `coCodes/${c}`), { site: x.id, title: key ? '행사장' : x.name, name: key ? '총괄' : name, at: Date.now() }); return `${location.origin}${location.pathname}${location.search.replace(/&(join|admin)/g, '') || '?live'}#co=${c}${key ? `&e=${key}&t=${encodeURIComponent(x.name)}&n=${encodeURIComponent(name)}` : ''}`; };
    /** 총괄을 빼면 모든 행사장에서 함께 빠진다. 1번 총괄만 할 수 있다 */
    api.dropCo = async (id, uid) => { shared.off.add(uid); const ids = [...open.keys()].filter(x => api.first(x)), out = {}; for (const x of ids) { if (coList[x]?.[uid]) { out[`co/${x}/${uid}`] = null; out[`coOf/${uid}/${x}`] = null; } for (const k of Object.keys(tree.office?.[x]?.coPass ?? {})) if (k.startsWith(`${uid}~`)) out[`office/${x}/coPass/${k}`] = null; } for (const x of ids) set(ref(db, `chiefPos/${x}/${uid}`), null).catch(() => {}); if (Object.keys(out).length) await update(ref(db), out); };
    /** 2번부터의 총괄 위치는 1번 총괄에게 늘 보인다(맡을 때 알리고 동의를 받는다). 다른 총괄에게 보일지는 1번 총괄이 정하고, 저장소 규칙이 지킨다. 1번 총괄의 위치는 보내지 않는다 */
    let shownAt = 0, shownPos = null; const seat = `chiefPos/${coIds[0]}/${user.uid}/pos`, spots = {}, eyes = new Map(); api.isCo = () => !org && coIds.length > 0; api.oldRules = false;
    api.showMe = async pos => { if (!api.isCo()) return; const t = Date.now(); if (!pos) { shownAt = 0; shownPos = null; onDisconnect(ref(db, seat)).cancel().catch(() => {}); return set(ref(db, seat), null).catch(() => {}); } const moved = shownPos ? Math.hypot((pos.lat - shownPos.lat) * 111000, (pos.lng - shownPos.lng) * 88000) : 1e9; if (t - shownAt < 10000 || moved < 10 && t - shownAt < 12e4) return; if (!shownAt) onDisconnect(ref(db, seat)).remove().catch(() => {}); shownAt = t; shownPos = pos; try { await send(seat, { lat: +pos.lat.toFixed(5), lng: +pos.lng.toFixed(5), at: t }); } catch (e) { api.oldRules = true; throw e; } };
    /* 1번 총괄은 행사장마다 통째로, 다른 총괄은 보이게 해 둔 사람 것만 듣는다. 숨김에서 보임으로 바뀌는 때를 위해 30초마다 다시 해 본다 */
    const eye = (k, path, id, uid) => { if (eyes.has(k)) return; const at = Date.now(); eyes.set(k, { at, l: listen(path, v => { if (uid) (spots[id] ??= {})[uid] = v; else spots[id] = v ?? {}; }, () => { if (uid) { if (spots[id]) delete spots[id][uid]; } else { delete spots[id]; api.oldRules = true; } eyes.set(k, { at, off: true }); }) }); };
    api.look = () => { const t = Date.now(); for (const [k, e] of eyes) if (e.off && t - e.at > 30000) eyes.delete(k); for (const id of open.keys()) if (org && api.first(id)) { if (Object.keys(coList[id] ?? {}).length) eye(id, `chiefPos/${id}`, id); } else for (const c of api.coOf(id)) if (!c.me) eye(`${id}/${c.uid}`, `chiefPos/${id}/${c.uid}`, id, c.uid); };
    api.chiefs = () => { const out = new Map(), t = Date.now(); for (const [id, l] of Object.entries(spots)) for (const [uid, x] of Object.entries(l ?? {})) { const i = api.coOf(id).findIndex(c => c.uid === uid), p = x?.pos; if (uid === user.uid || i < 0 || !(p?.at > t - 3e5) || p.lat == null) continue; if (!(out.get(uid)?.at > p.at)) out.set(uid, { uid, no: i + 2, name: api.coOf(id)[i].name, lat: p.lat, lng: p.lng, at: p.at }); } return [...out.values()]; };
    api.shown = uid => Object.values(spots).some(l => l?.[uid]?.show === true);
    api.setShown = async (uid, on) => { const ids = [...open.keys()].filter(id => api.first(id) && coList[id]?.[uid]); await Promise.all(ids.map(id => set(ref(db, `chiefPos/${id}/${uid}/show`), on))); };
    api.leaveCo = async () => { await api.showMe(null); const out = {}; for (const id of coIds) { out[`co/${id}/${user.uid}`] = null; out[`coOf/${user.uid}/${id}`] = null; } await update(ref(db), out); location.reload(); };
    /** 함께 맡는 총괄은 모든 행사장을 본다. 1번 총괄의 앱이 빠진 행사장의 들어갈 쪽지를 이미 함께 보는 행사장에 남기고, 그 총괄의 앱이 저절로 받아 들어간다 */
    const shared = { off: new Set(), busy: false, at: 0, done: new Set() }, newCo = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; return [...crypto.getRandomValues(new Uint32Array(8))].map(n => A[n % A.length]).join(''); };
    api.shareAll = async () => {
      const t = Date.now(); if (!api.ready || shared.busy || t - shared.at < 4000) return; shared.at = t; shared.busy = true;
      try {
        if (org) { const ids = [...open.keys()].filter(id => api.first(id) && S.sites.some(x => x.id === id)); for (const base of ids) for (const [uid, who] of Object.entries(coList[base] ?? {})) { if (shared.off.has(uid)) continue; for (const id of ids) { if (id === base || coList[id]?.[uid] || !coStop.has(id) || coList[id] === undefined) continue; const k = `${uid}~${id}`; if (ids.some(b => tree.office?.[b]?.coPass?.[k]?.at > t - 5 * 864e5)) continue; const code = newCo(), x = S.sites.find(y => y.id === id), key = api.siteKeys.get(id) ?? null; await set(ref(db, `coCodes/${code}`), { site: id, title: key ? '행사장' : (x.name || '행사장').slice(0, 40), name: key ? '총괄' : (who.label ?? who.name).slice(0, 20), at: Date.now() }); const p = { code, name: who.label ?? who.name, at: Date.now(), ...(key && { key }) }; put(`office/${base}/coPass/${k}`, p); await send(`office/${base}/coPass/${k}`, p); } } }
        for (const base of coIds) for (const [k, p] of Object.entries(tree.office?.[base]?.coPass ?? {})) { const [uid, id] = k.split('~'); if (uid !== user.uid || coIds.includes(id) || shared.done.has(p.code) || !(p.at > t - 6.5 * 864e5)) continue; shared.done.add(p.code); if (p.key) { store.set(`onj-s-${id}`, p.key); await seal.add(id, un64(p.key)); } await update(ref(db), { [`co/${id}/${uid}`]: { name: p.key ? '총괄' : p.name, code: p.code, at: Date.now(), ...(p.key && { e: (await seal.lock(`co/${id}/${uid}`, { label: p.name })).e }) }, [`${mineCo}/${id}`]: true, [`coCodes/${p.code}`]: null }); await set(ref(db, `office/${base}/coPass/${k}`), null).catch(() => {}); }
      } catch (e) { console.warn('share', e?.code ?? e); } finally { shared.busy = false; }
    };
    if (!S.sites.length) board.addSite({ name: api.master ? '내 행사장' : `${api.org.name} 행사장`, kind: 'outdoor', center }); // 포지션 없이 시작하고, 총괄이 있는 곳으로 옮겨진다
    api.push = () => {
      if (!api.ready || api.hold) return; if (!api.master && !(api.org.until > Date.now()) || coIds.some(id => !(coUntil[id] > Date.now()))) return location.reload();
      const c = changes(ownerView(S, tree), tree); if (org) for (const x of S.sites) if (!open.has(x.id) && !making.has(x.id)) { making.add(x.id); addSite(x.id).then(() => update(ref(db), { [`siteOrg/${x.id}`]: org, [`orgSites/${org}/${x.id}`]: true })).then(async () => { const all = changes(ownerView(S, tree), tree); await sendAll(Object.fromEntries(Object.entries(all).filter(([p]) => p.split('/')[1] === x.id))); await watch(x.id); making.delete(x.id); }).catch(e => { making.delete(x.id); fail('새 근무지를')(e); }); }
      const go = Object.fromEntries(Object.entries(c).filter(([p]) => open.has(p.split('/')[1]))); if (Object.keys(go).length) { const locked = Object.keys(go).some(p => seal.has(p.split('/')[1])); if (locked) for (const [p, v] of Object.entries(go)) put(p, v); /* 잠그는 동안 같은 것을 또 보내지 않게 */ sendAll(go).catch(fail('바뀐 내용을')); }
    };
    api.erase = async id => { unwatch(id); await dropCasts([id]); coStop.get(id)?.stop(); coStop.delete(id); await update(ref(db), { ...Object.fromEntries(ROOTS.map(r => [`${r}/${id}`, null])), [`orgSites/${org}/${id}`]: null, [`siteOrg/${id}`]: null }); };
    /** 내보낸 사람의 영상 쪽지와 받은 지시 칸을 비운다. 나머지는 push가 정리한다 */
    api.cutOff = async (s, id) => { await set(ref(db, `cast/${s}/${id}`), null).catch(() => {}); };
    /** 고른 기록만 지운다: { log: [번호], notices: [지시] } */
    api.dropRecords = async (s, gone) => { const kept = keptPics(tree), out = {}; for (const m of gone.log) { out[`log/${s}/${m}`] = out[`answers/${s}/${m}`] = out[`office/${s}/calls/${m}`] = null; if (!kept.has(m)) out[`pics/${s}/${m}`] = null; } for (const n of gone.notices) { out[n.to === 'all' ? `notices/${s}/${n.id}` : `to/${s}/${n.to}/notices/${n.id}`] = null; out[`read/${s}/${n.id}`] = null; } for (const p of Object.keys(out)) put(p, null); if (Object.keys(out).length) await update(ref(db), out); };
    /** 근무자 한 사람과 그 사람이 남긴 것을 지운다 */
    api.dropWorker = async id => { const w = board.find(id); if (!w) return; const s = w.site, kept = keptPics(tree), e = S.roster.filter(x => x.used === id).map(x => x.id), gone = board.dropWorker(id); await set(ref(db, `cast/${s}/${id}`), null).catch(() => {}); await update(ref(db), Object.fromEntries([...['requests', 'members', 'to', 'live'].map(r => `${r}/${s}/${id}`), ...e.map(x => `office/${s}/roster/${x}`), ...gone.flatMap(m => [`log/${s}/${m}`, `answers/${s}/${m}`, `office/${s}/calls/${m}`, ...(kept.has(m) ? [] : [`pics/${s}/${m}`])])].map(p => [p, null]))); };
    const EMPTY = (o, id) => ({ ...Object.fromEntries(ROOTS.map(r => [`${r}/${id}`, null])), [`orgSites/${o}/${id}`]: null, [`siteOrg/${id}`]: null });
    /** 총괄이 다 쓰고 나갈 때: 근무지, 근무자, 기록, 등록까지 모두 지운다 */
    api.finish = async () => { api.leaving = true; const mine = Object.keys(await val(`orgSites/${org}`) ?? {}); api.ready = false; for (const id of [...open.keys()]) unwatch(id); await dropCasts(mine); await update(ref(db), Object.assign({ [`orgs/${org}`]: null, [`chiefs/${user.uid}`]: null }, ...mine.map(id => EMPTY(org, id)))); await signOut(auth); location.href = location.pathname; };
    api.link = (x, e) => `${location.origin}${location.pathname}${location.search.replace(/&(join|admin)/g, '') || '?live'}#s=${x.id}${e ? `&k=${e.id}&p=${e.post}&n=${encodeURIComponent(e.name)}` : ''}${api.siteKeys.has(x.id) ? `&e=${api.siteKeys.get(x.id)}` : ''}`;
    if (api.master) {
      const M = api.companies = { orgs: {}, codes: {}, asks: {} }; const wiping = new Set(); for (const [k, p] of [['orgs', 'orgs'], ['codes', 'codes'], ['asks', 'orgAsks']]) listen(p, v => { M[k] = v ?? {}; api.onchange(); });
      /* 끝난 지 하루가 지나면 저절로 지운다 */ const sweep = () => { for (const [o, x] of Object.entries(M.orgs)) if (x.until > 0 && x.until < Date.now() - 864e5 && !wiping.has(o)) { wiping.add(o); api.wipe(o).catch(e => { console.warn(e?.code ?? e); wiping.delete(o); }); } }; setTimeout(sweep, 5000); setInterval(sweep, 6e5);
      /** 기간이 끝난 회사의 자료를 지운다(내용은 관리자도 볼 수 없다) */
      api.wipe = async o => { if (!(M.orgs[o]?.until < Date.now())) return; const mine = Object.keys(await val(`orgSites/${o}`) ?? {}), chief = M.orgs[o].chief; await dropCasts(mine); await update(ref(db), Object.assign({}, ...mine.map(id => EMPTY(o, id)))); await update(ref(db), { [`orgs/${o}`]: null, ...(chief && { [`chiefs/${chief}`]: null }) }); };
      const newId = () => `o${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36)}`;
      /** 한 번만 쓸 수 있는 코드. 쓰기 시작한 때부터 days일 동안 쓴다 */
      api.makeCode = async (name, days, o = newId(), who = {}) => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', c = [...crypto.getRandomValues(new Uint32Array(8))].map(n => A[n % A.length]).join(''); await set(ref(db, `codes/${c}`), { org: o, name, days, at: Date.now(), ...who }); return c; };
      api.contact = await val('contact').catch(() => null); api.setContact = n => set(ref(db, 'contact'), n).then(() => { api.contact = n; });
      api.dropCode = c => set(ref(db, `codes/${c}`), null); api.setUntil = (o, t) => set(ref(db, `orgs/${o}/until`), t);
      /* 신청을 허가하면 그 사람만의 코드가 만들어진다. 코드를 넣어야 시작된다 */ api.allow = async (uid, a, days) => { const x = splitAsk(a), had = Object.keys(M.orgs).find(o => M.orgs[o].chief === uid), c = await api.makeCode(had ? M.orgs[had].name : x.company, days, had ?? newId(), { who: x.name, phone: x.phone, ...(a.biz && { biz: a.biz }) }); await api.deny(uid); return c; }; api.deny = uid => set(ref(db, `orgAsks/${uid}`), null);
    }
  } else {
    try { api.uid = (await new Promise(ok => { const off = onAuthStateChanged(auth, u => { off(); ok(u); }); }) ?? (await signInAnonymously(auth)).user).uid; } catch (e) { screen('연결하지 못했어요', '인터넷을 확인하고 다시 열어 주세요.', h('button', { className: 'main', textContent: '다시 하기', onclick: () => location.reload() })); return new Promise(() => {}); }
    const me = api.uid, inside = {}; let state = null, watching = null;
    /** 허락받은 뒤에 열리는 것들 */
    const enter = async () => { const L = [[`map/${sid}`], [`members/${sid}`], [`to/${sid}/${me}`], [`notices/${sid}`], [`marks/${sid}`]].map(([p]) => inside[p] ??= listen(p, v => { put(p, v); fresh(); }, () => { delete inside[p]; })); await Promise.all(L.map(l => l.first)); };
    const leave = () => { for (const k of Object.keys(inside)) { inside[k].stop(); delete inside[k]; } watching?.stop(); watching = null; for (const p of [`map/${sid}`, `to/${sid}/${me}`, `notices/${sid}`, `marks/${sid}`, `live/${sid}`]) put(p, null); };
    { const slot = `onj-s-${sid}`, k = own.get('e') ?? store.get(slot); if (k) { try { await seal.add(sid, un64(k)); store.set(slot, k); } catch { /* 아래에서 알린다 */ } } }
    try { await listen(`lobby/${sid}`, v => { put(`lobby/${sid}`, v); fresh(); }).first; } catch { /* 아래에서 알린다 */ }
    if (!tree.lobby?.[sid]) { screen('이 링크는 쓸 수 없어요', '근무지가 없어졌거나 주소가 잘못됐어요. 총괄 팀장에게 새 링크를 받아 주세요.'); return new Promise(() => {}); }
    if (tree.lobby[sid].sealed) { screen('링크가 온전하지 않아요', '주소가 잘렸거나 예전 링크예요. 총괄에게 링크를 다시 받아 처음부터 끝까지 눌러 주세요.'); return new Promise(() => {}); }
    const boss = (await get(ref(db, `siteOrg/${sid}`))).val(); if (boss && boss !== 'main') { let until = null; const closed = () => screen('지금은 쓸 수 없어요', '이 회사의 사용 기간이 끝났어요. 총괄 팀장에게 알려 주세요. 위치는 보내지 않아요.'), check = () => { if (until > Date.now()) return false; if (api.ready) location.reload(); return true; }; await listen(`orgs/${boss}/until`, v => { until = v ?? 0; check(); }).first; if (check()) { closed(); onValue(ref(db, `orgs/${boss}/until`), s => { if (s.val() > Date.now()) location.reload(); }); return new Promise(() => {}); } setInterval(check, 30000); }
    await listen(`requests/${sid}/${me}`, v => { put(`requests/${sid}/${me}`, v); fresh(); }).first;
    const mine = await read(`members/${sid}/${me}`);
    if (mine?.state === 'ok') { state = 'ok'; await enter(); put(`live/${sid}/${me}`, await read(`live/${sid}/${me}`)); } else put(`members/${sid}/${me}`, mine);
    // 앱을 닫거나 화면을 끄면 바로 '꺼짐'으로 표시되게 한다
    const mark = ref(db, `live/${sid}/${me}/seen`), off = () => { if (board.find(me)?.consent) set(mark, 1).catch(() => {}); };
    onValue(ref(db, '.info/connected'), s => { if (s.val()) onDisconnect(mark).set(1).catch(() => {}); }); addEventListener('pagehide', off); document.addEventListener('visibilitychange', () => { const w = board.find(me); if (document.visibilityState === 'hidden') off(); else if (w?.consent) { w.seen = Date.now(); api.lastPos = -Infinity; set(mark, w.seen).catch(() => {}); } });
    /** 실시간 영상 보내기. 상황실이 보겠다고 하면 onAsk가 불린다 */
    let castWatch = null; const castRef = ref(db, `cast/${sid}/${me}`);
    api.castOn = async onAsk => { await set(castRef, null); await set(ref(db, `cast/${sid}/${me}/on`), { at: Date.now() }); onDisconnect(castRef).remove().catch(() => {}); castWatch?.stop(); castWatch = listen(`cast/${sid}/${me}/ask`, v => onAsk(v ?? {}), () => {}); };
    api.castAnswer = (rid, sdp) => send(`cast/${sid}/${me}/ans/${rid}`, sdp);
    /** 찍은 영상: 조각으로 나눠 올리고 2분 뒤에 지운다 */
    api.sendVideo = async (id, { head, parts }) => { const at = k => `cast/${sid}/${me}/ans/c${id}${k}`, keys = [...parts.keys()].map(i => `_${i}`).concat(''), wipe = () => Promise.all(keys.map(k => set(ref(db, at(k)), null).catch(() => {}))); try { for (const [i, p] of parts.entries()) { onDisconnect(ref(db, at(`_${i}`))).remove().catch(() => {}); await send(at(`_${i}`), p); } onDisconnect(ref(db, at(''))).remove().catch(() => {}); await send(at(''), head); } catch (e) { await wipe(); throw e; } setTimeout(wipe, 12e4); };
    api.castOff = () => { castWatch?.stop(); castWatch = null; onDisconnect(castRef).cancel().catch(() => {}); return set(castRef, null).catch(() => {}); };
    api.arm = () => onDisconnect(mark).set(1).catch(() => {});
    listen(`members/${sid}/${me}`, async v => { const s = v?.state ?? null; if (s === state) return; if (state === 'ok' && !s) return location.reload(); /* 행사가 끝나 등록이 지워졌다 */ state = s; if (s === 'ok') { try { await enter(); } catch { state = null; return; } } else { leave(); tree.members = { [sid]: v ? { [me]: v } : {} }; } fresh(); });
    load();
    api.card = own.get('k') ? { key: own.get('k'), post: own.get('p') ?? 'self', name: (own.get('n') ?? '').slice(0, 20) } : null; // 총괄이 미리 등록해 준 사람의 링크
    api.ask = info => { const q = { name: info.name.trim(), phone: info.phone, post: api.card ? `${api.card.post}~${api.card.key}`.slice(0, 40) : info.post, at: Date.now() }; put(`requests/${sid}/${me}`, q); return send(`requests/${sid}/${me}`, q); };
    /** 근무자가 넣은 장소 이름은 바로 모두의 지도에 나온다 */
    api.mark = x => { const p = `marks/${sid}/${x.id}`, v = { w: me, name: x.name, lat: x.lat, lng: x.lng, at: Date.now() }; put(p, v); return send(p, v).catch(e => { put(p, null); fresh(); throw e; }); };
    api.push = () => {
      const w = board.find(me); if (!api.ready || !w) return; const now = Date.now(), c = changes(workerView(S, w), tree, { now, lastPos: api.lastPos, moving: w.status === 'moving' });
      for (const [p, v] of Object.entries(c)) { if (v?.pos) api.lastPos = now; const before = tree.live?.[sid]?.[me] ?? null; put(p, v); send(p, v).catch(e => { put(p, before); fail('내 상태를')(e); }); }
      if (w.consent) for (const m of S.log) if (m.worker === me && m.from === 'worker' && !m.loose && !sent.has(m.id)) {
        sent.add(m.id); const up = [send(`log/${sid}/${m.id}`, clean({ w: me, text: m.text, at: m.at, kind: m.radio ? `무전${m.kind}` : m.kind, place: m.ref ? `#${m.ref}` : m.place, urgent: m.urgent, open: m.open, pic: m.voice ? 'voice' : m.media?.type }))]; if (m.voice && m.clip) { const v = `cast/${sid}/${me}/ans/v${m.id}`; up.unshift(send(v, m.clip)); onDisconnect(ref(db, v)).remove().catch(() => {}); setTimeout(() => set(ref(db, v), null).catch(() => {}), 9e4); } if (m.media) up.push(send(`pics/${sid}/${m.id}`, clean({ w: me, url: m.media.still, width: m.media.w, height: m.media.h, at: m.at })));
        Promise.all(up).catch(fail('메시지를'));
      }
      for (const n of board.noticesFor(me)) if (n.read[me] && calls[n.id] !== 1) { calls[n.id] = 1; set(ref(db, `read/${sid}/${n.id}/${me}`), n.read[me]).catch(fail('확인을')); }
      // 전체 맵을 허락받은 동안에만 동료의 위치를 듣는다
      const see = board.canSeeAll(me); if (see && !watching) { watching = listen(`live/${sid}`, v => { const own = tree.live?.[sid]?.[me]; put(`live/${sid}`, v); if (own) put(`live/${sid}/${me}`, own); fresh(); }, () => { watching = null; }); } else if (!see && watching) { watching.stop(); watching = null; const own = tree.live?.[sid]?.[me]; put(`live/${sid}`, own ? { [me]: own } : null); fresh(); }
    };
  }
  api.ready = true; $('login').hidden = true; return api;
}
