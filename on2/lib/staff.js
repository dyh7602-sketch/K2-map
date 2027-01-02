import { gone } from './tall.js';
import { bare, secretly } from './relay.js';
import { distance } from './geo.js';

/** 길 안내를 보낸 뒤에 다른 말을 또 보내도 길 안내는 함께 남는다. 근무자가 앱을 늦게 열어도 받는다 (2027-01-02) */ const leadOn = c => c?.lead ? { lead: { ...c.lead, i: c.lead.i ?? c.id, at: c.lead.at ?? c.at } } : {};
export const STATUS = { left: '나감', waiting: '허가 기다림', refused: '거절함', blocked: '사용 막음', invited: '링크 보냄', ready: '근무 전', placed: '배치 중', moving: '이동 중', rest: '쉬는 중', done: '근무 끝' };
export const HELPED = ['교대', '물품', '혼잡', '주차'];
const WORKING = ['placed', 'moving'], APPROVED = w => !['waiting', 'refused', 'blocked', 'left'].includes(w.status);
const URGENT = /긴급|상황이? ?발생|비상(?!구|등|계단)|응급|위급|다쳤|다친|쓰러|쓰러졌|피가|불이? ?(났|나요|붙)|화재|싸움|폭행|미아|아이를? ?(잃|찾)|아이가 (없|안 보)|119|112|살려|깔렸|무너/;
const KINDS = [['교대', /교대|화장실|바꿔|쉬고 ?싶/], ['물품', /물(이|좀|병)|생수|부족|떨어졌|모자라|무전기|장갑|봉투/], ['혼잡', /몰려|붐벼|혼잡|줄이 ?(길|너무)|사람이 (너무 )?많/], ['주차', /주차|차가|만차/]];
/** 말한 내용에서 급한 일인지, 어떤 요청인지 가려낸다 */
const ANSWER = /(가겠습니다|갈게요|가는 중|도착|알겠습니다|확인했)/; // 요청이 아니라 대답
/** 상황이 끝났다는 말. "긴급 해제해 줘"가 새 긴급으로 울리지 않게 먼저 가려낸다 */
export const solvedText = text => { const t = text.replace(/[\s.!~,]/g, ''); return !/안(해결|풀)|(해결|해제|정리|종료)(이|가|은|는|도)?(안|못)|(해결|해제|정리|종료).{0,3}(않|못)|아직|어떻게|어디|방법|왜|언제|해결해(줘|주세요|달라)|\?/.test(t) && (/(긴급|상황|비상|사고|출동).{0,8}(해제|해결|종료|끝났|정리됐|정리했|정리완료|취소)/.test(t) || /^(네|예|이제|지금|다|모두|잘)*(해결|해제|상황종료|종료)(했|됐|되었|하였|됨|함|완료|이?요?$|입니다|할게)/.test(t)); };
export const classify = text => solvedText(text) ? { urgent: false, kind: '알림' } : ({ urgent: URGENT.test(text), kind: URGENT.test(text) ? '긴급' : ANSWER.test(text) ? '알림' : KINDS.find(([, re]) => re.test(text))?.[0] ?? '알림' });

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

const squash = s => s.replace(/\s+/g, '');
const same = (a, b) => squash(a).toLowerCase() === squash(b).toLowerCase();
/** 말 속에서 근무지를 찾는다. 이름을 조금 줄여 말해도 되지만, 둘 이상이 비슷하면 고르지 않는다 */
export function findSite(text, sites) {
  const said = squash(text), score = x => { const parts = x.name.replace(/[()]/g, ' ').split(/\s+/).filter(p => p.length > 1); return said.includes(squash(x.name)) ? 2 : parts.filter(p => said.includes(p)).length / (parts.length || 1); };
  const ranked = sites.map(x => [score(x), x]).sort((a, b) => b[0] - a[0]);
  return ranked[0]?.[0] >= .5 && ranked[0][0] > (ranked[1]?.[0] ?? 0) ? ranked[0][1] : null;
}
/** "이천 도자기 축제 행사장 다 승인해 줘" → { site } · 한 사람 이름이면 { worker } · 헷갈리면 { unsure } */
export function approval(text, sites, waiting, here) {
  const said = squash(text);
  if (!/승인|허락|허가/.test(said) || /(승인|허락|허가)(을|를|은|는)?(하지|안|못|취소|거)|거절|취소|말아|마라|지마|안돼/.test(said)) return null;
  const one = waiting.filter(w => said.includes(squash(w.name))), site = findSite(text, sites);
  if (one.length === 1 && !/다|모두|전부|전체/.test(said.replace(squash(one[0].name), ''))) return { worker: one[0] };
  if (one.length) return { unsure: true };
  if (!/다|모두|전부|전체|한번에/.test(said)) return { unsure: true };
  if (site) return { site };
  const rest = said.replace(/(지금|여기|이|그|현재)?(근무지|지도|행사장)?(에서|에|의)?/g, '').replace(/승인|허락|허가|요청|신청|하는|한|사람들?|근무자들?|모두|전부|전체|다|한번에|해|줘|주세요|요|하세요|하자|들/g, '');
  return rest.length > 1 ? { unsure: true } : { site: here };
}
const GUIDE = /(가는|가까운|빠른|짧은) ?(길|경로)|길 ?(안내|찾|알려)|경로|안내 ?(해|좀|부탁)|어떻게 ?가/;
/** "김하늘한테 가는 길 알려 줘" → 길을 묻는 말이면 { worker } 또는 { post }, 못 찾으면 { unsure } */
export function wayTo(text, posts, workers) {
  if (URGENT.test(text) || !GUIDE.test(text)) return null;
  const said = squash(text), who = workers.filter(w => said.includes(squash(w.name))), to = findPost(text, posts);
  return who.length === 1 ? { worker: who[0] } : who.length ? { unsure: true } : to ? { post: to } : { unsure: true };
}

