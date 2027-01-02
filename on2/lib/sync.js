import { secretly } from './relay.js';
import { resting } from './rest.js';
import { distance } from './geo.js'; import { wallTo } from './inside.js';
import { expires, siteIn } from './keep.js';
import { unpackTerm } from './term.js';
import { agreed, room } from './chatroom.js'; import { withPeers } from './peerchat.js';

/** 저장소에는 빈 값이 없으므로 비교하기 전에 같은 모양으로 만든다 */
export const clean = v => { if (v === undefined || v === null) return null; if (typeof v !== 'object') return v; const o = {}; for (const k of Object.keys(v).sort()) { const x = clean(v[k]); if (x !== null) o[k] = x; } return Object.keys(o).length ? o : null; };
const same = (a, b) => JSON.stringify(clean(a)) === JSON.stringify(clean(b));
export const at = (tree, path) => path.split('/').reduce((t, k) => t?.[k], tree) ?? null;
const entries = o => Object.entries(o ?? {});
const rests = new WeakMap();
const SHUT = ['refused', 'blocked', 'left'];

/** 총괄만 읽는 칸의 글 한 덩이. 내가 보낸 것이 되돌아온 것인지 알아보려고 적어 둔다 */
const own = (x, k, has) => { const c = has ? JSON.stringify(x[k]) : null, m = `_${k}Mine`; if (c && c !== (x[`_${k}`] ?? null) && x[m]?.at(-1) !== c) x[m] = [...(x[m] ?? []), c].slice(-6); return c; };
/** 받은 것을 넣는다. 방금 바꾼 것이 저장되기 전에 옛 자료가 들어와도 지우지 않는다 */
const take = (x, k, c) => { if (c === (x[`_${k}`] ?? null)) return; const m = `_${k}Mine`, i = x[m]?.indexOf(c) ?? -1; x[`_${k}`] = c; if (i >= 0) { x[m] = x[m].slice(i + 1); return; } x[m] = []; try { x[k] = c ? JSON.parse(c) : null; } catch { x[k] = null; } };
/** 총괄이 저장소에 남길 것 */
export function ownerView(S, tree) {
  const out = {};
  for (const x of S.sites) {
    const posts = S.posts.filter(p => p.site === x.id), places = S.places.filter(p => p.site === x.id && !p.by), M = `map/${x.id}`;
    out[`lobby/${x.id}`] = { name: x.name, ...(x.over && { over: x.over }), ...(x.lab && { lab: x.lab }), ...(x.from && { from: x.from }), ...(x.until && { until: x.until }), posts: Object.fromEntries(posts.map((p, i) => [p.id, { name: p.name, n: i + 1 }])) };
    out[`${M}/info`] = { name: x.name, kind: x.kind, center: x.center, wide: x.wide, tall: x.tall, recheck: x.recheck || null, start: x.start || null, faq: x.faq || null, keep: x.keep && x.keep !== 30 ? x.keep : null, until: x.until || null, from: x.from || null, keeps: Object.keys(x.keeps ?? {}).length ? JSON.stringify(x.keeps) : null, names: x.names?.length ? x.names.join('|') : null, f0: x.f0 ?? null, fname: x.fname ?? null, fit: x.fit ? JSON.stringify(x.fit) : null, lay: x.lay ? JSON.stringify(x.lay) : null, one: x.one ? JSON.stringify(x.one) : null, draw: x.draw?.length ? JSON.stringify(x.draw) : null, menu: x.menu || null, n: x.n ??= Math.max(0, ...S.sites.map(y => y.n ?? 0)) + 1 }; if (x.plan) out[`${M}/plan`] = x.plan.url;
    for (const v of x.floors ?? []) if (v.plan?.url) out[`${M}/floors/${v.f}`] = { name: v.name, url: v.plan.url }; for (const [f] of entries(at(tree, `${M}/floors`))) if (!x.floors?.some(v => v.f === +f)) out[`${M}/floors/${f}`] = null;
    for (const [i, p] of posts.entries()) out[`${M}/posts/${p.id}`] = { name: p.name, lat: p.lat, lng: p.lng, n: i + 1, f: p.f ?? null, start: p.start || null, job: p.job || null, by: p.by ?? null, vacant: S.workers.some(w => w.post === p.id && !SHUT.includes(w.status) && w.status !== 'waiting') || S.roster.some(e => e.post === p.id && !e.used) ? null : true };
    for (const [id] of entries(at(tree, `${M}/posts`))) if (!posts.some(p => p.id === id)) out[`${M}/posts/${id}`] = null;
    for (const p of places) out[`${M}/places/${p.id}`] = { name: p.name, lat: p.lat, lng: p.lng };
    for (const [id] of entries(at(tree, `${M}/places`))) if (!places.some(p => p.id === id)) out[`${M}/places/${id}`] = null;
    for (const d of (S.docs ?? []).filter(d => d.site === x.id)) out[d.open ? `${M}/docs/${d.id}` : `office/${x.id}/docs/${d.id}`] = { name: d.name, text: d.text, at: d.at, ...(d.learned && { learned: d.learned }), ...(d.learn && { learn: d.learn }) };
    for (const [root, open] of [[M, true], [`office/${x.id}`, false]]) for (const [id] of entries(at(tree, `${root}/docs`))) if (!(S.docs ?? []).some(d => d.id === id && d.site === x.id && d.open === open)) out[`${root}/docs/${id}`] = null;
    /* 근무자도 보는 채팅창: 오늘 것 가운데 최근 것만. 상황실이 지운 말도 함께 빠진다 */ { const l = room(S, x.id, Date.now(), agreed), ids = new Set(l.map(m => m.id)); for (const { id, ...m } of l) out[`${M}/chat/${id}`] = m; for (const [id] of entries(at(tree, `${M}/chat`))) if (!ids.has(id)) out[`${M}/chat/${id}`] = null; }
    out[`office/${x.id}/sos`] = x.sos ?? null;
    out[`office/${x.id}/events`] = x.events?.length ? JSON.stringify(x.events) : null;
    out[`office/${x.id}/crew`] = own(x, 'crew', x.crew?.l?.length || x.crew?.on != null); out[`office/${x.id}/deal`] = own(x, 'deal', x.deal); out[`office/${x.id}/deals`] = own(x, 'deals', x.deals?.length); out[`office/${x.id}/manual`] = own(x, 'manual', x.manual?.l?.length); /* 미리 배치한 사람은 총괄만 본다 */
    out[`office/${x.id}/forget`] = x.forget?.length ? JSON.stringify(x.forget) : null;
    const cars = (S.cars ?? []).filter(c => c.site === x.id); out[`office/${x.id}/cars`] = cars.length ? JSON.stringify(cars) : null; for (const [k, l] of [['gives', S.gives], ['tasks', S.tasks]]) { const mine = (l ?? []).filter(g => g.site === x.id); out[`office/${x.id}/${k}`] = mine.length ? JSON.stringify(mine) : null; }
    const turns = (S.shifts ?? []).filter(g => g.site === x.id); out[`office/${x.id}/shift`] = turns.length ? JSON.stringify(turns) : null;
    for (const [id] of entries(at(tree, `marks/${x.id}`))) if (!S.places.some(p => p.id === id)) out[`marks/${x.id}/${id}`] = null;
  }
  for (const w of S.workers) {
    const k = `${w.site}/${w.id}`, shut = SHUT.includes(w.status), wait = w.status === 'waiting', ok = !shut && !wait;
    out[`members/${k}`] = wait ? null : { name: w.name, post: w.post, state: w.status === 'left' ? 'out' : shut ? w.status : 'ok', viewer: !w.noView, ...(w.noView && { noView: true }), ...(w.named && { named: w.named }), ...(w.menu && { menu: w.menu }), ...(w.till && { from: w.from ?? null, till: w.till }), ...(w.free && { free: true }), ...(ok && w.ai && { ai: { ok: !!w.ai.ok, at: w.ai.at } }) }; if (w.status === 'left') out[`requests/${k}`] = null; if (!ok) out[`live/${k}`] = null;
    if (w.chief || at(tree, `to/${k}/chief`)) out[`to/${k}/chief`] = ok && w.chief ? { url: w.chief.url, at: w.chief.at, title: w.chief.title } : null;
    out[`to/${k}/call`] = ok && w.call ? { id: w.call.id, text: w.call.text, at: w.call.at, notice: w.call.notice, all: w.call.all, for: w.call.for, say: w.call.say, spot: w.call.spot, lead: w.call.lead, over: w.call.over, v: w.call.v } : null; out[`to/${k}/order`] = ok && w.order ? { to: w.order.to, at: w.order.at } : null;
    out[`to/${k}/post`] = ok ? w.give ?? null : null; out[`to/${k}/inbox`] = ok ? w.inbox ?? null : null; out[`to/${k}/ask`] = ok ? w.ask ?? null : null; out[`to/${k}/help`] = ok ? w.help ?? null : null; out[`to/${k}/cleared`] = ok ? w.cleared ?? null : null; out[`to/${k}/radio`] = ok ? w.radio ?? null : null; out[`to/${k}/put`] = ok && w.put && w.status !== 'done' ? JSON.stringify(w.put) : null; out[`to/${k}/job`] = ok ? w.job ?? null : null; out[`to/${k}/deal`] = ok && w.deal ? JSON.stringify(w.deal) : null;
    const turns = ok ? (S.shifts ?? []).filter(g => g.site === w.site && (g.people ?? g.rows.map(r => r.name)).some(n => n.replace(/\s/g, '') === w.name.replace(/\s/g, ''))) : []; const cars = ok && !['done', 'invited'].includes(w.status) ? (S.cars ?? []).filter(c => c.site === w.site && c.post === w.post && !c.in) : []; out[`to/${k}/cars`] = cars.length ? JSON.stringify(cars) : null; { const got = ok ? (S.gives ?? []).filter(g => g.site === w.site && (g.to === 'all' || g.to.includes(w.id))).map(({ to, ...g }) => g) : [], todo = ok ? (S.tasks ?? []).filter(p => p.worker === w.id) : []; out[`to/${k}/files`] = got.length ? JSON.stringify(got) : null; out[`to/${k}/tasks`] = todo.length ? JSON.stringify(todo) : null; } out[`to/${k}/shift`] = turns.length ? JSON.stringify(turns) : null; // 같은 교대조에게만 보낸다
  }
  for (const n of S.notices) out[n.to === 'all' ? `notices/${n.site}/${n.id}` : `to/${n.site}/${n.to}/notices/${n.id}`] = { text: n.text, at: n.at };
  for (const x of S.sites) for (const [id] of entries(at(tree, `notices/${x.id}`))) if (id[0] === 'b' && !S.notices.some(n => n.id === id)) out[`notices/${x.id}/${id}`] = null;
  for (const m of S.log) { const w = S.workers.find(x => x.id === m.worker), s = m.site ?? w?.site; if (!s) continue; if (m.from === 'tower') out[`office/${s}/calls/${m.id}`] = { to: m.worker, text: m.text, at: m.at, kind: m.kind }; else if (m.reply || m.resolved || m.seen) out[`answers/${s}/${m.id}`] = { text: m.reply?.text, at: m.reply?.at, resolved: m.resolved || null, resolvedAt: m.resolvedAt, seen: m.seen }; }
  for (const e of S.roster) out[`office/${e.site}/roster/${e.id}`] = { name: e.name, phone: e.phone, post: e.post, used: e.used, sent: e.sent ?? null, ...(e.till && { from: e.from ?? null, till: e.till }), ...(e.free && { free: true }), ...(e.viewer && { viewer: true }), ...(e.menu && { menu: e.menu }), ...(e.chief && { chief: e.chief }) };
  for (const x of S.sites) for (const [id] of entries(at(tree, `office/${x.id}/roster`))) if (!S.roster.some(e => e.id === id)) out[`office/${x.id}/roster/${id}`] = null;
  for (const j of S.journals) out[`office/${j.site}/journals/${j.date}`] = { title: j.title, author: j.author, day: j.day, night: j.night, orders: j.orders, work: j.work, special: j.special, talk: j.talk || null, shots: j.shots?.length ? JSON.stringify(j.shots.map(p => ({ id: p.id, text: p.text }))) : null, at: j.at, made: j.made, from: j.from || null, to: j.to || null };
  for (const x of S.sites) for (const [d] of entries(at(tree, `office/${x.id}/journals`))) if (!S.journals.some(j => j.site === x.id && j.date === d)) out[`office/${x.id}/journals/${d}`] = null;
  for (const x of S.sites) for (const [id] of entries(at(tree, `office/${x.id}/records`))) if (!S.records.some(r => r.id === id)) out[`office/${x.id}/records/${id}`] = null;
  for (const r of S.records) out[`office/${r.site}/records/${r.id}`] = { text: r.text, raw: r.raw, special: r.special || null, at: r.at };
  return out;
}
/** 근무자가 저장소에 남길 것: 자기 것뿐 */
/** 내 휴대폰이 걸음을 느끼면 1(걷는 중), 서 있으면 0, 모르면 null. 근무자 화면(staff.js)이 알려 준다 */
const walkNow = () => { try { return globalThis.on2Walk?.() ?? null; } catch { return null; } };
export function workerView(S, me) {
  const k = `${me.site}/${me.id}`, out = {}, on = ['placed', 'moving'].includes(me.status), m = S.log.findLast(x => x.worker === me.id && x.urgent && !x.resolved && !x.loose) ?? (me.bubble && S.log.find(x => x.id === me.bubble)), b = m?.worker === me.id ? m : null;
  if (['waiting', ...SHUT].includes(me.status)) return out;
  out[`live/${k}`] = me.status === 'invited' ? null : { status: me.status, consent: me.status === 'done' ? null : me.consent, seen: me.hid ? -me.hid : me.dark && me.seen ? me.seen + .5 : me.seen, pos: on && me.consent ? me.pos && { lat: +me.pos.lat.toFixed(6), lng: +me.pos.lng.toFixed(6), f: me.pos.f ?? null /* 걸음 표시(m)는 보내지 않는다: 저장소 규칙이 pos 안에 lat·lng·f만 받아서, m을 붙이면 위치·켜져 있음 전체가 거절돼 상황실에서 사라졌다 (2026-12-29) */ } : null, post: me.post, heard: me.call?.heard ? me.call.id : me.heardId, departed: me.order?.departed, went: me.order?.departed ? me.order.at : null, came: me.came, postAt: me.postAt, spot: me.spot && me.status !== 'done' ? me.spot : null,
    /* 지정해서 한 말은 모두가 보는 말풍선으로 올리지 않는다. 상황실과 받는 사람에게는 따로 간다 */ bubble: b && me.status !== 'done' && (b.urgent || !secretly(b.text)) ? { id: b.id, text: b.text, kind: b.kind, at: b.at, urgent: b.urgent, pic: b.media?.type } : null };
  return out;
}
/** 바뀐 것만 고른다. 위치만 바뀌었으면 10초(이동 중 5초)에 한 번 */
/* gone: 흔들림을 거르고 잰, 마지막으로 보낸 뒤 옮긴 거리. 서 있는데 신호만 흔들릴 때 무료 저장소를 헛되이 쓰지 않는다 */
export function changes(view, tree, { now = 0, lastPos = -Infinity, moving = false, gone = null } = {}) {
  const out = {};
  for (const [path, v] of Object.entries(view)) {
    const old = at(tree, path); if (same(v, old)) continue;
    if (path.startsWith('live/') && v && old) { const rest = o => ({ ...o, pos: o.pos ? 1 : null, seen: null }); if (same(rest(v), rest(old)) && now - lastPos < (v.pos?.m === 1 ? 1500 /* 걷는 중: 동료 지도에 바로 따라가게 */ : v.pos && old.pos && (gone ?? distance(v.pos, old.pos)) > 6 ? 2500 : moving ? 5000 : 12000)) continue; }
    out[path] = clean(v);
  }
  return out;
}

