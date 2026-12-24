import { createBoard, STATUS, agoText, inviteText } from '../lib/staff.js';
import { distanceText, walkText, distance } from '../lib/geo.js';

// 체험판: 이천 예스파크의 실제 도로 지도 위에 지어낸 포지션과 가짜 근무자를 올린다. 아무것도 저장하거나 보내지 않는다(말하기를 쓰면 휴대폰의 음성 인식 서비스가 소리를 듣는다).
const $ = id => document.getElementById(id), O = { lat: 37.2917, lng: 127.3822 };
const at = (x, y) => ({ lat: O.lat + y / 111195, lng: O.lng + x / (111195 * Math.cos(O.lat * Math.PI / 180)) }), ll = p => [p.lng, p.lat];
const POSTS = [['gate', '정문', 40, -150], ['info', '안내소', -125, 0], ['medic', '의무실', -20, -70], ['market', '판매 구역', 80, -45], ['craft', '체험관', 182, -25], ['stage', '중앙 무대', -30, 75], ['parkA', '주차장 A', -139, -100], ['parkB', '주차장 B', 168, -185]].map(([id, name, x, y]) => ({ id, name, ...at(x, y) }));
const COLOR = { invited: '#64748b', ready: '#64748b', placed: '#1d4ed8', moving: '#c2410c', rest: '#64748b', done: '#64748b' };
const board = createBoard({ event: '도자기 축제 (체험)', posts: POSTS }), S = board.state;
const crew = [['김하늘', 'gate'], ['이바다', 'stage'], ['박구름', 'market'], ['최나무', 'craft'], ['정별', 'parkA'], ['한솔', 'info']].map(([name, post], i) => board.add({ name, phone: `010-0000-000${i + 1}`, post }).worker);
let selected = null, me = crew[0], tab = 'people', now = Date.now(), seeAll = false, quiet = '';
board.setViewer(crew[1].id, true);
crew.slice(1).forEach(w => { board.consent(w.id, now); board.start(w.id); const p = board.post(w.post); board.move(w.id, { lat: p.lat + 5e-5, lng: p.lng + 5e-5 }, now); });

