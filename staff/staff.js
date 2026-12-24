import { createBoard, STATUS, agoText, inviteText } from '../lib/staff.js';
import { distanceText, walkText, distance } from '../lib/geo.js';

// 체험판: 가상의 축제장과 가짜 근무자. 아무것도 저장하거나 보내지 않는다(말하기를 쓰면 휴대폰의 음성 인식 서비스가 소리를 듣는다).
const $ = id => document.getElementById(id), O = { lat: 37.2877, lng: 127.3803 };
const at = (x, y) => ({ lat: O.lat + y / 111195, lng: O.lng + x / (111195 * Math.cos(O.lat * Math.PI / 180)) }), ll = p => [p.lng, p.lat];
const POSTS = [['gate', '정문', 0, -230], ['info', '안내소', 60, -150], ['medic', '의무실', -70, -120], ['market', '판매 구역', -120, 20], ['craft', '체험관', 130, 10], ['stage', '중앙 무대', 0, 150], ['parkA', '주차장 A', -240, -230], ['parkB', '주차장 B', 250, -180]].map(([id, name, x, y]) => ({ id, name, ...at(x, y) }));
const COLOR = { invited: '#64748b', ready: '#64748b', placed: '#1d4ed8', moving: '#c2410c', rest: '#64748b', done: '#64748b' };
const board = createBoard({ event: '도자기 축제 (체험)', posts: POSTS }), S = board.state;
const crew = [['김하늘', 'gate'], ['이바다', 'stage'], ['박구름', 'market'], ['최나무', 'craft'], ['정별', 'parkA'], ['한솔', 'info']].map(([name, post], i) => board.add({ name, phone: `010-0000-000${i + 1}`, post }).worker);
let selected = null, me = crew[0], tab = 'people', trails = true, now = Date.now();
crew.slice(1).forEach(w => { board.consent(w.id, now); board.start(w.id); const p = board.post(w.post); board.move(w.id, { lat: p.lat + 5e-5, lng: p.lng + 5e-5 }, now); });

// ---- 지도 ----
const box = (x, y, w, h, c) => ({ type: 'Feature', properties: { c }, geometry: { type: 'Polygon', coordinates: [[[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h], [x - w, y - h]].map(p => ll(at(...p)))] } });
const line = (...p) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: p.map(q => ll(at(...q))) } });
const fc = features => ({ type: 'FeatureCollection', features });
const GROUND = fc([box(0, -30, 200, 225, '#e6efd9'), box(-240, -230, 62, 42, '#d9dee8'), box(250, -180, 58, 46, '#d9dee8'), box(-120, 25, 48, 95, '#f7dfc0'), box(130, 15, 50, 62, '#e4d6f2'), box(0, 160, 62, 30, '#f6c9c4'), box(60, -145, 24, 15, '#cfe3f7'), box(-70, -118, 24, 15, '#f9d3d3')]);
const PATHS = fc([line([0, -262], [0, 120]), line([-240, -230], [0, -230], [130, -200], [250, -180]), line([-70, 20], [80, 10]), line([-46, -118], [36, -145])]);
function makeMap(container, zoom) {
  const map = new maplibregl.Map({ container, center: ll(at(0, -40)), zoom, attributionControl: { compact: true }, style: { version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources: { ground: { type: 'geojson', data: GROUND }, paths: { type: 'geojson', data: PATHS }, trail: { type: 'geojson', data: fc([]) }, way: { type: 'geojson', data: fc([]) }, posts: { type: 'geojson', data: fc(POSTS.map(p => ({ type: 'Feature', properties: { name: p.name }, geometry: { type: 'Point', coordinates: ll(p) } }))) } },
    layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#eef1ea' } }, { id: 'ground', type: 'fill', source: 'ground', paint: { 'fill-color': ['get', 'c'] } }, { id: 'paths', type: 'line', source: 'paths', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 15, 6, 18, 40] } },
      { id: 'trail', type: 'line', source: 'trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#c2410c', 'line-width': 5, 'line-opacity': .75 } }, { id: 'way', type: 'line', source: 'way', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#1d4ed8', 'line-width': 5, 'line-dasharray': [.2, 2] } },
      { id: 'posts', type: 'symbol', source: 'posts', layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 15, 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-allow-overlap': true }, paint: { 'text-color': '#3b4256', 'text-halo-color': '#fff', 'text-halo-width': 2 } }] }, localIdeographFontFamily: '"Apple SD Gothic Neo","Noto Sans KR",sans-serif' });
  const pins = new Map();
  return { map, draw(list, trailOf, way) {
    for (const w of S.workers) {
      const show = list.includes(w) && w.pos;
      let m = pins.get(w.id);
      if (!show) { m?.marker.remove(); pins.delete(w.id); continue; }
      if (!m) {
        const el = document.createElement('div'); el.className = 'w'; el.innerHTML = '<div class="say" hidden></div><div class="tag"></div><div class="stem"></div>';
        el.onclick = () => { selected = w.id; tab = 'people'; render(); };
        m = { el, marker: new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, 8] }).setLngLat(ll(w.pos)).addTo(map) }; pins.set(w.id, m);
      }
      m.marker.setLngLat(ll(w.pos));
      const msg = w.bubble && board.message(w.bubble), [say, tag] = m.el.children;
      if (say.textContent !== (msg?.text ?? '')) say.textContent = msg?.text ?? '';
      say.hidden = !msg; tag.textContent = w.name;
      m.el.style.setProperty('--c', msg?.urgent ? '#b42318' : COLOR[w.status]); m.el.style.zIndex = msg?.urgent ? 3 : msg ? 2 : w.id === selected ? 1 : 0;
      m.el.classList.toggle('alarm', !!msg?.urgent); m.el.classList.toggle('on', w.id === selected);
    }
    map.getSource('trail')?.setData(fc(trailOf.filter(w => w.trail.length > 1).map(w => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: w.trail.map(ll) } }))));
    map.getSource('way')?.setData(fc(way ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: way.map(ll) } }] : []));
  } };
}
const T = makeMap('towerMap', innerWidth < 1000 ? 14.6 : 15.25), M = makeMap('workerMap', 15.4);