const upsert = (list, id, make) => { let x = list.find(y => y.id === id); if (!x) list.push(x = make()); return x; };
/** 저장소의 내용을 앱의 상태로 옮긴다. self가 있으면 그 근무자의 화면 */
export function hydrate(S, tree, { self = null, pics = new Map(), makePlan = null } = {}) {
  // 근무지, 포지션, 장소. 신청 화면용 이름표(lobby)는 허락 전 근무자만 쓴다
  const ids = new Set([...Object.keys(tree.map ?? {}), ...(self ? Object.keys(tree.lobby ?? {}) : [])]); let changed = false; const put = (o, v) => { for (const k of Object.keys(v)) if (JSON.stringify(o[k]) !== JSON.stringify(v[k])) { o[k] = v[k]; changed = true; } };
  for (const id of ids) {
    const m = tree.map?.[id], x = upsert(S.sites, id, () => { changed = true; return { id, name: '', kind: 'outdoor' }; }), info = m?.info ?? { name: tree.lobby?.[id]?.name ?? '', kind: 'outdoor' };
    put(x, { name: info.name, kind: info.kind, n: info.n, recheck: !!info.recheck, start: info.start ?? '', faq: info.faq ?? '', keep: info.keep ?? 30, until: info.until ?? (m ? null : tree.lobby?.[id]?.until) ?? null, ...((info.menu || x.menu) && { menu: info.menu ?? x.menu }), ...((info.from || x.from || !m && tree.lobby?.[id]?.from) && { from: info.from ?? (m ? null : tree.lobby?.[id]?.from) ?? null }), ...((info.keeps || x.keeps) && { keeps: JSON.parse(info.keeps ?? '{}') }), over: tree.lobby?.[id]?.over ?? null, lab: tree.lobby?.[id]?.lab ?? null, names: info.names ? info.names.split('|') : [], ...(info.f0 && { f0: info.f0 }), ...(info.fname && { fname: info.fname }), ...((info.fit || x.fit) && { fit: info.fit ? JSON.parse(info.fit) : null }), ...((info.draw || x.draw) && { draw: info.draw ? JSON.parse(info.draw) : [] }), ...((info.one || x.one) && { one: info.one ? JSON.parse(info.one) : null }), ...((info.lay || x.lay) && { lay: info.lay ? JSON.parse(info.lay) : null }) }); if (info.center) put(x, { center: info.center, wide: info.wide, tall: info.tall }); if (m?.plan && x.plan?.url !== m.plan) { x.plan = { url: m.plan, grid: { cols: 1, rows: 1, wall: new Uint8Array(1), dark: 1 } }; makePlan?.(x, m.plan); changed = true; }
    if (m) { const had = x.floors ?? [], next = entries(m.floors).map(([f, v]) => { const old = had.find(y => y.f === +f); if (old && old.plan?.url === v.url) { if (old.name !== v.name) { old.name = v.name; changed = true; } return old; } const one = { f: +f, name: v.name, plan: { url: v.url, grid: { cols: 1, rows: 1, wall: new Uint8Array(1), dark: 1 } } }; makePlan?.(x, v.url, plan => { one.plan = plan; }); changed = true; return one; }).sort((a, b) => a.f - b.f); if (had.length !== next.length) changed = true; if (had.length || next.length) x.floors = next; }
    const from = entries(m ? m.posts : tree.lobby?.[id]?.posts).sort((a, b) => a[1].n - b[1].n);
    for (const [pid, p] of from) put(upsert(S.posts, pid, () => { changed = true; return { id: pid, site: id }; }), { name: p.name, lat: p.lat, lng: p.lng, n: p.n, start: p.start ?? '', job: p.job ?? '', ...(p.by && { by: p.by }), ...((p.vacant || S.posts.find(y => y.id === pid)?.vacant) && { vacant: !!p.vacant }), ...(p.f && { f: p.f }) });
    for (const [xid, p] of entries(m?.places)) put(upsert(S.places, xid, () => { changed = true; return { id: xid, site: id }; }), { name: p.name, lat: p.lat, lng: p.lng });
    for (const [xid, p] of entries(tree.marks?.[id])) put(upsert(S.places, xid, () => { changed = true; return { id: xid, site: id }; }), { name: p.name, lat: p.lat, lng: p.lng, by: p.w });
    if (m) { const k = S.posts.length; S.posts = S.posts.filter(p => p.site !== id || m.posts?.[p.id]); if (S.posts.length !== k) changed = true; }
    if (m) { const n = S.places.length; S.places = S.places.filter(p => p.site !== id || m.places?.[p.id] || tree.marks?.[id]?.[p.id]); if (S.places.length !== n) changed = true; }
  }
  if (!self) { const n = S.sites.length; for (const id of S.young ?? []) if (ids.has(id)) S.young.delete(id); else if (S.sites.some(x => x.id === id)) ids.add(id); else S.young.delete(id); S.sites = S.sites.filter(x => ids.has(x.id)); if (n !== S.sites.length) changed = true; for (const k of ['posts', 'places']) S[k] = S[k].filter(p => ids.has(p.site)); }
  S.posts.sort((a, b) => (a.n ?? 1e9) - (b.n ?? 1e9));
  if (self) for (const id of ids) { const v = tree.map?.[id]?.voice, own = tree.to?.[id]?.[self]?.voice; S.clips ??= new Map(); for (const x of [v, own]) if (x?.id && x.url && !S.clips.has(x.id)) { S.clips.set(x.id, x.url); if (S.clips.size > 12) S.clips.delete(S.clips.keys().next().value); } }
  S.sites.sort((a, b) => (a.n ?? 1e9) - (b.n ?? 1e9)); if (changed) S.rev++;
  // 사람
  if (!self) for (const x of S.sites) { const sos = tree.office?.[x.id]?.sos ?? null; if (sos || x.sos) x.sos = sos; x.events = siteIn(tree, x.id).events; try { x.forget = JSON.parse(tree.office?.[x.id]?.forget ?? '[]'); } catch { x.forget = []; } for (const k of ['crew', 'deal', 'deals', 'manual']) take(x, k, tree.office?.[x.id]?.[k] ?? null); }
  if (!self) S.roster = entries(tree.office).flatMap(([s, o]) => entries(o.roster).map(([id, e]) => ({ id, site: s, name: e.name, phone: e.phone ?? '', post: e.post, used: e.used ?? null, sent: e.sent ?? null, from: e.from ?? null, till: e.till ?? null, free: !!e.free, viewer: !!e.viewer, menu: e.menu ?? null, chief: e.chief ?? null })));
  const seen = new Set(), s0 = id => S.sites.find(x => x.id === id);
  for (const s of new Set([...Object.keys(tree.members ?? {}), ...Object.keys(tree.requests ?? {})])) for (const id of new Set([...Object.keys(tree.members?.[s] ?? {}), ...Object.keys(tree.requests?.[s] ?? {})])) {
    const m = tree.members?.[s]?.[id], q0 = tree.requests?.[s]?.[id], q = q0 && { ...q0, ...unpackTerm(q0.phone) }, live = tree.live?.[s]?.[id], to = tree.to?.[s]?.[id]; if (!m && !q) continue; seen.add(id);
    const w = upsert(S.workers, id, () => ({ id, name: '', phone: '', status: 'waiting', consent: null, pos: null, seen: null, trail: [], order: null, bubble: null, call: null, viewer: true, inbox: null, fresh: true })), mine = id === self, state = m?.state === 'out' ? (q ? 'waiting' : 'left') : m?.state ?? 'waiting';
    Object.assign(w, { site: s, name: state === 'waiting' && q ? q.name : m?.name ?? q.name, phone: q?.phone || S.roster.find(e => e.used === id)?.phone || w.phone, key: q?.post?.split('~')[1] ?? null, asked: q?.at ?? w.asked, /* 맵 전체보기는 처음부터 켜져 있고, 상황실이 끈 사람만 꺼진다 */ noView: m ? !!m.noView : !!w.noView, viewer: self ? (m ? !!m.viewer : !!w.viewer) /* 근무자 쪽은 저장소 규칙이 보는 그대로 */ : !(m ? m.noView : w.noView), named: m?.named ?? w.named ?? null, menu: m?.menu ?? w.menu ?? null, ...(v => (v?.till || v?.free || w.till || w.free) && { from: v?.from ?? null, till: v?.till ?? null, free: !!v?.free })(state === 'waiting' && q ? q : m ?? q), ai: m ? m.ai ?? null : w.ai ?? null }); const give = to?.post; if (!mine || w.fresh) { w.post = live?.post ?? m?.post ?? q.post.split('~')[0]; w.postAt = live?.postAt; } if (!mine) { w.spot = live?.spot ?? null; w.give = give; if (give && give.at !== live?.postAt) w.post = give.id; }
    if (state !== 'ok') { Object.assign(w, { status: state, consent: null, pos: null, seen: null, trail: [], order: null, bubble: null, call: null, inbox: null }); continue; }
    if (!mine || w.fresh || ['waiting', ...SHUT].includes(w.status)) {
      Object.assign(w, { status: live?.status ?? 'invited', consent: live?.consent ?? null, /* 0보다 작으면 그때부터 화면을 잠근 것이고, 끝이 .5면 까만 화면(절전)으로 켜 둔 것이다 */ seen: live?.seen ? Math.floor(Math.abs(live.seen)) : null, locked: live?.seen < 0 ? -live.seen : null, saving: live?.seen > 1 && live.seen % 1 === .5, came: live?.came ?? w.came, heardId: live?.heard });
      const raw0 = w.raw, rawAt0 = w.rawAt, shown0 = w.calmAt; w.pos = mine ? null : live?.pos ?? null; /* 거르지 않은 자리: 이탈 알림은 늦으면 안 되니 이것으로 본다 */ w.raw = w.pos; if (w.pos) w.rawAt = w.seen ?? 0; /* 걷는 중이라고 해도 사람이 걸을 수 없을 만큼 한 번에 튄 자리는 거른다(차 모양으로 바뀌던 것) */ const jump = !!(w.pos && raw0 && live?.pos?.m === 1 && distance(raw0, w.pos) > 15 + 4 * Math.max(0, ((w.seen ?? 0) - (rawAt0 ?? 0)) / 1000)); if (jump && shown0 && (w.jumps ?? 0) < 2) { w.jumps = (w.jumps ?? 0) + 1; w.raw = raw0; w.rawAt = rawAt0; w.pos = shown0; } else if (w.pos) w.jumps = 0; /* 두 번 이어서 멀리 있으면 정말 옮긴 것으로 본다 */ if (w.pos && s0(s)?.kind !== 'indoor') { /* 가만히 있는데 신호만 흔들리는 것은 옮기지 않는다 */ if (!rests.has(w)) rests.set(w, resting()); const q = rests.get(w).take(w.pos, w.seen ?? 0, w.status === 'moving' || live?.pos?.m === 1 && !jump /* 그 휴대폰이 걷는다고 하면 거르지 않고 바로 따라간다 */, live?.pos?.m === 0); w.pos = { ...w.pos, lat: q.lat, lng: q.lng }; w.calm = rests.get(w).still; } else { rests.delete(w); w.calm = false; } if (!w.pos) w.trail = []; else { const last = w.trail.at(-1); if (!last || last.f !== w.pos.f || distance(last, w.pos) >= 5) w.trail.push({ ...w.pos, at: w.seen }); if (w.trail.length > 2000) w.trail.shift(); } /* 거른 자리는 이동 경로에만 쓴다. 지도의 점은 그 휴대폰이 보낸 신호 자리 그대로 (사용자 말, 2027-01-02) */ w.calmAt = w.pos; if (!mine && live?.pos) w.pos = live.pos;
      const b = live?.bubble; w.bubble = b && b.id !== to?.cleared ? b.id : null; if (b && !S.log.some(x => x.id === b.id)) S.log.push({ id: b.id, at: b.at, worker: id, site: s, place: w.name, from: 'worker', text: b.text, urgent: !!b.urgent, kind: b.kind, open: false, loose: true, media: b.pic && b.pic !== 'voice' ? { type: b.pic, url: '' } : undefined });
      if (mine) w.fresh = false;
    }
    if (to || !self || mine) {
      if (mine && give && give.at !== w.postAt) { w.post = give.id; w.postAt = give.at; if (w.spot?.at === give.at) w.spot = null; }
      if (mine && w.bubble && w.bubble === to?.cleared) w.bubble = null; if (mine && to?.cleared) { const m = S.log.find(x => x.id === to.cleared); if (m) for (const u of S.log) if (u === m || m.urgent && u.worker === id && u.urgent && u.at <= m.at) { u.resolved = true; u.open = false; } } w.cleared = to?.cleared; w.chief = to?.chief ?? null; w.inbox = to?.inbox ?? null; w.ask = to?.ask ?? null; w.help = to?.help ?? null; w.radio = to?.radio ?? null; try { w.put = to?.put ? JSON.parse(to.put) : null; } catch { w.put = null; } /* 관리자가 건물 안에 넣었다: 근무자 앱이 받아서 보낼 때까지(20초) 상황실에는 넣은 자리로 보인다 */ if (!self && w.put && w.pos && Date.now() - w.put.at < 2e4 && !wallTo(w.put.ring, w.pos).in) w.pos = { lat: w.put.lat, lng: w.put.lng, f: w.put.f }; w.job = to?.job ?? null; try { w.deal = to?.deal ? JSON.parse(to.deal) : null; } catch { w.deal = null; } if (mine) { S.shifts = to?.shift ? JSON.parse(to.shift) : []; S.cars = to?.cars ? JSON.parse(to.cars) : []; S.gives = to?.files ? JSON.parse(to.files) : []; S.tasks = to?.tasks ? JSON.parse(to.tasks) : []; }
      const o = to?.order, went = mine ? w.order?.at === o?.at && w.order?.departed : live?.went === o?.at && live?.departed; w.order = o && w.came !== o.at ? { to: o.to, at: o.at, departed: went || null } : null; if (mine && w.status === 'moving' && !w.order) w.status = 'placed';
      const c = to?.call, heard = c && (w.heardId === c.id || (mine && w.call?.id === c.id && w.call.heard)); w.call = c ? { ...c, heard: !!heard, done: !!heard } : null;
    }
  }
  S.workers = S.workers.filter(w => seen.has(w.id) || w.id === self);
  S.docs = [...entries(tree.map).flatMap(([s, m]) => entries(m.docs).map(([id, d]) => ({ id, site: s, open: true, ...d }))), ...entries(tree.office).flatMap(([s, o]) => entries(o.docs).map(([id, d]) => ({ id, site: s, open: false, ...d })))].filter(d => d.text).sort((a, b) => a.at - b.at);
  S.chat = self ? withPeers(entries(tree.map).flatMap(([s, m]) => entries(m.chat).map(([id, c]) => ({ id, site: s, ...c }))).filter(c => c.at && c.t).sort((a, b) => a.at - b.at), tree) : []; /* ON-지기2: 상황실이 꺼져 있어도 동료 말이 보인다 */
  // 지시사항
  const notes = []; for (const [s, l] of entries(tree.notices)) for (const [id, n] of entries(l)) notes.push({ id, site: s, to: 'all', ...n }); for (const [s, l] of entries(tree.to)) for (const [u, t] of entries(l)) for (const [id, n] of entries(t.notices)) notes.push({ id, site: s, to: u, ...n });
  S.notices = notes.filter(n => !self || n.at > Date.now() - 6048e5 || n.at < 1e11).sort((a, b) => a.at - b.at).map(n => ({ ...n, read: self ? S.notices.find(x => x.id === n.id)?.read ?? (tree.mineRead?.[n.id] ? { [self]: tree.mineRead[n.id] } : {}) : { ...tree.read?.[n.site]?.[n.id] } }));
  const pic = m => { if (!m.media) return m; const p = pics.get(m.id); if (p) Object.assign(m.media, { url: p.url, still: p.url, w: p.width, h: p.height }); return m; };
  if (self) { const r = S.workers.find(w => w.id === self)?.radio, said = r && S.log.find(m => m.loose && m.id === r.id); if (said) said.text = r.text; /* 상황실이 바로잡은 말로 보여 준다 */ S.log = S.log.filter(m => !m.loose || S.workers.some(w => w.id === m.worker && w.bubble === m.id)); S.log.forEach(pic); return S; }
  // 메시지와 상황실 기록(총괄만)
  /* AI로 바로잡아도 된다고 한 사람. 말이 아니라 표시라서 메시지에는 넣지 않는다 */ S.aiOk = {}; S.adds = []; const log = []; for (const [s, l] of entries(tree.log)) for (const [id, m] of entries(l)) { if (m.kind === 'AI') { if (!(S.aiOk[m.w]?.at > m.at)) S.aiOk[m.w] = { yes: m.text === '동의', at: m.at }; continue; } if (m.kind === '포지션추가' || m.kind === '포지션이름') { S.adds.push({ id, site: s, w: m.w, kind: m.kind, name: m.text, ref: (m.place ?? '').replace(/^#/, ''), at: m.at }); continue; } const a = tree.answers?.[s]?.[id]; log.push(pic({ id, site: s, at: m.at, worker: m.w, place: m.place?.startsWith('#') ? '' : m.place, ref: m.place?.startsWith('#') ? m.place.slice(1) : null, from: 'worker', text: m.text, urgent: !!m.urgent, kind: (m.kind ?? '알림').replace(/^무전(?=.)/, ''), ...(/^무전./.test(m.kind) && { radio: true }), open: a && (a.text || a.resolved || !m.urgent) ? false : !!m.open, seen: a?.seen, reply: a?.text ? { text: a.text, at: a.at } : undefined, resolved: !!a?.resolved, resolvedAt: a?.resolvedAt, ...(m.pic === 'voice' ? { voice: true } : { media: m.pic ? { type: m.pic, url: '' } : undefined }) })); }
  for (const [s, o] of entries(tree.office)) for (const [id, c] of entries(o.calls)) log.push({ id, site: s, at: c.at, worker: c.to, from: 'tower', text: c.text, urgent: false, kind: c.kind, open: false });
  S.log = log.filter(m => S.workers.some(w => w.id === m.worker)).sort((a, b) => a.at - b.at);
  S.journals = entries(tree.office).flatMap(([s, o]) => entries(o.journals).map(([date, j]) => ({ site: s, date, title: j.title ?? '', author: j.author ?? '', day: j.day ?? '', night: j.night ?? '', orders: j.orders ?? '', work: j.work ?? '', special: j.special ?? '', talk: j.talk ?? '', at: j.at, made: j.made, ...(j.from && j.to && { from: j.from, to: j.to }), shots: j.shots ? JSON.parse(j.shots).map(p => ({ ...p, still: pics.get(p.id)?.url ?? '' })) : [] }))).sort((a, b) => b.date.localeCompare(a.date) || a.site.localeCompare(b.site));
  const listOf = k => entries(tree.office).flatMap(([, o]) => { try { return JSON.parse(o[k] ?? '[]'); } catch { return []; } }); S.cars = listOf('cars'); S.gives = listOf('gives'); S.tasks = listOf('tasks');
  S.shifts = entries(tree.office).flatMap(([s, o]) => { try { return JSON.parse(o.shift ?? '[]').map(g => ({ ...g, site: s })); } catch { return []; } });
  S.records = entries(tree.office).flatMap(([s, o]) => entries(o.records).map(([id, r]) => ({ id, site: s, text: r.text, raw: r.raw, special: r.special ?? false, at: r.at }))).sort((a, b) => a.at - b.at);
  return S;
}
/** 저장한 일지에 들어 있는 사진. 7일이 지나도 지우지 않는다 */
export const keptPics = tree => new Set(entries(tree.office).flatMap(([, o]) => entries(o.journals).flatMap(([, j]) => { try { return JSON.parse(j.shots ?? '[]').map(p => p.id); } catch { return []; } })));
/** 보관 기간이 지난 메시지, 사진, 지시, 기록을 지울 목록. 기간은 행사장마다 정한다(처음 30일, 길게는 2년) */
export function stale(tree, now) {
  const out = {}, kept = keptPics(tree), sites = new Map(), over = (s, t, kind = 't') => { if (!sites.has(s)) sites.set(s, siteIn(tree, s)); return expires(sites.get(s), t, kind) < now; };
  for (const [s, l] of entries(tree.log)) for (const [id, m] of entries(l)) if (over(s, m.at, m.pic ? 'p' : 't')) for (const r of ['log', 'pics', 'answers']) if (r !== 'pics' || !kept.has(id)) out[`${r}/${s}/${id}`] = null;
  for (const [s, l] of entries(tree.notices)) for (const [id, n] of entries(l)) if (over(s, n.at)) { out[`notices/${s}/${id}`] = null; out[`read/${s}/${id}`] = null; }
  for (const [s, l] of entries(tree.to)) for (const [u, t] of entries(l)) { for (const [id, n] of entries(t.notices)) if (over(s, n.at)) { out[`to/${s}/${u}/notices/${id}`] = null; out[`read/${s}/${id}`] = null; } for (const k of ['call', 'inbox', 'radio']) if (t[k]?.at < now - 6048e5) out[`to/${s}/${u}/${k}`] = null; }
  for (const [s, m] of entries(tree.map)) if (m.voice && !(m.voice.at > now - 12e4)) out[`map/${s}/voice`] = null; for (const [s, l] of entries(tree.to)) for (const [u, t] of entries(l)) if (t.voice && !(t.voice.at > now - 12e4)) out[`to/${s}/${u}/voice`] = null; // 앱을 닫아서 못 지운 목소리
  for (const [s, o] of entries(tree.office)) for (const k of ['calls', 'records']) for (const [id, r] of entries(o[k])) if (over(s, r.at, k === 'records' ? 'n' : 't')) out[`office/${s}/${k}/${id}`] = null;
  // 내보낸 사람의 이름표는 그 사람의 기록이 모두 지워지면 함께 지운다
  for (const [s, l] of entries(tree.members)) for (const [u, m] of entries(l)) if (m.state === 'out' && !entries(tree.log?.[s]).some(([id, x]) => x.w === u && !(`log/${s}/${id}` in out)) && !entries(tree.office?.[s]?.calls).some(([id, c]) => c.to === u && !(`office/${s}/calls/${id}` in out))) out[`members/${s}/${u}`] = null;
  return out;
}
export const ROOTS = ['lobby', 'map', 'requests', 'members', 'to', 'notices', 'live', 'log', 'pics', 'read', 'answers', 'office', 'marks'];
/** 새 소식이 없어도 다시 본다: 멀리 옮긴 소식이 한 번만 온 사람(가만히 둔 휴대폰)을 5초 뒤 그 자리로 옮긴다 → 옮긴 사람이 있으면 true */
export function recheck(s, now = Date.now()) { let any = false; for (const w of s.workers) { const r = rests.get(w); if (!r || !w.raw || !w.calmAt) continue; const q = r.take(w.raw, w.seen ?? 0, false, false, now); if (q && (q.lat !== w.calmAt.lat || q.lng !== w.calmAt.lng)) { w.calmAt = { ...w.raw, lat: q.lat, lng: q.lng }; w.calm = r.still; w.trail.push({ ...w.calmAt, at: w.seen }); any = true; } } return any; }