// ---- 지도 ----
const fc = features => ({ type: 'FeatureCollection', features });
const BASE = await fetch('https://tiles.openfreemap.org/styles/liberty', { signal: AbortSignal.timeout(6000) }).then(r => r.json()).catch(() => ({ version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#eef1ea' } }] }));
for (const l of BASE.layers) if (JSON.stringify(l.layout?.['text-field'] ?? '').includes('name')) l.layout['text-field'] = ['coalesce', ['get', 'name:ko'], ['get', 'name']];
function makeMap(container, zoom) {
  const map = new maplibregl.Map({ container, center: ll(at(0, -40)), zoom, attributionControl: { compact: true }, style: { ...BASE, sources: { ...BASE.sources, trail: { type: 'geojson', data: fc([]) }, way: { type: 'geojson', data: fc([]) }, posts: { type: 'geojson', data: fc(POSTS.map(p => ({ type: 'Feature', properties: { name: p.name }, geometry: { type: 'Point', coordinates: ll(p) } }))) } },
    layers: [...structuredClone(BASE.layers),
      { id: 'trail', type: 'line', source: 'trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#c2410c', 'line-width': 5, 'line-opacity': .75 } }, { id: 'way', type: 'line', source: 'way', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#1d4ed8', 'line-width': 5, 'line-dasharray': [.2, 2] } },
      { id: 'posts', type: 'symbol', source: 'posts', layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 15, 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-allow-overlap': true }, paint: { 'text-color': '#3b4256', 'text-halo-color': '#fff', 'text-halo-width': 2 } }] }, localIdeographFontFamily: '"Apple SD Gothic Neo","Noto Sans KR",sans-serif' });
  const pins = new Map();
  map.on('load', () => document.querySelector(`#${container} .maplibregl-ctrl-attrib`)?.classList.remove('maplibregl-compact-show'));
  return { map, draw(list, trailOf, way) {
    for (const w of S.workers) {
      const show = list.includes(w) && w.pos;
      let m = pins.get(w.id);
      if (!show) { m?.marker.remove(); pins.delete(w.id); continue; }
      if (!m) {
        const el = document.createElement('div'); el.className = 'w'; el.innerHTML = '<div class="say" hidden></div><div class="tag"></div><div class="stem"></div>';
        el.onclick = () => { if (container === 'workerMap') return w === me ? micMe() : null; selected = w.id; tab = 'people'; render(); document.querySelector('.person.open')?.scrollIntoView({ block: 'nearest' }); };
        m = { el, marker: new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, 8] }).setLngLat(ll(w.pos)).addTo(map) }; pins.set(w.id, m);
      }
      m.marker.setLngLat(ll(w.pos));
      const own = board.emergency(w.id) ?? (w.bubble && board.message(w.bubble)), called = w.call && !w.call.done && !own?.urgent, msg = called ? { text: `상황실: ${w.call.text}` } : own, [say, tag] = m.el.children;
      if (say.textContent !== (msg?.text ?? '')) say.textContent = msg?.text ?? '';
      say.hidden = !msg; tag.textContent = w.name;
      m.el.style.setProperty('--c', msg?.urgent ? '#b42318' : COLOR[w.status]); m.el.style.zIndex = msg?.urgent ? 3 : msg ? 2 : w.id === selected ? 1 : 0;
      m.el.classList.toggle('tower', !!called); m.el.classList.toggle('me', container === 'workerMap' && w === me); m.el.classList.toggle('alarm', !!msg?.urgent); m.el.classList.toggle('on', w.id === selected);
    }
    map.getSource('trail')?.setData(fc(trailOf.filter(w => w.trail.length > 1).map(w => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: w.trail.map(ll) } }))));
    map.getSource('way')?.setData(fc(way ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: way.map(ll) } }] : []));
  } };
}
const T = makeMap('towerMap', innerWidth < 1000 ? 15.3 : 16), M = makeMap('workerMap', 16);