// ---- 그리기 ----
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const postName = id => board.post(id).name;
function people() {
  return S.workers.map(w => {
    const left = board.remaining(w.id), open = w.id === selected;
    const head = h('button', { onclick: () => { selected = open ? null : w.id; if (!open && w.pos) T.map.easeTo({ center: ll(w.pos) }); render(); } },
      h('span', { className: 'dot' }), h('span', { className: 'who' }, h('b', { textContent: w.name }), h('span', { textContent: w.order ? `${postName(w.post)} → ${postName(w.order.to)}` : postName(w.post) })),
      h('span', { className: 'state' }, w.order && !w.order.departed ? '지시 보냄' : STATUS[w.status], h('span', { className: 'when', textContent: left !== null && w.order.departed ? `${distanceText(left)} 남음` : agoText(w.seen, now) })));
    head.setAttribute('aria-expanded', open);
    const row = h('div', { className: 'person' }, head); row.style.setProperty('--c', COLOR[w.status]);
    if (open) {
      const pick = h('select', {}, ...S.posts.filter(p => p.id !== w.post).map(p => new Option(p.name, p.id))); pick.setAttribute('aria-label', '이동할 포지션');
      const acts = h('div', { className: 'acts' });
      if (['placed', 'moving'].includes(w.status)) acts.append(pick, h('button', { className: 'main', textContent: '이동 지시', onclick: () => { board.order(w.id, pick.value, Date.now()); if (w !== me) later(1600, () => { board.say(w.id, `네, ${postName(w.order.to)}로 가겠습니다`, Date.now()); board.depart(w.id, Date.now()); }); else chime(); render(); } }));
      if (w.phone) acts.append(h('a', { href: `tel:${w.phone}`, textContent: `전화 ${w.phone}`, onclick: e => e.preventDefault() }));
      if (w.status === 'invited') acts.append(h('button', { textContent: '근무자 링크', onclick: () => { tab = 'add'; showInvite(w); render(); } }));
      row.append(acts);
    }
    return row;
  });
}
function talk() {
  const list = [...S.log].reverse();
  return list.length ? list.map(m => {
    const w = board.find(m.worker), e = h('div', { className: `msg${m.urgent ? ' urgent' : ''}` }, h('span', { className: 'kind', textContent: m.kind }), ` ${w.name} · ${postName(w.post)} `, h('span', { className: 'when', textContent: agoText(m.at, now) }), h('p', { textContent: m.text }));
    if (m.reply) e.append(h('p', { className: 'answer', textContent: `상황실: ${m.reply.text}` }));
    if (m.open || (m.urgent && w.bubble === m.id)) e.append(answers(m));
    return e;
  }) : [h('p', { className: 'empty', textContent: '아직 메시지가 없어요. 근무자가 말하면 여기와 지도에 함께 떠요.' })];
}
function answers(m) {
  const w = board.find(m.worker), say = text => h('button', { textContent: text, onclick: () => { board.reply(m.id, text, Date.now()); if (w === me) chime(); render(); } }), box = h('div', { className: 'acts' }, h('button', { textContent: '지도에서 보기', onclick: () => { selected = w.id; if (w.pos) T.map.easeTo({ center: ll(w.pos), zoom: 16.4 }); render(); } }));
  if (m.kind === '교대') box.append(h('button', { className: 'main', textContent: '가까운 사람 보내기', onclick: () => {
    const free = S.workers.filter(x => x !== w && x !== me && x.status === 'placed' && x.pos && !x.order).sort((a, b) => distance(a.pos, w.pos ?? board.post(w.post)) - distance(b.pos, w.pos ?? board.post(w.post)))[0];
    if (!free) return board.reply(m.id, '지금 갈 수 있는 사람을 찾고 있어요', Date.now()), render();
    board.order(free.id, w.post, Date.now()); board.reply(m.id, `${free.name}님이 교대하러 가요`, Date.now()); if (w === me) chime();
    later(1400, () => { board.say(free.id, `${postName(free.order.to)}로 교대 가겠습니다`, Date.now()); board.depart(free.id, Date.now()); }); render();
  } }));
  else box.append(say('확인했어요'), say('지금 가고 있어요'));
  if (m.urgent) box.append(h('button', { textContent: '해결됨', onclick: () => { board.resolve(m.id); render(); } }));
  return box;
}
function showInvite(w) {
  const url = new URL(`#${w.id}`, location.href).href, text = inviteText(w, S.event, url), note = h('p', { className: 'hint' });
  $('invite').hidden = false;
  $('invite').replaceChildren(h('b', { textContent: `${w.name}님 전용 링크` }), h('code', { textContent: url }), h('div', { className: 'acts' },
    h('button', { type: 'button', textContent: '안내문 복사', onclick: async () => { try { await navigator.clipboard.writeText(text); note.textContent = '복사했어요. 문자나 카톡에 붙여넣으면 돼요.'; } catch { note.textContent = text; } } }),
    h('button', { type: 'button', className: 'main', textContent: '이 근무자 화면 보기', onclick: () => { me = w; go('worker'); render(); } })), note, h('p', { className: 'hint', textContent: '체험판 링크는 이 화면에서만 열려요. 진짜로 쓰려면 저장소를 연결해야 해요.' }));
}
const setKids = (el, kids) => { if (!el.contains(document.activeElement) || document.activeElement.tagName !== 'SELECT') { const y = el.scrollTop; el.replaceChildren(...kids); el.scrollTop = y; } };
function render() {
  now = Date.now(); if (document.activeElement?.tagName === 'SELECT' && $('people').contains(document.activeElement)) return drawMaps();
  for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', b.dataset.tab === tab);
  for (const id of ['people', 'talk', 'add']) $(id).hidden = id !== tab;
  if (tab === 'people') setKids($('people'), people()); if (tab === 'talk') setKids($('talk'), talk());
  const open = S.log.filter(m => m.open).length; $('openCount').hidden = !open; $('openCount').textContent = open;
  const u = S.log.findLast(m => m.urgent && board.find(m.worker).bubble === m.id); $('urgent').hidden = !u;
  if (u) { const w = board.find(u.worker), sig = `${u.id}${!!u.reply}`; if ($('urgent').dataset.sig !== sig) { $('urgent').dataset.sig = sig; $('urgent').replaceChildren(h('b', { textContent: `긴급 · ${w.name} (${postName(w.post)})` }), h('span', { textContent: u.reply ? `${u.text} → ${u.reply.text}` : u.text }), answers(u)); } } else delete $('urgent').dataset.sig;
  phone(); drawMaps();
  if (me.pos && me.status === 'moving') M.map.easeTo({ center: ll(me.pos), duration: 450 });
}
function drawMaps() { T.draw(S.workers, trails ? S.workers.filter(w => w.status === 'moving') : [], null); M.draw([me], me.status === 'moving' ? [me] : [], me.order && me.pos ? [me.pos, board.post(me.order.to)] : null); }
function phone() {
  $('cName').textContent = `${me.name}님, 안녕하세요`; const on = !!me.consent && me.status !== 'done';
  $('consent').hidden = on; $('phone').hidden = !on; $('agree').textContent = me.status === 'done' ? '다시 근무 시작' : '동의하고 근무 시작';
  $('rest').textContent = me.status === 'rest' ? '다시 근무하기' : '잠시 쉬기';
  $('inbox').hidden = !me.inbox; if (me.inbox) $('inbox').textContent = `상황실: ${me.inbox.text}`;
  $('orderCard').hidden = !me.order;
  if (me.order) { const left = board.remaining(me.id) ?? 0, sig = `${me.order.at}${!!me.order.departed}`; if ($('orderCard').dataset.sig !== sig) { $('orderCard').dataset.sig = sig; $('orderCard').replaceChildren(h('b', { textContent: `${postName(me.order.to)}로 이동해 주세요` }), h('span'), h('button', { className: 'main', textContent: me.order.departed ? '도착했어요' : '출발', onclick: () => { me.order.departed ? board.arrive(me.id) : board.depart(me.id, Date.now()); render(); } })); } $('orderCard').children[1].textContent = `${distanceText(left)} · ${walkText(left)}`; } else delete $('orderCard').dataset.sig;
}