/** "배드민턴장 가는 길 알려 줘" → "배드민턴장" */
export function placeAsked(text) {
  const cut = text.trim().split(/\s*(?:으로|로|까지|에|에서|한테)?\s*(?:길로|길을|길 |가는|가장|제일|가까운|빠른|짧은|경로|안내|어떻게|가려|가고|이동|찾아)/)[0]; return cut.replace(/^(지금|여기서?|나|저|나는|저는|근처|주변|가까운)\s+/g, '').replace(/^(근처|주변)(에|의)?\s*/, '').replace(/\s*(으로|로|까지|에)$/, '').trim().slice(0, 40);
}
export function createBoard({ event, posts, workers = [], log = [], unique = false }) {
  const key = (kind, plain) => unique ? kind + newKey().slice(0, 18) : plain; // 여러 휴대폰이 함께 쓰면 번호가 겹치지 않아야 한다
  const s = { event, posts, workers, log, sites: [{ id: 'main', name: event, kind: 'outdoor' }], notices: [], records: [], journals: [], shifts: [], roster: [], places: [], rev: 0 };
  for (const p of posts) p.site ??= 'main';
  const find = id => s.workers.find(w => w.id === id), post = id => s.posts.find(p => p.id === id);
  const note = (now, w, text, extra = {}) => { const m = { id: key('m', `${now}-${s.log.length}`), at: now, worker: w.id, place: `${post(w.post)?.name ?? ''} ${w.name}`.trim(), from: 'worker', text, urgent: false, kind: '알림', open: false, ...extra }; s.log.push(m); return m; };
  return {
    state: s, find, post,
    addSite(info) { const name = info.name.trim(); if (!name) return { error: '근무지 이름을 적어 주세요.' }; if (s.sites.some(x => same(x.name, name))) return { error: '같은 이름의 근무지가 있어요.' }; const site = { ...info, name, id: key('s', `s${s.sites.length}`) }; s.sites.push(site); (s.young ??= new Set()).add(site.id); /* 저장소에 닿기 전에 다른 소식이 와도 지우지 않는다 */ return { site }; },
    /** 실내 행사장의 층. 처음 올린 도면이 맨 아래층이고, 층마다 도면이 따로 있다 */
    floorsOf(id) { const x = s.sites.find(y => y.id === id); return x ? [{ f: x.f0 ?? 1, name: x.fname ?? `${x.f0 ?? 1}층`, plan: x.plan }, ...(x.floors ?? [])].sort((a, b) => a.f - b.f) : []; },
    addFloor(id, name, plan, f = null) { const x = s.sites.find(y => y.id === id), n = name.trim(), all = this.floorsOf(id), no = f ?? Math.max(...all.map(v => v.f)) + 1; if (!n) return { error: '층 이름을 적어 주세요. 예: 2층' }; if (all.some(v => same(v.name, n) || v.f === no)) return { error: '같은 층이 있어요.' }; const floor = { f: no, name: n, plan }; x.floors = [...(x.floors ?? []), floor]; s.rev++; return { floor }; },
    dropFloor(id, f) { const x = s.sites.find(y => y.id === id); if (!x.floors?.some(v => v.f === f)) return { error: '맨 처음 만든 층은 지울 수 없어요.' }; if (s.posts.some(p => p.site === id && p.f === f)) return { error: '이 층에 포지션이 있어요. 옮기거나 지운 뒤 지워 주세요.' }; x.floors = x.floors.filter(v => v.f !== f); s.rev++; return {}; },
    /** 그 사람이 지금 있는 층: 직접 고른 층, 없으면 포지션의 층 */
    floorOf(id) { const w = find(id), all = this.floorsOf(w.site), f = w.pos?.f ?? w.f ?? post(w.post)?.f; return all.some(v => v.f === f) ? f : all[0]?.f ?? 1; },
    setFloor(id, f, now) { const w = find(id); w.f = f; w.fAt = w.pos ? { lat: w.pos.lat, lng: w.pos.lng } : null; if (w.pos && w.pos.f !== f) { w.pos = { ...w.pos, f }; w.seen = now; w.trail.push({ ...w.pos, at: now }); } },
    addPost(site, { name, lat, lng, f }) { const n = name.trim(); if (!n) return { error: '포지션 이름을 적어 주세요.' }; if (s.posts.some(p => p.site === site && same(p.name, n))) return { error: '같은 이름의 포지션이 있어요.' }; const p = { id: key('p', `p${s.posts.length}`), name: n, lat, lng, site, ...(f && { f }) }; s.posts.push(p); return { post: p }; },
    /** 이름을 바꾸면 번호는 그대로라서 지도, 근무자, 지시, 승인, 일지에 함께 바뀐다 */
    /** 포지션 이름만 먼저 등록해 두고, 나중에 눌러서 자리를 정한다. 쉼표로 여러 개 */
    keepNames(id, text) { const x = s.sites.find(y => y.id === id), have = [...(x.names ?? []), ...s.posts.filter(p => p.site === id).map(p => p.name)], add = []; for (const n of text.split(/[,\n|]/).map(t => t.trim().slice(0, 20)).filter(Boolean)) if (![...have, ...add].some(h => same(h, n))) add.push(n); if (!add.length) return { error: text.trim() ? '이미 있는 이름이에요.' : '포지션 이름을 적어 주세요.' }; x.names = [...(x.names ?? []), ...add].slice(-60); s.rev++; return { added: add }; },
    dropName(id, name) { const x = s.sites.find(y => y.id === id); x.names = (x.names ?? []).filter(n => n !== name); s.rev++; },
    renameSite(id, name) { const n = name.trim(); if (!n) return { error: '근무지 이름을 적어 주세요.' }; if (s.sites.some(x => x.id !== id && same(x.name, n))) return { error: '같은 이름의 근무지가 있어요.' }; s.sites.find(x => x.id === id).name = n; s.rev++; return {}; },
    renamePost(id, name) { const n = name.trim(), p = post(id); if (!n) return { error: '포지션 이름을 적어 주세요.' }; if (s.posts.some(x => x !== p && x.site === p.site && same(x.name, n))) return { error: '같은 이름의 포지션이 있어요.' }; p.name = n; s.rev++; return {}; },
    movePost(id, { lat, lng, f }) { Object.assign(post(id), { lat, lng, ...(f && { f }) }); s.rev++; },
    /** 행사가 끝난 뒤: 그 행사장에 등록된 사람과 그들이 남긴 말, 사진을 모두 지운다. 행사장과 포지션은 남긴다 */
/** 행사가 끝나면: 사람은 모두 내보내고 전화번호와 위치를 지운다. 오간 말과 사진은 업무 기록으로 남는다 */
    retireAll(site) { const list = s.workers.filter(w => w.site === site && w.status !== 'left'); for (const w of list) this.retire(w.id); s.roster = s.roster.filter(e => e.site !== site); s.rev++; return list.length; },
    /** 근무자 삭제: 이름표만 남기고 전화번호, 위치, 등록을 지운다 */
    retire(id) { const w = find(id); if (!w) return false; this.withdraw(id); Object.assign(w, { status: 'left', phone: '', ai: null, viewer: false, inbox: null, spot: null }); s.roster = s.roster.filter(e => e.used !== id); s.rev++; return true; },
    /** 손으로 고른 기록만 지운다 */
    dropLogs(site, test) { const out = { log: [], notices: [] }; s.log = s.log.filter(m => { if ((m.site ?? find(m.worker)?.site) !== site || !test(m)) return true; out.log.push(m.id); return false; }); s.notices = s.notices.filter(n => { if (n.site !== site || !test(n)) return true; out.notices.push(n); return false; }); s.rev++; return out; },
    /** 근무자가 스스로 만든 포지션만 그 근무자가 지울 수 있다 */
    /** 근무자가 지도에 찍어 넣은 포지션. 자기 자리는 바뀌지 않는다 */
    addBy(id, { key: k, name, lat, lng, f }) { const w = find(id); if (!w || !APPROVED(w)) return { error: '허가된 근무자만 넣을 수 있어요.' }; if (s.posts.some(p => p.id === k)) return { post: post(k) }; const r = this.addPost(w.site, { name, lat, lng, f }); if (r.error) return r; if (k) r.post.id = k; r.post.by = id; r.post.n = s.posts.filter(x => x.site === w.site).length; s.rev++; return r; },
    dropOwn(id, postId) { const p = post(postId), w = find(id); if (!p || !w || p.by !== id) return { error: '상황실이 정한 포지션은 상황실만 지울 수 있어요.' }; const other = s.workers.find(x => x !== w && (x.post === postId || x.order?.to === postId) && APPROVED(x)) ?? s.roster.find(e => e.post === postId && !e.used); if (other) return { error: `${other.name}님이 맡고 있어서 지울 수 없어요.` }; if (w.post === postId) { w.post = 'self'; w.give = { id: 'self', at: Date.now() }; } if (w.order?.to === postId) w.order = null; return this.dropPost(postId); },
    /** 맡은 사람이 없는 포지션만 지운다 */
    dropPost(id) { const p = post(id), who = s.workers.find(w => (w.post === id || w.order?.to === id) && !['refused', 'blocked', 'left'].includes(w.status)) ?? s.roster.find(e => e.post === id && !e.used); if (who) return { error: `${who.name}님이 맡고 있어서 지울 수 없어요. 다른 포지션으로 옮긴 뒤 지워 주세요.` }; s.posts = s.posts.filter(x => x !== p); s.rev++; return {}; },
    addPlace(site, name, { lat, lng }) { const n = name.trim(); if (!n) return { error: '장소 이름을 적어 주세요.' }; const x = { id: key('x', `x${++s.rev}`), site, name: n, lat, lng }; s.places.push(x); return { place: x }; },
    dropPlace(id) { s.places = s.places.filter(x => x.id !== id); s.rev++; },
    /** 근무자가 직접 등록한 포지션. 같은 이름이 없으면 새로 만든다. 있으면 그 포지션으로 가고, 자기가 맡았거나 만든 것이면 찍은 곳으로 옮긴다 */
    ownPost(id, spot) { const w = find(id), n = spot.name.trim(); let p = s.posts.find(x => x.site === w.site && same(x.name, n)); if (!p) { const r = this.addPost(w.site, { ...spot, name: n }); if (r.error) return r; p = r.post; p.by = id; p.n = s.posts.filter(x => x.site === w.site).length; } const far = p.lat == null || distance(p, spot) > 2 || !!spot.f && spot.f !== p.f, mine = p.by === id || w.post === p.id, moved = far && mine; if (moved) this.movePost(p.id, spot); if (moved && w.post !== p.id) { w.give = { id: w.post, at: spot.at }; return { post: p, moved }; } w.post = p.id; w.give = { id: p.id, at: spot.at }; return { post: p, moved }; },
    /** 총괄이 근무자를 미리 등록한다. 전용 열쇠가 든 링크로 신청하면 등록한 정보가 채워지고, 관리자가 허용하기를 기다린다 */
    enroll({ name, phone = '', post: p, site = null, from = null, till = null, free = false }) { const n = name.trim(), t = phoneText(phone), at = post(p) ?? (p === 'self' && site ? { site } : null); if (!n) return { error: '이름을 적어 주세요.' }; if (phone.trim() && !t) return { error: `${n}님 전화번호를 010으로 시작하는 번호로 적어 주세요.` }; if (!at) return { error: '포지션을 골라 주세요.' }; if (s.roster.some(x => x.site === at.site && x.name === n && x.phone === t && !x.used)) return { error: `${n}님은 이미 등록했어요.` }; const e = { id: newKey().slice(0, 18), site: at.site, name: n.slice(0, 20), phone: t, post: p, used: null, ...(till && { from, till }), ...(free && { free: true }), ...(s.newMenu && { menu: s.newMenu }) }; s.roster.push(e); return { entry: e }; },
    /** 등록해 둔 사람이 자기 링크로 신청했으면 등록한 정보를 채운다(허락은 관리자가) */
    admit() { const got = []; for (const w of s.workers) if (w.status === 'waiting' && w.key) { const e = s.roster.find(x => x.id === w.key && x.site === w.site && !x.used); if (!e) continue; Object.assign(w, { phone: e.phone, post: e.post, ...(e.menu && { menu: e.menu }) }); /* 총괄이 등록할 때 정한 기간이 먼저 */ if (e.free) Object.assign(w, { from: null, till: null, free: true }); else if (e.till) Object.assign(w, { from: e.from ?? null, till: e.till, free: false }); const mine = w.name; w.name = e.name; e.used = w.id; if (mine) this.rename(w.id, mine); /* 이름은 근무자가 적은 것이 먼저 */ got.push(w); /* ON-지기2: 미리 등록한 사람도 처음 한 번은 관리자가 [허용]해야 들어온다. 보기 권한·총괄 지정은 허용할 때 붙인다 (사용자 말, 2026-12-29) */ } return got; },
    /** 근무자가 쓰게 해 달라고 신청한다. 허락 전에는 아무것도 할 수 없다 */
    ask(info, now, key = newKey()) { const r = this.add(info, key); if (r.worker) Object.assign(r.worker, { status: 'waiting', asked: now, ...(info.till && { from: info.from ?? null, till: info.till }) }); return r; },
    /** 근무자가 정한 이름으로 바꾼다. 교대표에 적힌 이름도 함께 */
    rename(id, name) { const w = find(id), n = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 20), old = w?.name; if (!w || !n || n === old) return false; w.name = n; if (!s.workers.some(x => x !== w && x.site === w.site && same(x.name, old))) for (const g of s.shifts ?? []) if (g.site === w.site) { if (g.people) g.people = g.people.map(p => same(p, old) ? n : p); for (const r of g.rows ?? []) if (same(r.name, old)) r.name = n; } s.rev++; return true; },
    /** 미리 등록한 사람의 이름 */
    renameSoon(id, name) { const e = s.roster.find(x => x.id === id), n = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 20), old = e?.name; if (!e || !n || n === old) return false; e.name = n; for (const g of s.shifts ?? []) if (g.site === e.site) { if (g.people) g.people = g.people.map(p => same(p, old) ? n : p); for (const r of g.rows ?? []) if (same(r.name, old)) r.name = n; } s.rev++; return true; },
    waiting(site) { return s.workers.filter(w => w.status === 'waiting' && (!site || w.site === site)); },
    approve(id) { const w = find(id); if (!w || !['waiting', 'refused', 'blocked', 'left'].includes(w.status)) return false; if (s.newMenu && !s.roster.some(e => e.used === w.id && e.menu)) w.menu = s.newMenu; w.status = 'invited'; return true; },
    approveAll(site) { return this.waiting(site).filter(w => this.approve(w.id)).map(w => w.id); },
    /** 방금 한 승인을 되돌린다. 그사이 동의하고 시작한 사람도 함께 멈춘다 */
    undo(ids) { for (const id of ids) { this.withdraw(id); find(id).status = 'waiting'; } },
    /** 나간 사람: 이름과 기록은 남기고, 다시 들어오려면 새로 신청해서 허락받아야 한다 */
    checkout(id) { this.withdraw(id); find(id).status = 'left'; },
    refuse(id) { const w = find(id); if (w?.status === 'waiting') w.status = 'refused'; },
    /** 허가를 거두면 위치와 경로를 지우고 더는 쓸 수 없다 */
    block(id) { this.withdraw(id); find(id).status = 'blocked'; },
    /** 지시사항: to가 'all'이면 그 근무지의 모두에게 */
    notice(site, to, text, now, order = false) { const clean = text.trim().slice(0, 1000); if (!clean) return null; /* 번호가 o로 시작하면 [전체 지시사항 전달]로 보낸 것 */ const n = { id: order ? key('o', `o${s.notices.length}`) : key('n', `n${s.notices.length}`), site, to, text: clean, at: now, read: {} }; s.notices.push(n); return n; },
    /** 스케줄(예전 이름은 금일 전파사항): 번호가 b로 시작하는 지시사항. 그날 하루만 보인다 */
    brief(site, text, now, to = 'all') { const n = this.notice(site, to, text, now); if (n) n.id = key('b', `b${now}${s.notices.length}`); return n; },
    briefs(site, now) { const d = new Date(now).toDateString(); return s.notices.filter(n => n.site === site && n.id[0] === 'b' && new Date(n.at).toDateString() === d); },
    dropNotice(id) { s.notices = s.notices.filter(n => n.id !== id); s.rev++; },
    noticesFor(id) { const w = find(id); return !w || !APPROVED(w) ? [] : s.notices.filter(n => n.site === w.site && (n.to === 'all' || n.to === id)); },
    readNotice(nid, id, now) { if (this.noticesFor(id).some(n => n.id === nid)) s.notices.find(n => n.id === nid).read[id] ??= now; const c = find(id)?.call; if (c?.id === nid) c.heard = c.done = true; },
    /** 지시사항을 받는 근무자들 머리 위에 말풍선으로 띄운다 */
    announce(n) { const to = this.readers(n).all.filter(w => WORKING.includes(w.status)); for (const w of to) w.call = { id: n.id, text: n.text, at: n.at, heard: false, notice: true, all: n.to === 'all', ...leadOn(w.call) }; return to; },
    /** 상황실 혼자 남기는 기록. 근무자에게는 가지 않는다 */
    dropRecord(id) { s.records = s.records.filter(r => r.id !== id); s.rev++; },
    record(site, text, raw, special, now) { const r = { id: key('r', `r${s.records.length}`), site, text, raw, special, at: now }; s.records.push(r); return r; },
    readers(n) { const all = s.workers.filter(w => w.site === n.site && APPROVED(w) && (n.to === 'all' || n.to === w.id)); return { all, left: all.filter(w => !n.read[w.id]) }; },
    add({ name, phone, post: p }, key = newKey()) {
      const clean = name.trim(), tel = phoneText(phone);
      if (!clean) return { error: '이름을 적어 주세요.' };
      if (phone.trim() && !tel) return { error: '전화번호를 010으로 시작하는 번호로 적어 주세요.' };
      const w = { id: key, name: clean, phone: tel, post: p, site: post(p)?.site ?? 'main', status: 'invited', consent: null, pos: null, seen: null, trail: [], order: null, bubble: null, call: null, viewer: true };
      s.workers.push(w); return { worker: w };
    },
    consent(id, now) { const w = find(id); if (!w || !APPROVED(w)) return; w.consent = now; w.status = 'ready'; },
    withdraw(id) { const w = find(id); Object.assign(w, { consent: null, status: 'invited', pos: null, seen: null, trail: [], order: null, bubble: null, call: null }); },
    start(id) { const w = find(id); if (w.consent) w.status = w.order?.departed ? 'moving' : 'placed'; },
    rest(id) { const w = find(id); w.status = 'rest'; w.pos = null; },
    end(id) { const w = find(id); Object.assign(w, { status: 'done', pos: null, trail: [], order: null, bubble: null, call: null }); },
    /** 동의했고 근무 중일 때만 위치를 받는다 */
    move(id, pos, now) {
      const w = find(id);
      if (!w?.consent || !WORKING.includes(w.status)) return false;
      if (s.sites.find(x => x.id === w.site)?.floors?.length) pos = { ...pos, f: pos.f ?? this.floorOf(id) }; /* 야외 행사장의 건물 층: 본인이 고른 층을 이어 가고, 멀리 가면 나온 것으로 본다 */ else if (w.f != null && s.sites.find(x => x.id === w.site)?.kind !== 'indoor') { w.fAt ??= { lat: pos.lat, lng: pos.lng }; if (gone(w.fAt, pos)) { w.f = w.fAt = null; } else pos = { ...pos, f: w.f }; }
      w.pos = pos; w.seen = now;
      const last = w.trail.at(-1);
      if (!last || last.f !== pos.f || distance(last, pos) >= 5) w.trail.push({ ...pos, at: now });
      if (w.trail.length > 2000) w.trail.shift();
      return true;
    },
    say(id, text, now, urgent = false) {
      const w = find(id), clean = text.trim().slice(0, 200);
      if (!clean || !w?.consent) return null;
      const c = classify(bare(clean)), m = note(now, w, clean, { urgent: urgent || c.urgent, kind: urgent ? '긴급' : c.kind, open: urgent || c.kind !== '알림' });
      w.bubble = m.id; return m;
    },
    /** 사진이나 영상을 말풍선으로 올린다. media = { type: 'photo' | 'video', url } */
    share(id, media, text, now) { const w = find(id); if (!w?.consent || w.status === 'done') return null; const kind = media.type === 'video' || media.clip ? '영상' : '사진', clean = text.trim().slice(0, 200), c = classify(clean), m = note(now, w, clean || `${kind}을 보냈어요`, { media, urgent: c.urgent, kind: c.urgent ? '긴급' : kind, open: true }); w.bubble = m.id; return m; },
    /** 사진·영상은 올린 사람과, 같은 근무지에서 전체 맵을 허락받은 사람만 연다(상황실은 모두) */
    canOpen(id, messageId) { const m = s.log.find(x => x.id === messageId), w = find(id); return !!(m?.media && w && (m.worker === id ? w.consent : /* 지정해서 보낸 사진은 다른 근무자가 열 수 없다 */ !secretly(m.text) && this.canSeeAll(id) && find(m.worker).site === w.site)); },
    /** 상황실이 사진이나 영상을 열어 봤다. 긴급이 아니면 말풍선을 내린다 */
    check(messageId, now) { const m = s.log.find(x => x.id === messageId); if (!m?.media || m.seen) return false; const w = find(m.worker); m.seen = now; if (!m.urgent) { m.open = false; if (w.bubble === m.id) { w.cleared = m.id; w.bubble = null; } } return true; },
    /** 받은 사진과 영상, 새것부터 */
    files(site) { return s.log.filter(m => m.media && m.from !== 'tower' && (m.site ?? find(m.worker).site) === site).sort((a, b) => b.at - a.at); },
    reply(messageId, text, now) { const m = s.log.find(x => x.id === messageId); m.open = false; m.reply = { text, at: now }; const w = find(m.worker); if (!m.urgent) { w.cleared = m.id; if (w.bubble === m.id) w.bubble = null; } w.inbox = { text, at: now }; },
    resolve(messageId, now = null) { const m = s.log.find(x => x.id === messageId), w = find(m.worker); m.open = false; m.resolved = true; m.resolvedAt = now; w.cleared = m.id; if (w.bubble === m.id) w.bubble = null; },
    /** 그 사람이 보낸 풀리지 않은 긴급 모두. 여러 번 눌렀어도 한 번에 끝낸다 */
    urgentsOf(id) { return s.log.filter(m => m.worker === id && m.urgent && !m.resolved).sort((a, b) => a.at - b.at); },
    /** 해결되지 않은 긴급. 뒤에 다른 말을 해도 사라지지 않고, 답하지 않은 것부터 */
    emergency(id) { const all = s.log.filter(m => m.urgent && !m.resolved && (!id || m.worker === id)); return all.findLast(m => !m.reply) ?? all.at(-1) ?? null; },
    /** 상황실이 한 사람을 부른다. 말 속에 포지션이 있으면 이동 지시도 함께 보낸다 */
    call(id, text, now) {
      const w = find(id), clean = text.trim().slice(0, 600);
      if (!clean || !WORKING.includes(w?.status)) return null;
      const to = findPost(clean, s.posts.filter(p => p.site === w.site)), moves = !!to && to.id !== w.post && MOVE.test(clean);
      if (moves) w.order = { to: to.id, at: now, departed: null };
      const m = { id: key('m', `${now}-${s.log.length}`), at: now, worker: id, from: 'tower', text: clean, urgent: false, kind: moves ? '이동' : '호출', open: false };
      s.log.push(m); w.call = { id: m.id, text: clean, at: now, heard: false, ...leadOn(w.call) }; return m;
    },
    /** 앱이 꺼져 있거나 나간 사람에게 남기는 말. 앱을 열면 가장 먼저 보인다 */
    leave(id, text, now) { const w = find(id), t = text.trim().slice(0, 600); if (!t || !w || !APPROVED(w)) return null; const m = { id: key('m', `${now}-${s.log.length}`), at: now, worker: id, from: 'tower', text: t, urgent: false, kind: '호출', open: false }; s.log.push(m); w.call = { id: m.id, text: t, at: now, heard: false, ...leadOn(w.call) }; return m; },
    /** 근무자 한 사람을 지운다. 그 사람의 말과 사진도 함께 지우고, 저장한 일지는 그대로 둔다. 지운 메시지 번호를 돌려준다 */
    dropWorker(id) { const w = find(id); if (!w) return []; const gone = s.log.filter(m => m.worker === id).map(m => m.id); s.log = s.log.filter(m => m.worker !== id); s.workers = s.workers.filter(x => x !== w); s.roster = s.roster.filter(e => e.used !== id); s.notices = s.notices.filter(n => n.to !== id); for (const n of s.notices) delete n.read?.[id]; s.rev++; return gone; },
    /** 날짜마다 한 장씩 저장하는 업무 일지. 같은 날을 다시 저장하면 고친 것으로 바뀐다 */
    journalOf(site, date) { return s.journals.find(j => j.site === site && j.date === date) ?? null; },
    saveJournal(j) { const old = this.journalOf(j.site, j.date), one = { ...j, made: old?.made ?? j.at }; s.journals = [...s.journals.filter(x => x !== old), one].sort((a, b) => b.date.localeCompare(a.date) || a.site.localeCompare(b.site)); s.rev++; return one; },
    dropJournal(site, date) { s.journals = s.journals.filter(j => !(j.site === site && j.date === date)); s.rev++; },
    /** 순찰 근무자: 이름 앞이나 포지션에 "순찰"이 있는 사람 */
    isPatrol: w => /^순찰/.test(w.name) || /순찰/.test(post(w.post)?.name ?? ''),
    /** 긴급이 나면 그곳에서 가장 가까운 순찰 근무자 몇 명에게 위치와 함께 출동을 알린다. 한 번만 */
    dispatch(messageId, now, n = 3) {
      const m = s.log.find(x => x.id === messageId), from = m && find(m.worker), spot = from?.pos ?? (from && post(from.post)?.lat != null ? post(from.post) : null); if (!m?.urgent || m.resolved || !spot || s.workers.some(w => w.call?.for === messageId)) return [];
      const busy = w => w.call?.for && !s.log.find(x => x.id === w.call.for)?.resolved, name = `${post(from.post)?.name ?? ''} ${from.name}`.trim();
      const near = s.workers.filter(w => w !== from && w.site === from.site && WORKING.includes(w.status) && w.pos && this.isPatrol(w) && !busy(w)).map(w => ({ w, d: distance(w.pos, spot) })).sort((a, b) => a.d - b.d).slice(0, n);
      for (const { w } of near) { const c = { id: key('m', `${now}-${s.log.length}`), at: now, worker: w.id, from: 'tower', text: `상황 발생! ${name}님에게 가 주세요`, urgent: false, kind: '출동', open: false }; s.log.push(c); w.call = { id: c.id, text: c.text, at: now, heard: false, for: messageId, say: m.text.slice(0, 200), spot: { lat: spot.lat, lng: spot.lng, name: `${from.name}님` } }; }
      return near;
    },
    /** 총괄이 울린 긴급: 그 자리에서 가까운 순찰 몇 명에게 출동을 부탁한다 */
    dispatchTo(sos, site, now, n = 3) { if (sos.lat == null) return []; const near = s.workers.filter(w => w.site === site && WORKING.includes(w.status) && w.pos && this.isPatrol(w) && !(w.call?.for && !w.call.over)).map(w => ({ w, d: distance(w.pos, sos) })).sort((a, b) => a.d - b.d).slice(0, n); for (const { w } of near) { const c = { id: key('m', `${now}-${s.log.length}`), at: now, worker: w.id, from: 'tower', text: `상황 발생! ${sos.by}에게 가 주세요`, urgent: false, kind: '출동', open: false }; s.log.push(c); w.call = { id: c.id, text: c.text, at: now, heard: false, for: sos.id, say: sos.t.slice(0, 200), spot: { lat: sos.lat, lng: sos.lng, name: sos.by } }; } return near.map(x => x.w); },
    /** 해결되면 출동한 사람들에게 돌아가라고 알린다 */
    // ---- 부탁과 대답, 긴급 해제, 도착: 근무자는 메시지로 보내고 상황실 앱이 받아서 전한다 ----
    /** 교대·물품 같은 부탁을 가까운 근무자 몇 명에게도 띄운다. 한 번만 */
    relay(messageId, now, n = 5) {
      const m = s.log.find(x => x.id === messageId), from = m && find(m.worker); if (!from || m.urgent || !m.open || !HELPED.includes(m.kind) || s.workers.some(w => w.ask?.id === messageId)) return [];
      const at = from.pos ?? post(from.post), spot = at?.lat != null ? { lat: at.lat, lng: at.lng, ...(at.f && { f: at.f }) } : null, name = `${post(from.post)?.name ?? ''} ${from.name}`.trim();
      const near = s.workers.filter(w => w !== from && w.site === from.site && w.status === 'placed' && !w.order && !(w.call?.spot && !w.call.over)).map(w => ({ w, d: spot && w.pos ? distance(w.pos, spot) : 1e9 })).sort((a, b) => a.d - b.d).slice(0, n);
      for (const { w } of near) w.ask = { id: m.id, text: m.text, name, at: now, ...(spot && { spot }) }; return near.map(x => x.w);
    },
    /** 무전: 한 근무자의 말을 같은 행사장에서 일하는 모두에게 들려준다 */
    radio(messageId, now, only = null) { const m = s.log.find(x => x.id === messageId), from = m && find(m.worker); if (!from) return []; const name = `${post(from.post)?.name ?? ''} ${from.name}`.trim(), to = s.workers.filter(w => w !== from && w.site === from.site && WORKING.includes(w.status) && (!only || only.includes(w.id))); for (const w of to) w.radio = { id: m.id, name, text: m.text, at: now, ...(m.voice && { v: true }) }; return to; },
    /** 끝난 부탁은 거둔다 */
    unask() { let n = 0; for (const w of s.workers) if (w.ask && !s.log.find(m => m.id === w.ask.id)?.open) { w.ask = null; n++; } return n; },
    /** 근무자가 남기는 짧은 신호. ref: 어떤 부탁이나 긴급에 대한 것인지 */
    signal(id, kind, text, now, ref = null) { const w = find(id); if (!w?.consent) return null; const m = note(now, w, text, { kind, ref, ...(ref && { place: '' }) }); w.bubble = m.id; return m; },
    /** 포지션에 다른 사람을 넣는다. 포지션이 없으면 'self' */
    assign(id, postId, now) { const w = find(id); w.post = postId; w.give = { id: postId, at: now }; w.order = null; s.rev++; },
    /** 근무 시작 시간. 포지션을 주면 그 포지션만 */
    setStart(site, postId, hm) { const x = postId ? post(postId) : s.sites.find(y => y.id === site); x.start = /^\d{1,2}:\d{2}$/.test(hm) ? hm : ''; s.rev++; },
    recall(messageId, now) { const team = s.workers.filter(w => w.call?.for === messageId && WORKING.includes(w.status)); for (const w of team) w.call = { id: key('m', `${now}-r${w.id}`), text: '상황이 해결됐어요. 원래 자리로 돌아가 주세요', at: now, heard: false, over: true }; return team; },
    heard(id) { const w = find(id); if (w.call) w.call.heard = true; },
    /** 총괄 팀장이 정한 사람만 전체 맵을 본다 */
    /** AI 쓰기: 근무자가 신청하고 상황실이 허락한 사람만 쓴다 */
    setAi(id, ok, at) { find(id).ai = { ok: !!ok, at }; s.rev++; },
    /** 아직 답하지 않은 신청 */
    aiAsks(site) { return s.workers.filter(w => (!site || w.site === site) && APPROVED(w) && s.aiOk?.[w.id]?.yes && !(w.ai && (w.ai.ok || w.ai.at >= s.aiOk[w.id].at))); },
    aiUsers(site) { return s.workers.filter(w => (!site || w.site === site) && APPROVED(w) && w.ai?.ok && s.aiOk?.[w.id]?.yes !== false); },
    setViewer(id, on) { const w = find(id); w.viewer = !!on; w.noView = !on; },
    setAllViewers(on, site) { for (const w of s.workers) if (!site || w.site === site) { w.viewer = !!on; w.noView = !on; } },
    canSeeAll(id) { const w = find(id); return !!(w?.viewer && w.consent && [...WORKING, 'rest'].includes(w.status)); },
    visibleTo(id) { return this.canSeeAll(id) ? s.workers.filter(w => w.pos && w.site === find(id).site) : s.workers.filter(w => w.id === id && w.pos); },
    order(id, postId, now) { const w = find(id); if (!WORKING.includes(w.status)) return false; w.order = { to: postId, at: now, departed: null }; return true; },
    depart(id, now) { const w = find(id); if (!w.order) return; w.order.departed = now; w.status = 'moving'; w.trail = w.pos ? [{ ...w.pos, at: now }] : []; },
    arrive(id) { const w = find(id); if (!w.order) return; w.post = w.order.to; w.came = w.order.at; w.order = null; w.status = 'placed'; },
    remaining(id) { const w = find(id); return w.order && w.pos ? distance(w.pos, post(w.order.to)) : null; },
    message: id => s.log.find(m => m.id === id),
  };
}
/** 여러 명 한꺼번에: 한 줄에 한 명, "김하늘 010-1234-5678 정문" */
export function parseCrew(text, posts, fallback) { return text.split(/\n/).map(x => x.trim()).filter(Boolean).map(line => { const m = /01[\d][\d\s.-]{7,11}\d/.exec(line), phone = m ? phoneText(m[0]) : '', rest = (m ? line.replace(m[0], ' ') : line).replace(/^\d+[.)]\s*/, '').replace(/[,;\t/|]+/g, ' ').trim(), name = rest.split(/\s+/)[0] ?? '', p = findPost(rest.slice(name.length), posts); return { name, phone, post: p?.id ?? fallback }; }); }
/** 말이 동료를 부르며 시작하면 그 사람. "이하늘님, 어디세요?" "안내소 나와라" "모두 들으세요"(all) */
export function calledIn(text, workers, posts = []) {
  const t = text.trim(), tail = '(?:님|씨|아|야|이)?\\s*(?:[,!]|나와|들려|들리|응답|에게|한테|\\s|$)', esc = s => [...s.replace(/\s/g, '')].map(c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*'), hits = (n, end = tail) => new RegExp(`^${esc(n)}${end}`).test(t);
  if (/^(모두|모든 ?근무자|전체|전원|다들|여러분|전 ?근무자)(에게|들|께|는|은)?(\s|,|$)/.test(t)) return { all: true };
  const w = workers.filter(x => x.name && hits(x.name)).sort((a, b) => b.name.length - a.name.length)[0]; if (w) return { worker: w };
  const p = posts.filter(x => hits(x.name, '\\s*(?:나와|들려|들리|응답|근무자)')).sort((a, b) => b.name.length - a.name.length)[0]; return p ? { post: p } : null;
}
export const agoText = (at, now) => { const m = Math.floor((now - at) / 60000); return at === null ? '위치 없음' : m < 1 ? '방금' : m < 60 ? `${m}분 전` : `${Math.floor(m / 60)}시간 전`; };