// ---- 그리기 ----
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const postName = id => board.post(id).name;
/** 정문으로, 안내소로 */
const toward = id => { const n = postName(id), c = (n.charCodeAt(n.length - 1) - 0xac00) % 28; return n + (/[가-힣]$/.test(n) && c && c !== 8 ? '으로' : '로'); };
function people() {
  const all = S.workers.every(w => w.viewer), share = h('button', { className: 'share', textContent: '모든 근무자에게 전체 맵 보여주기', onclick: () => { board.setAllViewers(!all); render(); } }); share.setAttribute('aria-pressed', all);
  return [share, ...S.workers.map(w => {
    const left = board.remaining(w.id), open = w.id === selected;
    const head = h('button', { onclick: () => { selected = open ? null : w.id; if (!open && w.pos) T.map.easeTo({ center: ll(w.pos) }); render(); } },
      h('span', { className: 'dot' }), h('span', { className: 'who' }, h('b', { textContent: w.name }), h('span', { textContent: (w.order ? `${postName(w.post)} → ${postName(w.order.to)}` : postName(w.post)) + (w.viewer ? ' · 전체 맵' : '') })),
      h('span', { className: 'state' }, w.order && !w.order.departed ? '지시 보냄' : STATUS[w.status], h('span', { className: 'when', textContent: left !== null && w.order.departed ? `${distanceText(left)} 남음` : agoText(w.seen, now) })));
    head.setAttribute('aria-expanded', open);
    const row = h('div', { className: `person${open ? ' open' : ''}` }, head); row.style.setProperty('--c', COLOR[w.status]);
    if (open) {
      const acts = h('div', { className: 'acts' }), on = ['placed', 'moving'].includes(w.status);
      if (on) {
        row.append(h('p', { className: 'lab', textContent: `${w.name}님에게 지시하기` }), speakBox(`예: 주차장 B로 이동해 주세요`, text => callWorker(w, text), ''));
        const pick = h('select', {}, new Option('포지션 골라 보내기', ''), ...S.posts.filter(p => p.id !== w.post).map(p => new Option(p.name, p.id))); pick.setAttribute('aria-label', '이동할 포지션');
        pick.onchange = () => { if (pick.value) { const to = pick.value; pick.blur(); callWorker(w, `${toward(to)} 이동해 주세요`); } }; acts.append(pick);
      }
      const view = h('button', { className: 'share', textContent: '이 사람에게 전체 맵 보여주기', onclick: () => { board.setViewer(w.id, !w.viewer); render(); } }); view.setAttribute('aria-pressed', w.viewer);
      if (w.phone) acts.append(h('a', { href: `tel:${w.phone}`, textContent: `전화 ${w.phone}`, onclick: e => e.preventDefault() }));
      if (w.status === 'invited') acts.append(h('button', { textContent: '근무자 링크', onclick: () => { tab = 'add'; showInvite(w); render(); } }));
      acts.append(h('button', { textContent: '이 사람 휴대폰 보기', onclick: () => { be(w); go('worker'); } }));
      row.append(acts, view);
      if (on) row.append(h('p', { className: 'lab', textContent: `내가 ${w.name}이라면 (체험)` }), speakBox('예: 화장실 가고 싶어요, 상황 발생', text => { be(w); send(text); }, 'self'));
    }
    return row;
  })];
}
/** 말하거나 적어서 보내는 칸 */
function speakBox(hint, done, kind) {
  const input = h('input', { placeholder: hint, maxLength: 200 }), mic = h('button', { type: 'button', textContent: '말하기' }), f = h('form', { className: `speak ${kind}`, onsubmit: e => { e.preventDefault(); const v = input.value; input.value = ''; input.blur(); if (v.trim()) done(v); } }, input, mic);
  input.setAttribute('aria-label', hint); mic.onclick = () => listen(mic, text => { input.value = text; }, text => { if (text === null) { input.placeholder = '마이크를 쓸 수 없어요. 적어 주세요'; input.focus(); } else { input.value = ''; if (text.trim()) done(text); } });
  return f;
}
function be(w) { if (rec) rec.abort(); me = w; seeAll = false; $('heard').textContent = ''; M.map.jumpTo({ center: ll(w.pos ?? board.post(w.post)) }); }
/** 상황실 → 근무자: 호출음, 음성, 말풍선을 함께 */
function callWorker(w, text) {
  const m = board.call(w.id, text, Date.now()); if (!m) return;
  if (w === me) { ring(); later(900, () => { if (w.call?.id === m.id && !w.call.heard) speakOut(`상황실입니다. ${m.text}`); }); }
  else later(2600, () => { if (w.call?.id !== m.id) return; w.call.done = true; board.heard(w.id); const go = w.order && !w.order.departed; board.say(w.id, go ? `네, ${postName(w.order.to)} 쪽으로 가겠습니다` : '네, 알겠습니다', Date.now()); if (go) board.depart(w.id, Date.now()); fade(w); });
  render();
}
const fade = w => { const id = w.bubble; setTimeout(() => { if (w.bubble === id) { w.bubble = null; render(); } }, 6000); };
function talk() {
  const list = [...S.log].reverse();
  return list.length ? list.map(m => {
    const w = board.find(m.worker), e = h('div', { className: `msg${m.urgent ? ' urgent' : ''}` }, h('span', { className: 'kind', textContent: m.kind }), m.from === 'tower' ? ` 상황실 → ${w.name} ` : ` ${w.name} · ${postName(w.post)} `, h('span', { className: 'when', textContent: agoText(m.at, now) }), h('p', { textContent: m.text }));
    if (m.reply) e.append(h('p', { className: 'answer', textContent: `상황실: ${m.reply.text}` }));
    if (m.open || (m.urgent && !m.resolved)) e.append(answers(m));
    return e;
  }) : [h('p', { className: 'empty', textContent: '아직 메시지가 없어요. 근무자가 말하면 여기와 지도에 함께 떠요.' })];
}
function answers(m) {
  const w = board.find(m.worker), say = text => h('button', { textContent: text, onclick: () => { board.reply(m.id, text, Date.now()); if (w === me) chime(); render(); } }), box = h('div', { className: 'acts' }, h('button', { textContent: '지도에서 보기', onclick: () => { selected = w.id; if (w.pos) T.map.easeTo({ center: ll(w.pos), zoom: 16.4 }); render(); } }));
  if (m.kind === '교대') box.append(h('button', { className: 'main', textContent: '가까운 사람 보내기', onclick: () => {
    const free = S.workers.filter(x => x !== w && x !== me && x.status === 'placed' && x.pos && !x.order).sort((a, b) => distance(a.pos, w.pos ?? board.post(w.post)) - distance(b.pos, w.pos ?? board.post(w.post)))[0];
    if (!free) return board.reply(m.id, '지금 갈 수 있는 사람을 찾고 있어요', Date.now()), render();
    board.order(free.id, w.post, Date.now()); board.reply(m.id, `${free.name}님이 교대하러 가요`, Date.now()); if (w === me) chime();
    later(1400, () => { board.say(free.id, `${toward(free.order.to)} 교대 가겠습니다`, Date.now()); board.depart(free.id, Date.now()); }); render();
  } }));
  else box.append(say('확인했어요'), say('지금 가고 있어요'));
  if (m.urgent && !m.reply) box.append(h('button', { textContent: '소리 끄기', onclick: () => { quiet = m.id; render(); } }));
  if (m.urgent) box.append(h('button', { textContent: '해결됨', onclick: () => { board.resolve(m.id); render(); } }));
  return box;
}
function showInvite(w) {
  const url = new URL(`#${w.id}`, location.href).href, text = inviteText(w, S.event, url), note = h('p', { className: 'hint' });
  $('invite').hidden = false;
  $('invite').replaceChildren(h('b', { textContent: `${w.name}님 전용 링크` }), h('code', { textContent: url }), h('div', { className: 'acts' },
    h('button', { type: 'button', textContent: '안내문 복사', onclick: async () => { try { await navigator.clipboard.writeText(text); note.textContent = '복사했어요. 문자나 카톡에 붙여넣으면 돼요.'; } catch { note.textContent = text; } } }),
    h('button', { type: 'button', className: 'main', textContent: '이 근무자 화면 보기', onclick: () => { be(w); go('worker'); render(); } })), note, h('p', { className: 'hint', textContent: '체험판 링크는 이 화면에서만 열려요. 진짜로 쓰려면 저장소를 연결해야 해요.' }));
}
// 바뀐 것이 없으면 그대로 둔다: 0.5초마다 새로 그리면 누르는 중인 단추가 사라진다
let pressing = false;
addEventListener('click', () => { pressing = false; }, true);
for (const [e, on] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) addEventListener(e, () => { if (on) pressing = true; else setTimeout(() => { pressing = false; }, 350); }, true);
const busy = el => pressing || el.contains(document.activeElement) && ['SELECT', 'INPUT'].includes(document.activeElement.tagName) || !!el.querySelector('.on');
const setKids = (el, kids) => { const sig = kids.map(k => k.outerHTML).join(''); if (el._sig === sig || busy(el)) return; el._sig = sig; const y = el.scrollTop; el.replaceChildren(...kids); el.scrollTop = y; };
function render() {
  now = Date.now();
  for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', b.dataset.tab === tab);
  for (const id of ['people', 'talk', 'add']) $(id).hidden = id !== tab;
  if (tab === 'people') setKids($('people'), people()); if (tab === 'talk') setKids($('talk'), talk());
  const open = S.log.filter(m => m.open).length; $('openCount').hidden = !open; $('openCount').textContent = open;
  const u = board.emergency(); $('urgent').hidden = !u;
  if (u) { const w = board.find(u.worker), sig = `${u.id}${!!u.reply}`; if ($('urgent').dataset.sig !== sig) { $('urgent').dataset.sig = sig; $('urgent').replaceChildren(h('b', { textContent: `긴급 · ${w.name} (${postName(w.post)})` }), h('span', { textContent: u.reply ? `${u.text} → ${u.reply.text}` : u.text }), answers(u)); } } else delete $('urgent').dataset.sig;
  siren(u && !u.reply && quiet !== u.id ? u : null);
  phone(); drawMaps();
  if (me.pos && me.status === 'moving' && !seeAll) M.map.easeTo({ center: ll(me.pos), duration: 450 });
}
function drawMaps() { T.draw(S.workers, S.workers.filter(w => w.status === 'moving'), null); M.draw(seeAll ? board.visibleTo(me.id) : [me], me.status === 'moving' ? [me] : [], me.order && me.pos ? [me.pos, board.post(me.order.to)] : null); }
function phone() {
  if ($('who').options.length !== S.workers.length) $('who').replaceChildren(...S.workers.map(w => new Option(w.name, w.id))); if (document.activeElement !== $('who')) $('who').value = me.id;
  $('cName').textContent = `${me.name}님, 안녕하세요`; const on = !!me.consent && me.status !== 'done';
  $('consent').hidden = on; $('phone').hidden = !on; $('agree').textContent = me.status === 'done' ? '다시 근무 시작' : '동의하고 근무 시작';
  $('rest').textContent = me.status === 'rest' ? '다시 근무하기' : '잠시 쉬기';
  $('inbox').hidden = !me.inbox; if (me.inbox) $('inbox').textContent = `상황실: ${me.inbox.text}`;
  const all = on && board.canSeeAll(me.id); if (!all && seeAll) { seeAll = false; }
  $('allMap').hidden = !all || !$('callCard').hidden; $('allMap').setAttribute('aria-pressed', seeAll); $('allMap').textContent = seeAll ? '내 위치만 보기' : '전체 맵 보기';
  const c = on && me.call && !me.call.heard ? me.call : null; $('callCard').hidden = !c;
  if (c && $('callCard').dataset.id !== c.id) { $('callCard').dataset.id = c.id; $('callCard').replaceChildren(h('b', { textContent: '상황실에서 부릅니다' }), h('p', { textContent: c.text }), h('div', { className: 'acts' }, h('button', { textContent: '네, 알겠습니다', onclick: () => { board.heard(me.id); me.call.done = true; stopVoice(); const g = me.order && !me.order.departed; board.say(me.id, g ? `네, ${postName(me.order.to)} 쪽으로 가겠습니다` : '네, 알겠습니다', Date.now()); if (g) board.depart(me.id, Date.now()); fade(me); render(); } }), h('button', { textContent: '다시 듣기', onclick: () => speakOut(`상황실입니다. ${c.text}`) }))); }
  $('orderCard').hidden = !me.order;
  if (me.order) { const left = board.remaining(me.id) ?? 0, sig = `${me.order.at}${!!me.order.departed}`; if ($('orderCard').dataset.sig !== sig) { $('orderCard').dataset.sig = sig; $('orderCard').replaceChildren(h('b', { textContent: `${toward(me.order.to)} 이동해 주세요` }), h('span'), h('button', { className: 'main', textContent: me.order.departed ? '도착했어요' : '출발', onclick: () => { me.order.departed ? board.arrive(me.id) : board.depart(me.id, Date.now()); render(); } })); } $('orderCard').children[1].textContent = `${distanceText(left)} · ${walkText(left)}`; } else delete $('orderCard').dataset.sig;
}