// ---- 소리 ----
let audio; const chime = (alarm = false) => { try { audio ??= new AudioContext(); const t0 = audio.currentTime; (alarm ? [880, 660, 880, 660] : [660, 880]).forEach((f, i) => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.18, t0 + i * .17); g.gain.exponentialRampToValueAtTime(.001, t0 + i * .17 + .16); o.connect(g).connect(audio.destination); o.start(t0 + i * .17); o.stop(t0 + i * .17 + .17); }); } catch { /* 소리는 없어도 된다 */ } };
const later = (ms, f) => setTimeout(() => { f(); render(); }, ms);
function send(text, urgent = false) { const m = board.say(me.id, text, Date.now(), urgent); if (!m) return; $('heard').textContent = `상황실에 보냈어요: “${m.text}”`; $('typed').value = ''; chime(m.urgent); if (m.urgent) navigator.vibrate?.([200, 100, 200]); if (!m.urgent) tab = 'talk'; render(); }

// ---- 근무자 화면 ----
$('agree').onclick = () => { const t = Date.now(); board.consent(me.id, t); board.start(me.id); board.move(me.id, { ...at(0, 0), lat: board.post(me.post).lat, lng: board.post(me.post).lng }, t); M.map.easeTo({ center: ll(board.post(me.post)) }); render(); };
$('rest').onclick = () => { me.status === 'rest' ? (board.start(me.id), board.move(me.id, { lat: board.post(me.post).lat, lng: board.post(me.post).lng }, Date.now())) : board.rest(me.id); render(); };
$('end').onclick = () => { board.end(me.id); render(); };
$('danger').onclick = () => send('긴급사항 발생! 지금 도와주세요', true);
$('type').onsubmit = e => { e.preventDefault(); send($('typed').value); };
for (const q of ['화장실 교대 부탁해요', '생수가 부족해요', '사람이 너무 몰려요', '아이를 잃어버렸대요']) $('quick').append(h('button', { textContent: q, onclick: () => send(q) }));
const Rec = window.SpeechRecognition ?? window.webkitSpeechRecognition; let rec = null;
const micOff = () => { rec = null; $('mic').classList.remove('on'); $('micText').textContent = '눌러서 말하기'; };
$('mic').onclick = () => {
  if (rec) return rec.stop();
  if (!Rec) { $('heard').textContent = '이 브라우저는 말하기를 지원하지 않아요. 아래에 글로 적어 주세요.'; return $('typed').focus(); }
  rec = new Rec(); rec.lang = 'ko-KR'; rec.interimResults = true; let final = '';
  rec.onresult = e => { const all = [...e.results]; final = all.filter(r => r.isFinal).map(r => r[0].transcript).join(' '); $('heard').textContent = all.map(r => r[0].transcript).join(' '); };
  rec.onerror = e => { $('heard').textContent = e.error === 'not-allowed' ? '마이크가 꺼져 있어요. 주소창의 자물쇠를 눌러 마이크를 허용하거나 글로 적어 주세요.' : '잘 못 들었어요. 다시 눌러 말해 주세요.'; };
  rec.onend = () => { micOff(); if (final.trim()) send(final); };
  $('mic').classList.add('on'); $('micText').textContent = '듣고 있어요. 다 말하면 누르세요'; $('heard').textContent = ''; try { rec.start(); } catch { micOff(); }
};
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
    if (w.status === 'moving' && w.order) { const to = board.post(w.order.to), d = distance(w.pos, to), k = Math.min(1, 7 / d); board.move(w.id, { lat: w.pos.lat + (to.lat - w.pos.lat) * k, lng: w.pos.lng + (to.lng - w.pos.lng) * k }, t); if (d < 9 && w !== me) { board.arrive(w.id); board.say(w.id, '도착했습니다', t); const id = w.bubble; setTimeout(() => { if (w.bubble === id) { w.bubble = null; render(); } }, 5000); } }
    else if (w !== me) { const p = board.post(w.post), a = t / 9000 + w.name.charCodeAt(0); board.move(w.id, { lat: p.lat + 5e-5 * Math.sin(a), lng: p.lng + 9e-5 * Math.cos(a * 1.3) }, t); } else board.move(w.id, w.pos, t);
  }
  render();
}, 500);
later(3500, () => { board.say(crew[1].id, '나 지금 화장실 가고 싶은데 교대 좀 누가 올 수 있나요?', Date.now()); chime(); });
T.map.on('load', render); M.map.on('load', render); render();