// ---- 소리 ----
let audio, wail = null, wailFor = null;
function tone(notes, gain = .18, type = 'sine') { try { audio ??= new AudioContext(); audio.resume?.(); const t0 = audio.currentTime + .02; let at = 0; for (const [f, d] of notes) { if (f) { const o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(gain, t0 + at + .02); g.gain.setValueAtTime(gain, t0 + at + d * .7); g.gain.linearRampToValueAtTime(.0001, t0 + at + d); o.connect(g).connect(audio.destination); o.start(t0 + at); o.stop(t0 + at + d + .02); } at += d; } } catch { /* 소리를 못 내도 화면에는 뜬다 */ } }
const chime = () => tone([[660, .16], [880, .26]]), ring = () => { tone([[988, .14], [0, .05], [988, .14], [0, .05], [1319, .32]], .28); navigator.vibrate?.([200, 100, 200, 100, 400]); };
/** 상황 발생: 답하거나 소리를 끌 때까지 사이렌과 음성이 번갈아 되풀이된다 */
function siren(m) {
  if (m?.id === wailFor) return;
  if (wail) { wail.forEach(clearTimeout); wail = null; stopVoice(); }
  wailFor = m?.id ?? null; if (!m) return;
  const w = board.find(m.worker), horn = () => { tone([[740, .22], [988, .22], [740, .22], [988, .22], [740, .22], [988, .3]], .5, 'square'); navigator.vibrate?.([300, 120, 300, 120, 300]); };
  const cycle = () => { horn(); wail = [setTimeout(horn, 1600), setTimeout(() => speakOut(`긴급. ${postName(w.post)}, ${w.name}. ${m.text}`), 3200), setTimeout(cycle, 9000)]; };
  cycle(); if (w.pos) T.map.easeTo({ center: ll(w.pos), offset: [0, innerWidth < 1000 ? 150 : 60] });
}
const stopVoice = () => window.speechSynthesis?.cancel();
function speakOut(text) { if (!window.speechSynthesis) return; stopVoice(); speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(text), { lang: 'ko-KR', rate: 1.05 })); }
const later = (ms, f) => setTimeout(() => { f(); render(); }, ms);
function send(text, urgent = false) { const m = board.say(me.id, text, Date.now(), urgent); if (!m) return; $('heard').textContent = `상황실에 보냈어요: “${m.text}”`; $('typed').value = ''; if (!m.urgent) { chime(); if (!m.open) fade(me); } render(); }

// ---- 근무자 화면 ----
$('agree').onclick = () => { const t = Date.now(); board.consent(me.id, t); board.start(me.id); board.move(me.id, { ...at(0, 0), lat: board.post(me.post).lat, lng: board.post(me.post).lng }, t); M.map.easeTo({ center: ll(board.post(me.post)) }); render(); };
$('rest').onclick = () => { me.status === 'rest' ? (board.start(me.id), board.move(me.id, { lat: board.post(me.post).lat, lng: board.post(me.post).lng }, Date.now())) : board.rest(me.id); render(); };
$('end').onclick = () => { board.end(me.id); render(); };
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { try { audio ??= new AudioContext(); audio.resume?.(); } catch { /* 소리 없이도 쓴다 */ } }, { once: true });
$('danger').onclick = () => send('상황 발생! 지금 도와주세요', true);
$('type').onsubmit = e => { e.preventDefault(); send($('typed').value); };
for (const q of ['화장실 교대 부탁해요', '생수가 부족해요', '사람이 너무 몰려요', '아이를 잃어버렸대요']) $('quick').append(h('button', { textContent: q, onclick: () => send(q) }));
const Rec = window.SpeechRecognition ?? window.webkitSpeechRecognition; let rec = null;
/** 말을 글자로. 다 들으면 done(글), 마이크를 못 쓰면 done(null) */
function listen(button, live, done) {
  if (rec) return rec.stop();
  if (!Rec) return done(null);
  let final = '', denied = false; stopVoice(); rec = new Rec(); rec.lang = 'ko-KR'; rec.interimResults = true;
  rec.onresult = e => { const all = [...e.results]; final = all.filter(x => x.isFinal).map(x => x[0].transcript).join(' '); live(all.map(x => x[0].transcript).join(' ')); };
  rec.onerror = e => { denied = ['not-allowed', 'service-not-allowed', 'audio-capture'].includes(e.error); };
  rec.onend = () => { rec = null; button.classList.remove('on'); done(denied ? null : final); };
  button.classList.add('on'); try { rec.start(); } catch { rec = null; button.classList.remove('on'); done(null); }
}
/** 내 이름이나 큰 단추를 누르고 말하면 내 머리 위에 말풍선이 뜬다 */
function micMe() {
  if (!me.consent || me.status === 'done') return;
  $('micText').textContent = '듣고 있어요. 다 말하면 누르세요';
  listen($('mic'), text => { $('heard').textContent = text; }, text => {
    $('micText').textContent = '눌러서 말하기';
    if (text === null) { $('heard').textContent = '마이크를 쓸 수 없어요. 주소창의 자물쇠에서 허용하거나 글로 적어 주세요.'; return $('typed').focus(); }
    if (text.trim()) send(text); else $('heard').textContent = '잘 못 들었어요. 다시 눌러 말해 주세요.';
  });
}
$('mic').onclick = micMe;
$('who').onchange = () => { be(board.find($('who').value)); $('who').blur(); render(); };
$('allMap').onclick = () => { seeAll = !seeAll; M.map.easeTo(seeAll ? { center: ll(at(10, 0)), zoom: 15 } : { center: ll(me.pos), zoom: 16 }); render(); };
// ---- 상황실 화면 ----
function go(view) { document.body.dataset.view = view; for (const b of document.querySelectorAll('[data-go]')) b.setAttribute('aria-pressed', b.dataset.go === view); requestAnimationFrame(() => { T.map.resize(); M.map.resize(); if (view === 'worker') M.map.jumpTo({ center: ll(me.pos ?? board.post(me.post)) }); }); }
document.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => go(b.dataset.go); });
document.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { tab = b.dataset.tab; render(); }; });
$('fPost').append(...POSTS.map(p => new Option(p.name, p.id)));
$('add').onsubmit = e => { e.preventDefault(); const r = board.add({ name: $('fName').value, phone: $('fPhone').value, post: $('fPost').value }); $('fError').textContent = r.error ?? ''; if (r.worker) { showInvite(r.worker); $('fName').value = $('fPhone').value = ''; } render(); };

// ---- 가짜 움직임: 걷는 속도의 10배 ----
setInterval(() => {
  const t = Date.now();
  for (const w of S.workers) {
    if (!w.pos) continue;
    if (w.status === 'moving' && w.order) { const to = board.post(w.order.to), d = distance(w.pos, to), k = Math.min(1, 7 / d); board.move(w.id, { lat: w.pos.lat + (to.lat - w.pos.lat) * k, lng: w.pos.lng + (to.lng - w.pos.lng) * k }, t); if (d < 9 && w !== me) { board.arrive(w.id); board.say(w.id, '도착했습니다', t); fade(w); } }
    else if (w !== me) { const p = board.post(w.post), a = t / 9000 + w.name.charCodeAt(0); board.move(w.id, { lat: p.lat + 5e-5 * Math.sin(a), lng: p.lng + 9e-5 * Math.cos(a * 1.3) }, t); } else board.move(w.id, w.pos, t);
  }
  render();
}, 500);
later(3500, () => { board.say(crew[1].id, '나 지금 화장실 가고 싶은데 교대 좀 누가 올 수 있나요?', Date.now()); chime(); });
T.map.on('load', render); M.map.on('load', render); render();
