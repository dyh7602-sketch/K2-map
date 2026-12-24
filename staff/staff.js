import { createBoard, placeAsked, phoneText, parseCrew, STATUS, agoText, inviteText, approval, wayTo, solvedText, calledIn } from '../lib/staff.js';
import { formal, brief, build, album, docx, workDay, clock, isSpecial } from '../lib/journal.js';
import { fillForm } from '../lib/form.js';
import { tablesOf, crewRows, telOf } from '../lib/crewfile.js';
import { NEAR, dayKey, timeText, startOf, startAt, lateNow, cameFor, isNear, speedOf, minutes } from '../lib/duty.js';
import { report } from '../lib/report.js';
import { weatherText, weatherUrl } from '../lib/weather.js';
import { smallTalk } from '../lib/chat.js';
import { answer, whenText, turnText } from '../lib/ask.js';
import { command } from '../lib/command.js';
import { beat, table, turnOf, stepOf, slots, minutesIn } from '../lib/shift.js';
import { nearby } from '../lib/places.js';
import { recordVoice, canRecord, isClip as isVoice } from '../lib/voice.js';
import { docText, DOCS } from '../lib/docs.js';
import { platesIn, carsSaid, last4 } from '../lib/cars.js';
import { drawJournal, journalText, pdf } from '../lib/paper.js';
import { drawStack } from '../lib/floors.js';
import { bizNumber, bizText } from '../lib/seal.js';
import { KEEPS, DAY, daysOf, keepText, eventAt, endEvent, autoEnd } from '../lib/keep.js';
import { parsePlans, isPlanAsk, isPlanDrop, duePlans, plansOf, planLine, hmText, onDay } from '../lib/plan.js';
import { diaryDays, diaryOf, diaryText } from '../lib/diary.js';
import { fix, best } from '../lib/hear.js';
import { topic, lookUp } from '../lib/wiki.js';
import { find as findHelp, howTo, steps, HOW, isAgain, isRecall, recall, resume, echo } from '../lib/brain.js';
import { watchVoice } from '../lib/barge.js';
import { LANGS, PHRASES, langOf, langIn, phrase, able, prepare, translate, webLink } from '../lib/interp.js';
import { nameHere, venueAt } from '../lib/place.js';
import { reelStore, recordReel, tooOld, lengthText, shrink, cut } from '../lib/reel.js';
import { viewer, sender, relaySender, relayViewer, RELAY, RELAY_MAX } from '../lib/cast.js';
import { findVenues, splitHall, guessKind, PLANS, drawPlan, hallsOf, hallAt, hallsIn, hallLabel, hallPlans, hallPosts, drawHall, findFestivals, placeQueries } from '../lib/venues.js';
import { wallGrid, findPath, toRoute, fitPlan } from '../lib/indoor.js';
import { parseRoute, createGuide, roundMeters, naverUrl } from '../lib/nav.js';
import { distanceText, walkText, distance } from '../lib/geo.js';

// 연습 화면: 이천 예스파크의 실제 도로 지도 위에 지어낸 포지션과 가짜 근무자를 올린다. 아무것도 저장하거나 보내지 않는다(말하기를 쓰면 휴대폰의 음성 인식 서비스가 소리를 듣는다).
const $ = id => document.getElementById(id), O = { lat: 37.2917, lng: 127.3822 };
const at = (x, y) => ({ lat: O.lat + y / 111195, lng: O.lng + x / (111195 * Math.cos(O.lat * Math.PI / 180)) }), ll = p => [p.lng, p.lat];
const POSTS = [['gate', '정문', 40, -150], ['info', '안내소', -125, 0], ['medic', '의무실', -20, -70], ['market', '판매 구역', 80, -45], ['craft', '체험관', 182, -25], ['stage', '중앙 무대', -30, 75], ['parkA', '주차장 A', -139, -100], ['parkB', '주차장 B', 168, -185]].map(([id, name, x, y]) => ({ id, name, ...at(x, y) }));
const COLOR = { invited: '#64748b', ready: '#64748b', placed: '#1d4ed8', moving: '#c2410c', rest: '#64748b', done: '#64748b' };
const ASK = new URLSearchParams(location.search), LIVE = ASK.has('live');
// 주소만 열면 먼저 고르게 한다: 회사 등록, 총괄 로그인, 연습
if (!LIVE && !ASK.has('demo')) {
  const go = q => () => { location.href = `${location.pathname}?${q}`; }, b = (cls, text, small, q) => { const x = document.createElement('button'); x.className = cls; x.innerHTML = '<b></b><small></small>'; x.children[0].textContent = text; x.children[1].textContent = small; x.onclick = go(q); return x; }, box = document.createElement('div'); box.innerHTML = '<h2>ON-지기</h2><p>행사장 근무자의 위치와 지시를 한눈에 보는 앱이에요.</p>';
  box.append(b('main', '회사 등록하기', '처음이에요. 사업자등록번호를 넣고 사용 코드를 받을게요', 'live&join'), b('main in', '총괄 로그인', '이미 등록한 회사예요', 'live'), b('plain', '연습해 보기', '가짜 근무자로 눌러 볼게요', 'demo'), Object.assign(document.createElement('p'), { className: 'hint', textContent: '근무자는 총괄에게 받은 링크로 들어오세요.' })); $('login').replaceChildren(box); $('login').hidden = false; document.title = 'ON-지기'; const stay = () => { for (let i = history.state?.stay ?? 0; i < 3; i++) history.pushState({ stay: i + 1 }, ''); }; addEventListener('pointerdown', stay, true); addEventListener('popstate', () => { stay(); box.querySelector('.hint').textContent = '여기가 처음 화면이에요. 닫으려면 휴대폰의 홈 단추를 누르세요.'; }); await new Promise(() => {});
}
const board = createBoard(LIVE ? { event: '', posts: [], unique: true } : { event: '이천 도자기 축제 행사장', posts: POSTS }), S = board.state;
const crew = LIVE ? [] : [['김하늘', 'gate'], ['이바다', 'stage'], ['박구름', 'market'], ['최나무', 'craft'], ['정별', 'parkA'], ['한솔', 'info'], ['순찰1 강산', 'medic'], ['순찰2 들찬', 'gate'], ['순찰3 미르', 'parkB'], ['순찰4 새론', 'craft']].map(([name, post], i) => board.add({ name, phone: `010-0000-00${String(i < 9 ? i + 1 : i + 11).padStart(2, '0')}`, post }).worker);
if (!LIVE) S.shifts = [{ id: 'demo', site: 'main', posts: ['gate', 'info'], people: ['김하늘', '한솔', '이바다'], work: 60, mode: 'push', from: Date.now() - 12e5 }]; // 연습: 두 자리에 세 명, 10분 뒤 교대
const NOBODY = { id: '', name: '', post: '', site: '', status: 'done', consent: null, pos: null, trail: [], order: null, call: null, inbox: null };
let live = null, role = 'demo', selected = null, me = crew[0] ?? NOBODY, tab = 'people', now = Date.now(), seeAll = false, quiet = '', folded = null, hearing = null, atSite = false; const fullMap = new Map(), keepFull = () => { fullMap.set(me.id, seeAll); if (live) try { localStorage.setItem(`onj-all-${me.site}`, seeAll ? 1 : ''); } catch { /* 이번에만 기억한다 */ } }; // 전체 맵 보기는 내가 끌 때까지 켜 둔다
if (!LIVE) board.setViewer(crew[1].id, true);
let site = S.sites[0], noticeTo = 'all', lastOk = null, askId = null, placing = null, fixing = false, joining = false, guide = null, whole = false, peek = null, talkTo = null, talkMode = null, talkHear = null, laying = null; const walks = new Map();
const ALL = { id: '*', name: '전체', kind: 'outdoor' }, inScope = id => whole || id === site.id || many.has(id); // 지정 관리에서는 고른 행사장 일만
/** 그 포지션의 사람들: 들어온 근무자, 초대만 한 사람(지도에 점이 없는 사람은 이름을 포지션에 적는다) */
const onPost = p => { const crewAt = S.workers.filter(w => w.post === p.id && !['waiting', 'refused', 'blocked', 'left'].includes(w.status)), soon = S.roster.filter(e => e.post === p.id && !e.used); return { crewAt, soon, empty: !crewAt.length && !soon.length, names: [...crewAt.filter(w => !w.pos), ...soon].map(x => x.name).join(', ') }; };
const here = () => S.workers.filter(w => w.site === site.id), herePosts = id => S.posts.filter(p => p.site === id), siteOf = id => S.sites.find(x => x.id === id) ?? site;
const metres = (o, x, y) => ({ lat: o.lat + y / 111195, lng: o.lng + x / (111195 * Math.cos(o.lat * Math.PI / 180)) });
// ---- 실내 지도: 그림 한 장을 실제 크기로 깔고, 검은 선을 벽으로 읽는다 ----
function planFrom(draw, w, h) {
  const k = Math.min(1, 1600 / Math.max(w, h)), c = Object.assign(document.createElement('canvas'), { width: Math.round(w * k), height: Math.round(h * k) }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); draw(x, c.width, c.height);
  const s = 640 / Math.max(c.width, c.height), g = Object.assign(document.createElement('canvas'), { width: Math.round(c.width * s), height: Math.round(c.height * s) }), y = g.getContext('2d'); y.drawImage(c, 0, 0, g.width, g.height);
  const d = y.getImageData(0, 0, g.width, g.height).data, lum = new Uint8Array(g.width * g.height); for (let i = 0; i < lum.length; i++) lum[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
  return { url: c.toDataURL('image/jpeg', .85), ratio: c.height / c.width, grid: wallGrid(lum, g.width, g.height) };
}
const mayMake = () => !live || live.canMake ? null : { error: '새 행사장은 1번 총괄만 만들 수 있어요.' };
function addIndoor(name, center, wide, plan) { return mayMake() ?? board.addSite({ name, kind: 'indoor', center, wide, tall: wide * plan.ratio, plan }); }
/** 상황실이 보고 있는 층과 내가 있는 층 */
const viewing = new Map(), seeF = x => { const all = board.floorsOf(x.id); return all.some(v => v.f === viewing.get(x.id)) ? viewing.get(x.id) : all[0]?.f ?? 1; }, layered = x => x?.kind === 'indoor' && !!x.floors?.length, planOf = (x, f) => board.floorsOf(x.id).find(v => v.f === f)?.plan ?? x.plan, floorName = (x, f) => board.floorsOf(x.id).find(v => v.f === f)?.name ?? '', onFloor = (x, f) => p => !layered(x) || (p.f ?? board.floorsOf(x.id)[0].f) === f;
const inPlan = (x, p) => Math.abs((p.lat - x.center.lat) * 111195) <= x.tall / 2 && Math.abs((p.lng - x.center.lng) * 111195 * Math.cos(x.center.lat * Math.PI / 180)) <= x.wide / 2;
/** 실내에서 벽을 피해 가는 길. 못 찾으면 직선 */
function indoorWay(x, a, b) {
  const g = planOf(x, a.f).grid, cos = 111195 * Math.cos(x.center.lat * Math.PI / 180), cell = p => [((p.lng - x.center.lng) * cos / x.wide + .5) * g.cols - .5, (.5 - (p.lat - x.center.lat) * 111195 / x.tall) * g.rows - .5];
  const path = findPath(g, cell(a), cell(b)); if (!path) return { line: [a, b], straight: true };
  const mid = path.slice(1, -1).map(([u, v]) => metres(x.center, ((u + .5) / g.cols - .5) * x.wide, (.5 - (v + .5) / g.rows) * x.tall)); return { line: [a, ...mid, b], straight: false };
}
const HALL = planFrom((x, w, h) => {
  x.strokeStyle = '#111'; x.lineWidth = 12; const l = (...p) => { x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a * w, b * h)); x.stroke(); };
  l([.44, .98], [.01, .98], [.01, .02], [.99, .02], [.99, .98], [.56, .98]); l([.01, .62], [.2, .62]); l([.28, .62], [.7, .62]); l([.78, .62], [.99, .62]); l([.5, .02], [.5, .42]); l([.5, .54], [.5, .62]);
  x.fillStyle = '#dbe6fb'; for (const [a, b] of [[.1, .14], [.27, .14], [.1, .36], [.27, .36], [.6, .14], [.78, .14], [.6, .36], [.78, .36]]) x.fillRect(a * w, b * h, .1 * w, .12 * h);
}, 1200, 800);
if (!LIVE) { const C = metres(O, 0, 2600), { site: hall } = addIndoor('실내 전시장', C, 120, HALL), P = {}; for (const [k, name, x, y] of [['in', '입구', 0, -32], ['desk', '접수대', -30, -20], ['a', 'A홀', -28, 10], ['b', 'B홀', 30, 10], ['store', '창고', 42, -22]]) P[k] = board.addPost(hall.id, { name, ...metres(C, x, y) }).post.id;
  for (const [i, [name, k]] of [['강별', 'in'], ['윤솔', 'desk'], ['도담', 'a'], ['하람', 'b']].entries()) crew.push(board.add({ name, phone: `010-0000-001${i}`, post: P[k] }).worker);
  for (const [city, lat, lng, names] of [['대구', 35.9071, 128.6131, ['서준', '보라']], ['부산', 35.1690, 129.1361, ['태오', '아라']], ['경주', 35.8391, 129.2882, ['지호', '새봄']]]) {
    const c = { lat, lng }, { site: x } = board.addSite({ name: `${city} 행사장`, kind: 'outdoor', center: c }), ps = [['정문', -40, -45], ['안내소', 45, 30], ['주차장', 70, -70]].map(([name, a, b]) => board.addPost(x.id, { name, ...metres(c, a, b) }).post.id);
    names.forEach((name, i) => crew.push(board.add({ name, phone: '', post: ps[i] }).worker));
  }
  for (const [name, p] of [['가람', 'gate'], ['나래', 'info'], ['다온', 'market'], ['라온', 'parkB'], ['마루', P.store]]) board.ask({ name, phone: '', post: p }, now); }
if (LIVE) {
  document.body.dataset.role = 'loading'; $('mode').textContent = '연결됨'; $('back').hidden = true;
  const makePlan = (x, url, set = p => { x.plan = p; }) => { const i = new Image(); i.onload = () => { set({ ...planFrom((c, w, h) => c.drawImage(i, 0, 0, w, h), i.width, i.height), url }); S.rev++; }; i.src = url; };
  live = await (await import('./live.js')).start(board, { makePlan, center: at(0, 10) }); role = live.role; site = S.sites[0]; document.body.dataset.role = role; if (role === 'worker') { document.body.dataset.view = 'worker'; me = board.find(live.uid) ?? { ...NOBODY, id: live.uid, site: site.id }; joining = me.status === 'done' && !me.name; }
}
crew.slice(1).forEach(w => { board.consent(w.id, now); board.start(w.id); const p = board.post(w.post); board.move(w.id, { lat: p.lat + 5e-5, lng: p.lng + 5e-5 }, now); });

// ---- 지도 ----
const fc = features => ({ type: 'FeatureCollection', features });
const BASE = await fetch('https://tiles.openfreemap.org/styles/liberty', { signal: AbortSignal.timeout(6000) }).then(r => r.json()).catch(() => ({ version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#eef1ea' } }] }));
for (const l of BASE.layers) if (JSON.stringify(l.layout?.['text-field'] ?? '').includes('name')) l.layout['text-field'] = ['coalesce', ['get', 'name:ko'], ['get', 'name']];
// 예스파크 건물 모양. 높이 자료는 없어서 바닥 넓이로 짐작했다
const [HOUSES, SHOPS] = await Promise.all(['buildings', 'places'].map(f => fetch(`../data/yespark-${f}.json`, { signal: AbortSignal.timeout(8000) }).then(r => r.json()).catch(() => ({ type: 'FeatureCollection', features: [] }))));
const HOUSE = ['interpolate', ['linear'], ['coalesce', ['get', 'h'], ['get', 'render_height'], 6], 4, '#f0dcc0', 7, '#e6c49a', 9, '#d9a87c', 11, '#b9c7d8', 40, '#8fb3d3'];
for (const l of BASE.layers) { if (/^poi_/.test(l.id)) l.minzoom = { poi_r1: 14, poi_transit: 14, poi_r7: 14.5, poi_r20: 15.5 }[l.id] ?? l.minzoom; if (l.id === 'highway-name-minor' || l.id === 'highway-name-path') l.minzoom = 14.5; }
if (BASE.sources.openmaptiles) BASE.layers.push({ id: 'numbers', type: 'symbol', source: 'openmaptiles', 'source-layer': 'housenumber', minzoom: 17, layout: { 'text-field': ['get', 'housenumber'], 'text-font': ['Noto Sans Regular'], 'text-size': 11 }, paint: { 'text-color': '#6b7280', 'text-halo-color': '#fff', 'text-halo-width': 1.4 } });
for (const l of BASE.layers) if (l.type === 'fill-extrusion') Object.assign(l.paint, { 'fill-extrusion-color': HOUSE, 'fill-extrusion-opacity': .95 });
const FLAT = { 'fill-color': '#ecd3ae', 'fill-outline-color': '#a9803f' }, WALLS = ['houses', 'building-3d'], FLOORS = ['houses-flat', 'building-flat'];
let solid = true, names = true; const tilt = () => solid ? 55 : 0;
for (const l of BASE.layers) if (l.type === 'line' && /^(road|bridge|tunnel)_/.test(l.id) && !/rail/.test(l.id)) l.paint['line-color'] = /casing/.test(l.id) ? '#d8c67c' : '#fff2a6'; // 길은 모두 옅은 노란색
const NOMAP = { show() {}, look() {}, draw() {}, center() {}, map: { on() {}, once() {}, easeTo() {}, jumpTo() {}, fitBounds() {}, resize() {}, getCenter: () => at(0, 0) } };
function makeMap(container, zoom) {
  if (role === (container === 'towerMap' ? 'worker' : 'owner')) return NOMAP;
  const map = new maplibregl.Map({ container, center: ll(site.center ?? at(0, 10)), zoom, pitch: tilt(), maxPitch: 65, attributionControl: { compact: true }, style: { ...BASE, light: { anchor: 'viewport', position: [1.4, 210, 35], intensity: .38 }, sources: { ...BASE.sources, shops: { type: 'geojson', data: SHOPS, attribution: 'Places: Meta, Foursquare, Microsoft (Overture Maps)' }, houses: { type: 'geojson', data: HOUSES, attribution: 'Buildings: <a href="https://zenodo.org/records/8174931" target="_blank" rel="noopener">Shi et al.</a> (CC BY 4.0, 단순화함) via <a href="https://overturemaps.org" target="_blank" rel="noopener">Overture Maps</a>' }, own: { type: 'geojson', data: fc([]) }, trail: { type: 'geojson', data: fc([]) }, way: { type: 'geojson', data: fc([]) }, rescue: { type: 'geojson', data: fc([]) }, posts: { type: 'geojson', data: fc([]) } },
    layers: [...structuredClone(BASE.layers).flatMap(l => l.type === 'fill-extrusion' ? [{ id: 'building-flat', type: 'fill', source: 'openmaptiles', 'source-layer': 'building', minzoom: 14, layout: { visibility: 'none' }, paint: FLAT }, { id: 'houses-flat', type: 'fill', source: 'houses', minzoom: 13, layout: { visibility: 'none' }, paint: FLAT }, l, { id: 'houses', type: 'fill-extrusion', source: 'houses', minzoom: 13, paint: { 'fill-extrusion-color': HOUSE, 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': .95, 'fill-extrusion-vertical-gradient': true } }] : [l]), { id: 'shops', type: 'symbol', source: 'shops', minzoom: 14.5, layout: { 'icon-image': ['get', 'icon'], 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-anchor': 'top', 'text-offset': [0, .8], 'text-max-width': 8, 'text-optional': true }, paint: { 'text-color': '#7a3e00', 'text-halo-color': '#fff', 'text-halo-width': 1.8 } },
      { id: 'cover', type: 'background', layout: { visibility: 'none' }, paint: { 'background-color': '#e9edf4' } },
      { id: 'trail', type: 'line', source: 'trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#c2410c', 'line-width': 5, 'line-opacity': .75 } }, { id: 'rescueEdge', type: 'line', source: 'rescue', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 9, 'line-opacity': .9 } }, { id: 'rescue', type: 'line', source: 'rescue', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#b42318', 'line-width': 5 } }, { id: 'way', type: 'line', source: 'way', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#1d4ed8', 'line-width': 5, 'line-dasharray': [.2, 2] } },
      { id: 'own', type: 'symbol', source: 'own', layout: { 'icon-image': 'shop', 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-anchor': 'top', 'text-offset': [0, .8], 'text-allow-overlap': true, 'icon-allow-overlap': true }, paint: { 'text-color': '#0b5a38', 'text-halo-color': '#fff', 'text-halo-width': 2 } },
      { id: 'spots', type: 'circle', source: 'posts', paint: { 'circle-radius': ['case', ['get', 'empty'], 11, 5], 'circle-color': ['case', ['get', 'empty'], '#1d4ed8', '#fff'], 'circle-stroke-width': 3, 'circle-stroke-color': ['case', ['get', 'empty'], '#fff', '#3b4256'] } }, // 근무자가 없는 자리는 파란 큰 원
      { id: 'posts', type: 'symbol', source: 'posts', layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-offset': ['case', ['get', 'empty'], ['literal', [0, 1.15]], ['literal', [0, .9]]], 'text-anchor': 'top', 'text-allow-overlap': true }, paint: { 'text-color': ['case', ['get', 'empty'], '#1d4ed8', '#3b4256'], 'text-halo-color': '#fff', 'text-halo-width': 2 } }] }, localIdeographFontFamily: '"Apple SD Gothic Neo","Noto Sans KR",sans-serif' });
  const pins = new Map(); let ready = false, shown = '';
  map.on('style.load', () => { ready = true; render(); });
  map.on('load', () => document.querySelector(`#${container} .maplibregl-ctrl-attrib`)?.classList.remove('maplibregl-compact-show'));
  // 이름표와 말풍선은 제자리 → 가까운 빈자리 순서로 놓고, 옮긴 것은 줄로 잇는다
  const hubs = new Map(), spread = () => {
    if (!hubs.size) return; const wide = map.getContainer().clientWidth, floor = map.getContainer().clientHeight - (map.getPadding().bottom || 0) - 8, done = [], hit = b => done.some(d => b.l < d.r + 4 && b.r > d.l - 4 && b.t < d.b + 4 && b.b > d.t - 4);
    const dots = [...hubs.values()].map(m => map.project(m.getLngLat())); for (const p of dots) done.push({ l: p.x - 4, r: p.x + 4, t: p.y - 4, b: p.y + 4 });
    for (const m of [...hubs.values()].sort((a, b) => +b.getElement().style.zIndex - +a.getElement().style.zIndex || a.getLngLat().lat - b.getLngLat().lat)) {
      const el = m.getElement(), p = map.project(m.getLngLat()), w = el.offsetWidth, hh = el.offsetHeight, inside = p.x > 0 && p.x < wide && p.y > 0 && p.y < floor, box = (dx, dy) => ({ l: p.x + dx - w / 2, r: p.x + dx + w / 2, t: p.y + dy - hh, b: p.y + dy }), fit = b => b.l >= 6 && b.r <= wide - 6 && b.t >= 6 && b.b <= floor; let best = null;
      if (inside) for (let dy = -240; dy <= 300; dy += 6) for (let dx = -w; dx <= w; dx += w / 12) { const far = Math.hypot(dx, dy + 12 + (dy > 0 ? -hh : 0)); if (best && far >= best.far) continue; const b = box(dx, dy); if (fit(b) && !hit(b)) best = { dx, dy, far }; }
      const { dx, dy } = best ?? (inside ? { dx: Math.max(6 + w / 2 - p.x, Math.min(0, wide - 6 - w / 2 - p.x)), dy: Math.max(-12, 6 + hh - p.y) } : { dx: 0, dy: -12 }); // 빈자리가 없으면 화면 안에라도 둔다
      done.push(box(dx, dy)); m.setOffset([dx, dy]); const x = -dx, y = hh / 2 - dy; el.style.setProperty('--len', `${Math.hypot(x, y)}px`); el.style.setProperty('--ang', `${Math.atan2(y, x)}rad`);
    }
  }; map.on('move', spread);
  const spots = new Map(), far = () => map.getContainer().classList.toggle('far', map.getZoom() < 13.5); map.on('zoom', far); far();
  return { map, center(x, zoom) { x.kind === 'indoor' ? map.fitBounds([ll(metres(x.center, -x.wide / 2, -x.tall / 2)), ll(metres(x.center, x.wide / 2, x.tall / 2))], { padding: { top: 110, bottom: 20, left: 16, right: 16 }, duration: 0, pitch: 0, bearing: 0 }) : map.jumpTo({ center: ll(x.center ?? at(0, 10)), zoom, pitch: tilt() }); },
  /** 일반(건물 바닥 모양)·3D(세운 건물)와 장소 이름 켜고 끄기 */
  look() { if (!ready) return; const set = (id, on) => { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); }; WALLS.forEach(id => set(id, solid)); FLOORS.forEach(id => set(id, !solid)); set('shops', names); set('own', names); for (const l of map.getStyle().layers) if (/^poi_/.test(l.id)) set(l.id, names); },
  /** 이 근무지의 바탕(실내면 그림)과 포지션을 깐다 */
  show(x, more = []) {
    const boss = container === 'towerMap', f = container === 'workerMap' ? layered(x) && board.find(me.id) ? board.floorOf(me.id) : board.floorsOf(x.id)[0]?.f : seeF(x), plan = planOf(x, f), all = new Set([x.id, ...more]), key = `${x.id}:${x.kind === 'indoor' ? `${f}:${plan?.url?.length}` : ''}/${[...all].join()}/${S.posts.filter(p => all.has(p.site)).length}/${S.rev}/${S.posts.filter(p => all.has(p.site)).map(p => { const o = onPost(p); return boss ? `${o.empty ? 0 : 1}${o.names}` : `${live ? p.vacant : o.empty}`; }).join('|')}`; if (ready) overlay(map, x); if (!ready || shown === key) return; const moved = shown.split('/')[0] !== x.id; shown = key;
    map.getSource('own').setData(fc(S.places.filter(p => all.has(p.site)).map(p => ({ type: 'Feature', properties: { name: p.name }, geometry: { type: 'Point', coordinates: ll(p) } }))));
    const spotsHere = S.posts.filter(p => all.has(p.site) && p.lat != null); map.setLayoutProperty('posts', 'text-allow-overlap', spotsHere.length < 14); // 포지션이 많으면 이름이 겹치지 않게, 가까이 보면 다 나온다
    map.getSource('posts').setData(fc(S.posts.filter(p => all.has(p.site) && p.lat != null && onFloor(x, f)(p)).map(p => ({ type: 'Feature', properties: boss ? { id: p.id, name: [p.name, onPost(p).names].filter(Boolean).join('\n'), empty: onPost(p).empty } : { id: p.id, name: p.name, empty: live ? !!p.vacant : onPost(p).empty }, geometry: { type: 'Point', coordinates: ll(p) } })))); if (!moved) return;
    if (map.getLayer('plan')) map.removeLayer('plan'); if (map.getSource('plan')) map.removeSource('plan');
    map.setLayoutProperty('cover', 'visibility', x.kind === 'indoor' ? 'visible' : 'none');
    if (x.kind === 'indoor') { const [w, h] = [x.wide / 2, x.tall / 2]; map.addSource('plan', { type: 'image', url: plan.url, coordinates: [[-w, h], [w, h], [w, -h], [-w, -h]].map(p => ll(metres(x.center, ...p))) }); map.addLayer({ id: 'plan', type: 'raster', source: 'plan', paint: { 'raster-fade-duration': 0 } }, 'trail'); }
  }, sites(list) {
    for (const [id, m] of spots) if (!list.some(v => v.x.id === id)) { m.remove(); spots.delete(id); }
    for (const { x, on, off, hot } of list) { let m = spots.get(x.id); if (!m) { const el = document.createElement('button'); el.className = 'spot'; el.innerHTML = '<b></b><small></small>'; el.onclick = e => { e.stopPropagation(); stepIn(siteOf(x.id)); }; m = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(ll(x.center)).addTo(map); spots.set(x.id, m); } m.setLngLat(ll(x.center)); const [b, s] = m.getElement().children; b.textContent = x.name; s.textContent = hot ? `긴급 ${hot}건` : `켜짐 ${on} · 꺼짐 ${off}`; m.getElement().classList.toggle('hot', !!hot); }
  }, /** 전체 관리: 행사장마다 이름표와 가장 새 말풍선. 겹치면 비켜 놓는다 */
  hubs(list) {
    for (const [id, m] of hubs) if (!list.some(v => v.x.id === id)) { m.remove(); hubs.delete(id); }
    for (const { x, spot, m: msg, t } of list) {
      let m = hubs.get(x.id); if (!m) { const el = document.createElement('div'); el.className = 'hub'; el.innerHTML = '<button type="button" class="hubSay"><b></b><span></span></button><button type="button" class="hubName"><b></b><small></small></button>'; el.children[1].onclick = e => { e.stopPropagation(); stepIn(siteOf(x.id)); }; m = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(ll(spot)).addTo(map); hubs.set(x.id, m); }
      m.setLngLat(ll(spot)); const el = m.getElement(), [say, name] = el.children, set = (e, v) => { if (e.textContent !== v) e.textContent = v; }; say.hidden = !msg; el.classList.toggle('hot', !!t.hot); el.style.zIndex = t.hot ? 3 : msg ? 2 : 1;
      if (msg) { set(say.children[0], `${x.name} · ${board.find(msg.worker).name}`); set(say.children[1], msg.text); name.hidden = true; say.onclick = e => { e.stopPropagation(); openSaid(msg); }; } else name.hidden = false; set(name.children[0], x.name); set(name.children[1], t.hot ? `긴급 ${t.hot}건` : `켜짐 ${t.on} · 꺼짐 ${t.off}`);
    }
    spread();
  }, draw(list, trailOf, way) {
    const quietMap = onlyVoice(container === 'workerMap' ? 'worker' : 'owner');
    for (const w of S.workers) {
      const show = list.includes(w) && w.pos;
      let m = pins.get(w.id);
      if (!show) { m?.marker.remove(); pins.delete(w.id); continue; }
      if (!m) {
        const el = document.createElement('div'); el.className = 'w'; el.innerHTML = '<div class="say" hidden><span></span></div><div class="tag"></div><div class="stem"></div>';
        if (container === 'workerMap') { let hold = null; const off = () => { clearTimeout(hold); hold = null; }; el.oncontextmenu = e => { e.preventDefault(); if (w === me && e.pointerType === 'mouse') { off(); el.dataset.held = ''; askHere(); } }; /* 마우스는 오른쪽 단추로도 */ el.onpointerdown = () => { el.dataset.held = ''; off(); if (w === me) hold = setTimeout(() => { el.dataset.held = 1; navigator.vibrate?.(40); askHere(); }, 600); }; for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, off); map.on('dragstart', off); }
        el.onclick = e => { if (el.dataset.held) return void (el.dataset.held = ''); if (placing || laying || fixing || choosing) return; /* 자리를 찍는 중에는 지도를 누른 것으로 친다 */ const id = e.target.closest('.shot')?.dataset.id; if (id) return openMedia(id, container === 'workerMap'); if (container === 'workerMap') return w === me ? micMe() : null; if (talkTo === w.id) { const b = $('talkCard').querySelector('.mic'); if (b) return b.click(); } openTalk(w); };
        m = { el, marker: new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, 8] }).setLngLat(ll(w.pos)).addTo(map) }; pins.set(w.id, m);
      }
      m.marker.setLngLat(ll(w.pos));
      const sought = container === 'towerMap' && peek?.worker === w.id && peek.until > Date.now(); // 전체 관리에서 눌러 찾아온 말이 먼저
      const own = (container === 'workerMap' && w === me && hearing) ? { text: hearing } : board.emergency(w.id) ?? (sought ? board.message(peek.id) : w.bubble && board.message(w.bubble)), hot = own?.urgent, asked = container === 'towerMap' && w.id === talkTo && !hot && (talkHear !== null ? { text: talkHear || '말하세요' } : null), called = !asked && !sought && w.call && !w.call.done && !own?.urgent && !(w === me && hearing), msg = asked || (called ? { text: `${w.call.all ? '전체 전달' : '상황실'}: ${w.call.text}` } : own || (container === 'towerMap' && acks.get(w.id) > Date.now() ? { text: '네, 알겠습니다' } : own)), [say, tag] = m.el.children;
      const words = say.querySelector(':scope > span'); if (words.textContent !== (msg?.text ?? '')) words.textContent = msg?.text ?? '';
      const pic = w.bubble && board.message(w.bubble); if (live && pic?.media && !pic.media.url) live.pic(w.site, pic.id); const shot = pic?.media?.url && (container !== 'workerMap' || board.canOpen(me.id, pic.id)) ? pic : null;
      if ((say.dataset.shot ?? '') !== (shot?.id ?? '')) { say.dataset.shot = shot?.id ?? ''; say.querySelector('.shot')?.remove(); if (shot) say.prepend(thumb(shot)); }
      say.hidden = !msg || quietMap && !msg.urgent && !asked && !(w === me && hearing && container === 'workerMap'); tag.textContent = w.name;
      m.el.style.setProperty('--c', msg?.urgent ? '#b42318' : COLOR[w.status]); m.el.style.zIndex = msg?.urgent ? 3 : msg ? 2 : w.id === selected ? 1 : 0;
      m.el.classList.toggle('tower', !!called); m.el.classList.toggle('speakNow', !!asked && !talkHear); m.el.classList.toggle('cast', container === 'towerMap' ? casts().some(c => c.id === w.id) : cast?.stream && cast.who === w.id); m.el.classList.toggle('wait', container === 'towerMap' && !!called && !!w.call.all); m.el.classList.toggle('me', container === 'workerMap' && w === me); m.el.classList.toggle('hearing', container === 'workerMap' && w === me && hearing !== null); m.el.classList.toggle('alarm', !!msg?.urgent); m.el.classList.toggle('on', w.id === selected);
    }
    map.getSource('trail')?.setData(fc(trailOf.filter(w => w.trail.length > 1).map(w => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: w.trail.map(ll) } }))));
    map.getSource('way')?.setData(fc(way ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: way.map(ll) } }] : []));
    map.getSource('rescue')?.setData(fc(container === 'towerMap' ? [...rescue.values()].filter(q => q.line?.length > 1 && q.to === 'go' && list.some(w => w.id === q.id)).map(q => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: q.line.map(ll) } })) : []));
  } };
}
const T = makeMap('towerMap', innerWidth < 1000 ? 15.3 : 16), M = makeMap('workerMap', 16);

// ---- 그리기 ----
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const postName = id => board.post(id)?.name ?? '포지션 미정';
/** 정문으로, 안내소로 */
const toward = id => { const n = postName(id), c = (n.charCodeAt(n.length - 1) - 0xac00) % 28; return n + (/[가-힣]$/.test(n) && c && c !== 8 ? '으로' : '로'); };
function people() {
  const crewHere = here().filter(w => !['waiting', 'refused', 'left'].includes(w.status)), all = crewHere.length > 0 && crewHere.every(w => w.viewer), share = h('button', { className: 'share', textContent: '모든 근무자에게 전체 맵 보여주기', onclick: () => { board.setAllViewers(!all, site.id); render(); } }); share.setAttribute('aria-pressed', all);
  const sees = crewHere.filter(w => w.viewer).length, fold = h('button', { className: 'viewFold', textContent: `전체 맵 볼 사람 정하기 · ${sees}명 ${pickView ? '▴' : '▾'}`, onclick: () => { pickView = !pickView; render(); } }); fold.setAttribute('aria-expanded', pickView);
  const picks = h('div', { className: 'picks', hidden: !pickView }, h('p', { className: 'hint', textContent: '앱을 켜고 끄는 것과는 상관없어요. 켠 사람만 다른 근무자의 위치까지 봐요.' }), ...crewHere.filter(w => w.status !== 'blocked').map(w => { const b = h('button', { onclick: () => { board.setViewer(w.id, !w.viewer); render(); } }, h('b', { textContent: w.name }), h('span', { textContent: w.viewer ? '전체 맵 켜짐' : '전체 맵 꺼짐' })); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', w.viewer); return b; }), share);
  return [h('button', { className: 'enroll', textContent: '+ 근무자 등록하기', onclick: () => { tab = 'gate'; openPanel(true); render(); $('add').scrollIntoView(); } }), h('button', { className: 'enroll file', textContent: '근무자 파일로 올리기', onclick: () => $('crewPick').click() }), fold, picks, h('button', { className: 'viewFold', textContent: '근무자별 오간 말 찾기', onclick: () => openDiary() }), ...crewHere.map(w => {
    const left = board.remaining(w.id), open = w.id === selected;
    const head = h('button', { onclick: () => { selected = open ? null : w.id; if (!open && w.pos && site.kind !== 'indoor') T.map.easeTo({ center: ll(w.pos) }); render(); } },
      h('span', { className: 'dot' }), h('span', { className: 'who' }, h('b', { textContent: w.name }), h('span', { textContent: (w.order ? `${postName(w.post)} → ${postName(w.order.to)}` : postName(w.post)) + (w.viewer ? ' · 전체 맵' : '') })),
      h('span', { className: 'state' }, w.order && !w.order.departed ? '지시 보냄' : STATUS[w.status], h('span', { className: 'when', textContent: left !== null && w.order.departed ? `${distanceText(left)} 남음` : agoText(w.seen, now) })));
    head.setAttribute('aria-expanded', open);
    const row = h('div', { className: `person${open ? ' open' : ''}` }, head); row.style.setProperty('--c', COLOR[w.status]);
    if (open) {
      const acts = h('div', { className: 'acts' }), on = ['placed', 'moving'].includes(w.status);
      if (on) {
        row.append(h('p', { className: 'lab', textContent: `${w.name}님에게 지시하기` }), speakBox(`예: 주차장 B로 이동해 주세요`, text => callWorker(w, text), ''));
        const pick = h('select', {}, new Option('포지션 골라 보내기', ''), ...herePosts(w.site).filter(p => p.id !== w.post).map(p => new Option(p.name, p.id))); pick.setAttribute('aria-label', '이동할 포지션');
        pick.onchange = () => { if (pick.value) { const to = pick.value; pick.blur(); callWorker(w, `${toward(to)} 이동해 주세요`); } }; acts.append(pick);
      }
      if (on && w.pos) acts.append(h('button', { textContent: '여기까지 길 보기', onclick: () => { if (small()) openPanel(false); wayFromMe(w); } }));
      const view = h('button', { className: 'share', textContent: '이 사람에게 전체 맵 보여주기', onclick: () => { board.setViewer(w.id, !w.viewer); render(); } }); view.setAttribute('aria-pressed', w.viewer);
      if (w.phone) acts.append(h('a', { href: `tel:${w.phone}`, textContent: `전화 ${w.phone}`, onclick: e => e.preventDefault() }));
      if (w.status === 'invited') acts.append(h('button', { textContent: '근무자 링크', onclick: () => { tab = 'gate'; showInvite(w); render(); $('invite').scrollIntoView(); } }));
      if (!live) acts.append(h('button', { textContent: '이 사람 휴대폰 보기', onclick: () => { be(w); go('worker'); } }));
      acts.append(w.status === 'blocked' ? h('button', { textContent: '다시 허락하기', onclick: () => { board.approve(w.id); render(); } }) : h('button', { textContent: '사용 허가 거두기', onclick: () => { board.block(w.id); if (w === me) stopGuide(); render(); } }));
      const p1 = privacyAt(w); row.append(h('p', { className: 'hint agreed', textContent: `개인정보 동의: ${p1 ? stamp(p1) : '기록 없음 (예전에 등록한 사람). 다시 들어올 때 물어봐요'}${w.consent ? ` · 위치 동의: ${stamp(w.consent)}` : ''}` }));
      const kill = h('button', { type: 'button', className: 'kill', textContent: dropSure === w.id ? '한 번 더 누르면 지워요 (오간 말·사진·영상은 남아요)' : '근무자 삭제', onclick: () => { if (dropSure !== w.id) { dropSure = w.id; setTimeout(() => { if (dropSure === w.id) { dropSure = null; render(); } }, 7000); return render(); } dropSure = selected = null; removeWorker(w); } });
      acts.append(h('button', { textContent: '오간 말 보기', onclick: () => openDiary(w.id) })); row.append(outButton(w), acts, view, kill);
      if (on && !live) row.append(h('p', { className: 'lab', textContent: `내가 ${w.name}이라면 (연습)` }), speakBox('예: 화장실 가고 싶어요, 상황 발생', text => { be(w); send(text); }, 'self'));
    }
    return row;
  })];
}
/** 말하거나 적어서 보내는 칸 */
function speakBox(hint, done, kind) {
  const input = h('input', { placeholder: hint, maxLength: 200 }), mic = h('button', { type: 'button', textContent: '말하기' }), f = h('form', { className: `speak ${kind}`, onsubmit: e => { e.preventDefault(); const v = input.value; input.value = ''; input.blur(); if (v.trim()) done(v); } }, input, mic);
  input.addEventListener('focus', () => { if (mic.classList.contains('on')) { dropRec(); input.value = ''; } }); input.setAttribute('aria-label', hint); mic.onclick = () => listen(mic, text => { input.value = text; }, text => { if (text === null) { input.placeholder = '마이크를 쓸 수 없어요. 적어 주세요'; input.focus(); } else { input.value = ''; if (text.trim()) done(text); } });
  return f;
}
function be(w) {
  if (rec) rec.abort(); if (w !== me) { stopGuide(); $('cOk').checked = false; } me = w; joining = fixing = atSite = false; seeAll = !!fullMap.get(w.id); $('heard').textContent = ''; focusMe();
  if (w.status === 'moving' && w.order) { walks.delete(w.id); startGuide({ post: board.post(w.order.to) }, true); }
  const q = rescue.get(w.id); if (!live && q?.to === 'go' && !q.there && w.call?.spot) { startGuide({ spot: w.call.spot }, !!w.call.done, w.call.id); } // 출동 중이던 순찰의 휴대폰에는 길 안내가 떠 있다
}
const focusMe = () => { const x = siteOf(me.site), spot = me.pos ?? board.post(me.post); if (x.kind === 'indoor') M.center(x); else M.map.easeTo({ center: ll(spot?.lat != null ? spot : x.center ?? at(0, 0)), zoom: 17.2, pitch: tilt(), duration: 0 }); };
/** 상황실이 보는 근무지를 바꾼다 */
function setSite(x, stay = false) { whole = false; talkTo = laying = null; site = x; selected = null; placing = null; $('fPost').replaceChildren(...herePosts(x.id).map(p => new Option(p.name, p.id))); render(); if (!stay) T.center(x, innerWidth < 1000 ? 15.3 : 16); }
/** 허가 요청이 모두 모이는 곳. 말 한마디로 근무지 전체를 승인할 수 있다 */
const okay = (ids, text) => { lastOk = { ids, text }; if (S.workers.every(w => w.id !== askId || w.status !== 'waiting')) askId = null; speakOut(text); render(); };
const bulk = x => { const ids = board.approveAll(x.id); okay(ids, ids.length ? `${x.name} 근무자 ${ids.length}명을 승인했어요` : `${x.name}에는 기다리는 사람이 없어요`); };
const allow = w => { board.approve(w.id); okay([w.id], `${w.name}님을 승인했어요`); };
function gate() {
  const all = board.waiting().filter(w => inScope(w.site)), away = board.waiting().length - all.length, out = [h('p', { className: 'lab', textContent: '말로 승인하기' }), speakBox(`예: ${site.name} 다 승인해 줘`, text => {
    const a = approval(text, S.sites, all, site); if (a?.site) return bulk(a.site); if (a?.worker) return allow(a.worker);
    lastOk = { ids: [], text: a ? `“${text}” 누구를 승인할지 헷갈려서 아무도 승인하지 않았어요. 근무지 이름까지 말해 주세요.` : `“${text}” 승인하는 말이 아니라서 그대로 두었어요.` }; render();
  }, 'self')];
  if (lastOk) { const undo = lastOk.ids.filter(id => board.find(id).status !== 'waiting'), e = h('div', { className: 'done' }, h('span', { textContent: lastOk.text })); if (undo.length) e.append(h('button', { textContent: '되돌리기', onclick: () => { board.undo(undo); lastOk = null; render(); } })); out.push(e); }
  if (!all.length) out.push(h('p', { className: 'empty', textContent: '기다리는 사람이 없어요. 누가 쓰겠다고 하면 여기로 와요.' }));
  if (away) out.push(h('button', { type: 'button', className: 'viewFold', textContent: `다른 행사장에서 ${away}명이 기다려요 · 전체 관리로 보기`, onclick: () => seeWhole() }));
  for (const x of S.sites.filter(v => inScope(v.id))) { const list = board.waiting(x.id); if (!list.length) continue; out.push(h('h3', { textContent: x.name }), h('button', { className: 'bulk', textContent: `${list.length}명 모두 승인`, onclick: () => bulk(x) }),
    ...list.map(w => h('div', { className: 'ask' }, h('span', {}, h('b', { textContent: w.name }), h('small', { textContent: `${postName(w.post)} · ${agoText(w.asked, now)}` })), h('button', { className: 'yes', textContent: '허락', onclick: () => allow(w) }), h('button', { textContent: '거절', onclick: () => { board.refuse(w.id); if (askId === w.id) askId = null; render(); } })))); }
  if (!live) out.push(h('div', { className: 'acts' }, h('button', { textContent: '시험: 가짜 신청 100명 넣기', onclick: () => { const posts = herePosts(site.id); if (!posts.length) return; const n = S.workers.length; for (let i = 0; i < 100; i++) board.ask({ name: `근무자${n + i}`, phone: '', post: posts[i % posts.length].id }, Date.now()); render(); } })));
  return out;
}
/** 지시사항·업무 공유 */
function notices() {
  const list = S.notices.filter(n => n.site === site.id && n.id[0] !== 'b').reverse(), crewHere = here().filter(w => !['waiting', 'refused', 'blocked', 'left'].includes(w.status));
  if (noticeTo !== 'all' && !crewHere.some(w => w.id === noticeTo)) noticeTo = 'all';
  const to = h('select', { className: 'to', onchange: () => { noticeTo = to.value; to.blur(); render(); } }, new Option(`${site.name} 모두에게`, 'all', noticeTo === 'all'), ...crewHere.map(w => new Option(`${w.name}님에게만`, w.id, noticeTo === w.id))); to.setAttribute('aria-label', '받는 사람');
  return [h('p', { className: 'lab', textContent: '지시사항·업무 공유 보내기' }), to, speakBox('예: 12시에 교대합니다', text => sendNotice(text), ''), ...(list.length ? list.map(n => { const { all, left } = board.readers(n); return h('div', { className: 'msg' }, h('span', { className: 'kind', textContent: n.to === 'all' ? '모두' : board.find(n.to).name }), ' ', h('span', { className: 'when', textContent: agoText(n.at, now) }), h('p', { textContent: n.text }), h('span', { className: 'when', textContent: left.length ? `확인 ${all.length - left.length}/${all.length}명 · 아직: ${left.slice(0, 5).map(w => w.name).join(', ')}${left.length > 5 ? ` 외 ${left.length - 5}명` : ''}` : `${all.length}명 모두 확인했어요` })); }) : [h('p', { className: 'empty', textContent: '아직 보낸 지시사항이 없어요.' })])];
}
function sendNotice(text, to = noticeTo, clip = null) {
  if (to === 'all' && solvedText(text)) solveSaid();
  const n = board.notice(site.id, to, text, Date.now()); if (!n) return null; const got = board.announce(n); if (clip) { for (const w of got) w.call.v = true; giveClip(site.id, to === 'all' ? null : to, n.id, clip); }
  if (board.noticesFor(me.id).includes(n)) { ring(); later(900, () => { if (!n.read[me.id]) clip ? playClip(() => clip, n.text, '전체 전달') : speakOut(`${n.to === 'all' ? '전체' : me.name + '님'} 지시사항. ${n.text}`); }); }
  if (!live) board.readers(n).all.filter(w => w !== me && w.consent).forEach((w, i) => later(5000 + (i % 8) * 700, () => { if (w !== me) board.readNotice(n.id, w.id, Date.now()); }));
  render(); return n;
}
/** 목소리를 보낸다. 연습 화면에서는 이 휴대폰 안에서만 */
const clips = new Map(), giveClip = (site, who, id, url) => { clips.set(id, url); if (clips.size > 30) clips.delete(clips.keys().next().value); live?.sendVoice?.(site, who, id, url); }, clipFor = id => S.clips?.get(id) ?? clips.get(id) ?? null;
/** 근무자가 보낸 목소리를 찾아 둔다 */
function clipFrom(m) { if (clips.has(m.id)) return clips.get(m.id); const u = m.clip ?? live?.clipOf?.(m.site ?? board.find(m.worker)?.site, m.worker, m.id) ?? null; if (u) clips.set(m.id, u); return u; }
/** 상황실 → 근무자: 호출음, 음성, 말풍선을 함께 */
let dropSure = null;
/** 근무자 한 사람을 지운다. 그 휴대폰은 바로 연결이 끊기고, 다시 오려면 새로 허락받아야 한다 */
async function removeWorker(w) {
  const name = w.name; walks.delete(w.id); rescue.delete(w.id); if (calling === w.id) calling = null; if (cast?.who === w.id) stopCast(); board.retire(w.id); if (w === me) { stopGuide(); me = S.workers.find(x => x.site === w.site && x.consent) ?? me; }
  try { await live?.cutOff(w.site, w.id); } catch (e) { console.warn(e?.code ?? e); } duoDone(`${name}님을 지웠어요. 전화번호와 위치는 지워지고, 오간 말과 사진·영상은 업무 기록으로 남아요.`, 9000); render();
}
/** 본인이 지워 달라고 했을 때: 그 사람의 말, 사진, 영상, 이름까지 지운다 */
async function wipeWorker(w) { const name = w.name; try { if (live) await live.dropWorker(w.id); else board.dropWorker(w.id); await dropReels(r => r.w === w.id); $('diary').close(); duoDone(`${name}님의 기록을 모두 지웠어요. 저장한 일지는 그대로예요.`, 9000); } catch (e) { console.warn(e?.code ?? e); $('diaryMsg').textContent = '지우지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'; } render(); }
function callWorker(w, text, clip = null) {
  if (solvedText(text)) solveSaid(w);
  const m = board.call(w.id, text, Date.now()); if (!m) return; walks.delete(w.id); if (clip) { w.call.v = true; giveClip(w.site, w.id, m.id, clip); }
  if (live) return render();
  if (w === me) { ring(); later(900, () => { if (w.call?.id === m.id && !w.call.heard && hears('worker')) clip ? playClip(() => clip, m.text, '상황실입니다') : speakOut(`상황실입니다. ${m.text}`); }); }
  else later(2600, () => { if (w.call?.id !== m.id) return; w.call.done = true; board.heard(w.id); const go = w.order && !w.order.departed; board.say(w.id, go ? `네, ${postName(w.order.to)} 쪽으로 가겠습니다` : '네, 알겠습니다', Date.now()); if (go) board.depart(w.id, Date.now()); fade(w); });
  render();
}
const fade = w => { const id = w.bubble; setTimeout(() => { if (w.bubble === id) { w.bubble = null; render(); } }, live ? 20000 : 6000); };
function talk() {
  const list = S.log.filter(m => board.find(m.worker).site === site.id).reverse();
  return list.length ? list.map(m => {
    const w = board.find(m.worker), e = h('div', { className: `msg${m.urgent ? ' urgent' : ''}` }, h('span', { className: 'kind', textContent: m.kind }), m.from === 'tower' ? ` 상황실 → ${w.name} ` : ` ${w.name} · ${postName(w.post)} `, h('span', { className: 'when', textContent: agoText(m.at, now) }), h('p', { textContent: m.text }));
    if (live && m.media && !m.media.url) live.pic(w.site, m.id); if (m.media?.url) e.append(thumb(m, () => openMedia(m.id)));
    if (m.voice && clipFrom(m)) e.append(h('button', { type: 'button', className: 'plain hearIt', textContent: '▶ 목소리 다시 듣기', onclick: () => playClip(() => clipFrom(m), m.text) }));
    if (m.reply) e.append(h('p', { className: 'answer', textContent: `상황실: ${m.reply.text}` }));
    if (m.open || (m.urgent && !m.resolved)) e.append(answers(m));
    return e;
  }) : [h('p', { className: 'empty', textContent: '아직 메시지가 없어요. 근무자가 말하면 여기와 지도에 함께 떠요.' })];
}
/** 파일 칸: 근무자가 보낸 사진과 영상을 날짜, 시간, 이름과 함께 모아 본다 */
const viewed = m => !!(m.seen || m.reply || m.resolved), dayOf = t => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${'일월화수목금토'[d.getDay()]})`; }, isClip = m => m.media.type === 'video' || m.kind === '영상';
let fileMax = 30, fileKind = '', reels = [], dropping = null; const reelMem = reelStore(true), reelDisk = reelStore(), reelBox = new Proxy({}, { get: (_, k) => (live ? reelDisk : reelMem)[k] }) /* 연습 화면은 아무 데도 남기지 않는다 */, reelOn = () => pref('reel') !== 'off';
/** 이 휴대폰에 담아 둔 영상 목록을 다시 읽는다. 보관 기간이 지난 것은 먼저 지운다 */
async function loadReels() { try { let all = await reelBox.list(); const old = S.sites.length ? tooOld(all, Date.now(), id => S.sites.find(x => x.id === id)) : []; if (old.length) { await reelBox.drop(old); all = all.filter(r => !old.includes(r.id)); } reels = all; if ($('vault').open) drawFiles(); } catch (e) { console.warn('reel', e?.message ?? e); } }
async function dropReels(test) { try { await reelBox.drop(reels.filter(test).map(r => r.id)); await loadReels(); } catch (e) { console.warn('reel', e?.message ?? e); } }
const reelFail = e => { console.warn('reel', e?.message ?? e); duoDone(e?.name === 'QuotaExceededError' ? '이 휴대폰에 자리가 모자라서 영상을 더 담지 못했어요. 보관함에서 오래된 영상을 지워 주세요.' : '영상을 보관함에 담지 못했어요.', 9000); };
const reelMeta = (w, kind, at, id = crypto.randomUUID()) => ({ id, kind, at, site: w.site, siteName: siteOf(w.site).name, w: w.id, name: w.name, post: postName(w.post) });
/** 상황실 화면에 뜬 실시간 영상을 담기 시작한다 */
function keepTile(w, stream) { if (w.reel || !reelOn() || role === 'worker') return; const p = board.find(w.id); if (!p) return; w.reel = recordReel(stream, reelMeta(p, '실시간', Date.now()), reelBox, { onsave: () => loadReels(), onerror: reelFail }); if (w.reel) navigator.storage?.persist?.().catch(() => {}); }
function endReel(w) { clearInterval(w.tap); w.reel?.stop(); w.reel = null; }
/** 근무자가 찍어 보낸 영상이 다 오면 보관함에 담는다 */
const caught = new Set(); async function catchClips() { for (const v of live?.videosIn?.() ?? []) { const p = board.find(v.w); if (caught.has(v.id) || !p) continue; caught.add(v.id); if (reels.some(r => r.id === v.id)) continue; try { const u = Uint8Array.from(atob(v.b64), c => c.charCodeAt(0)), b = new Blob([u], { type: v.type }), m = board.message(v.id); await reelBox.add(v.id, 0, b); await reelBox.save({ ...reelMeta(p, '영상', m?.at ?? Date.now(), v.id), size: b.size, ms: v.ms }); await loadReels(); } catch (e) { reelFail(e); } } }
const vaultSites = () => S.sites, allFiles = () => vaultSites().flatMap(x => board.files(x.id).map(m => ({ m, r: reels.find(r => r.id === m.id), site: x.id })));
function drawFiles() {
  const fill = (id, first, rows) => { const e = $(id), old = e.value, sig = rows.join('|'); if (e.dataset.sig === sig || document.activeElement === e) return; e.dataset.sig = sig; e.replaceChildren(new Option(first, ''), ...rows.map(r => new Option(r[1], r[0]))); e.value = rows.some(r => r[0] === old) ? old : ''; };
  const sent = allFiles(), ids = new Set(sent.map(x => x.m.id)), sites = new Set(vaultSites().map(x => x.id)), all = [...sent.map(x => ({ ...x, id: x.m.id, at: x.m.at, w: x.m.worker, name: board.find(x.m.worker).name, post: x.r?.post ?? postName(board.find(x.m.worker).post), clip: isClip(x.m) })), ...reels.filter(r => !ids.has(r.id) && sites.has(r.site)).map(r => ({ r, id: r.id, site: r.site, at: r.at, w: r.w, name: r.name, post: r.post, clip: true }))].sort((a, b) => b.at - a.at);
  for (const x of all) x.box = boxOf(x.site, x.at); const talks = fileKind === '대화' ? talkDays() : [], boxes = new Map([...vaultSites().map(x => boxOf(x.id, Date.now())), ...all.map(x => x.box), ...talks.map(x => x.box)].map(b => [b.key, b])); const order = [...boxes.values()].sort((a, b) => (b.live ? 9e15 : b.to) - (a.live ? 9e15 : a.to)); fill('fSite', '모든 행사', order.map(b => [b.key, b.title])); const near = all.filter(x => !$('fSite').value || x.box.key === $('fSite').value); fill('fWho', '모든 근무자', [...new Map(near.map(x => [x.w, x.name]))]); fill('fDay', '모든 날짜', [...new Set(near.map(x => dayOf(x.at)))].map(d => [d, d]));
  for (const b of document.querySelectorAll('[data-kindof]')) b.setAttribute('aria-pressed', b.dataset.kindof === fileKind); $('partFiles').setAttribute('aria-pressed', fileKind !== '대화'); $('fileKinds').hidden = fileKind === '대화'; $('reelOn').checked = reelOn(); drawKeep(); for (const id of ['fWho', 'fDay']) $(id).parentElement.hidden = fileKind === '대화'; if (fileKind === '대화') return drawTalks(talks.filter(x => !$('fSite').value || x.box.key === $('fSite').value), order);
  const list = near.filter(x => (!fileKind || (fileKind === '영상') === x.clip) && (!$('fWho').value || x.w === $('fWho').value) && (!$('fDay').value || dayOf(x.at) === $('fDay').value)), shown = list.slice(0, fileMax), row = x => {
    const { m, r } = x; if (m && live && !m.media.url) live.pic(x.site, m.id);
    const pic = m?.media.url ? thumb(m, () => r ? openReel(r, m) : openMedia(m.id)) : r ? h('button', { type: 'button', className: 'shot video', textContent: r.kind === '실시간' ? '실시간' : '영상', onclick: () => openReel(r) }) : h('span', { className: 'shot', textContent: '불러오는 중' }); if (r && m) pic.classList.add('video');
    const what = r ? `${r.kind === '실시간' ? '실시간 영상' : '영상'}` : x.clip ? live ? '영상의 한 장면' : '영상' : '사진';
    return h('div', { className: `file${m && !viewed(m) ? ' new' : ''}` }, pic, h('div', {}, h('b', { textContent: `${x.post}에서 ${sayTime(x.at)}에 올라온 ${what}입니다` }), h('span', { textContent: `${dayOf(x.at)} · ${x.name}${r ? ` · 길이 ${lengthText(r.ms)}` : ''}` }), m?.text ? h('span', { textContent: m.text }) : '', m ? h('small', { textContent: viewed(m) ? '확인함' : '아직 확인 안 함' }) : '', r || m?.media.url ? h('div', { className: 'acts' }, h('button', { type: 'button', textContent: '내려받기', onclick: () => takeFile(x) }), navigator.canShare ? h('button', { type: 'button', textContent: '보내기', onclick: () => takeFile(x, true) }) : '', r ? h('button', { type: 'button', textContent: dropping === r.id ? '한 번 더 누르면 지워요' : '지우기', onclick: () => { if (dropping !== r.id) { dropping = r.id; return drawFiles(); } dropping = null; dropReels(q => q.id === r.id); if (m) dropRecords(x.site, y => y.id === m.id); } }) : m ? h('button', { type: 'button', textContent: dropping === m.id ? '한 번 더 누르면 지워요' : '지우기', onclick: () => { if (dropping !== m.id) { dropping = m.id; return drawFiles(); } dropping = null; dropRecords(x.site, y => y.id === m.id); } }) : '') : ''));
  };
  setKids($('fileList'), shown.length ? [...order.filter(b => shown.some(y => y.box.key === b.key)).flatMap(b => [boxHead(b, `${list.filter(y => y.box.key === b.key).length}개`), ...shown.filter(y => y.box.key === b.key).map(row)]), ...(list.length > fileMax ? [h('button', { className: 'viewFold', textContent: `더 보기 (${list.length - fileMax}개 남음)`, onclick: () => { fileMax += 30; drawFiles(); } })] : [])] : [h('p', { className: 'empty', textContent: '아직 받은 사진이나 영상이 없어요. 근무자가 보내면 행사별로 여기에 모여요.' })]);
}
for (const id of ['fSite', 'fWho', 'fDay']) $(id).onchange = e => { e.target.blur(); fileMax = 30; drawFiles(); }; for (const b of document.querySelectorAll('[data-kindof]')) b.onclick = () => { fileKind = b.dataset.kindof; fileMax = 30; drawFiles(); };
$('partFiles').onclick = () => { fileKind = ''; fileMax = 30; drawFiles(); }; const openVault = (kind = '') => { fileKind = kind; dropping = null; $('vaultMsg').textContent = ''; drawFiles(); if (!$('vault').open) $('vault').showModal(); loadReels(); }; $('vaultTop').onclick = () => openVault(); $('vaultShut').onclick = () => $('vault').close(); $('reelOn').onchange = e => { pref('reel', e.target.checked ? 'on' : 'off'); if (!e.target.checked) for (const w of tiles.values()) endReel(w); };
// ---- 행사별 보관함과 보관 기간 ----
const mdText = t => { const d = new Date(t); return `${d.getFullYear() === new Date().getFullYear() ? '' : `${d.getFullYear()}년 `}${d.getMonth() + 1}월 ${d.getDate()}일`; };
/** 그때의 행사 보관함 */
function boxOf(id, t) { const x = siteOf(id), e = eventAt(x, t); return { key: `${id}|${e.id}`, site: id, id: e.id, live: e.live, from: e.from, to: e.to, name: e.name, title: e.live ? `${e.name} (지금 행사)` : `${e.name} (${mdText(e.to)} 끝남)` }; }
const boxHead = (b, more) => h('div', { className: 'boxHead' }, h('h3', { textContent: `${b.name} ${more}` }), h('small', { textContent: b.live ? `지금 하는 행사 · ${keepText(siteOf(b.site))} 보관` : `${b.from ? `${mdText(b.from)} ~ ` : ''}${mdText(b.to)} 끝난 행사 · ${mdText(b.to + daysOf(siteOf(b.site)) * DAY)}에 지워져요` }));
const fileName = parts => parts.join('_').replace(/[\\/:*?"<>|\s]+/g, '-'), saveText = (name, text) => { const u = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/plain;charset=utf-8' })); h('a', { href: u, download: name }).click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); };
/** 대화가 남아 있는 날을 행사마다 */
function talkDays() { const out = []; for (const x of vaultSites()) { const days = new Set(); for (const m of S.log) if ((m.site ?? board.find(m.worker)?.site) === x.id) days.add(workDay(m.at)); for (const n of S.notices) if (n.site === x.id) days.add(workDay(n.at)); for (const j of S.journals) if (j.site === x.id && j.talk) days.add(j.date); for (const d of days) out.push({ site: x.id, day: d, box: boxOf(x.id, new Date(`${d}T12:00`).getTime()) }); } return out.sort((a, b) => b.day.localeCompare(a.day)); }
const talkOf = (id, d) => { const now = build(board, id, d).talk, old = board.journalOf(id, d)?.talk ?? ''; return old.split('\n').length > now.split('\n').length ? old : now; };
let talkOpen = null; function drawTalks(list, order) {
  const row = x => { const k = `${x.site}/${x.day}`, text = talkOf(x.site, x.day), n = text ? text.split('\n').length : 0, name = fileName([x.box.name, '오간말', x.day]) + '.txt', full = `${x.box.name} · 오간 말 (${longDay(x.day)})\n\n${text}`; return h('div', { className: 'talkDay' }, h('b', { textContent: `${longDay(x.day)} · ${n}마디` }), h('div', { className: 'acts' }, h('button', { type: 'button', textContent: talkOpen === k ? '접기' : '보기', onclick: () => { talkOpen = talkOpen === k ? null : k; drawFiles(); } }), h('button', { type: 'button', textContent: '내려받기', onclick: () => { saveText(name, full); $('vaultMsg').textContent = '내려받았어요. 휴대폰의 [내 파일] → [다운로드]에 있어요.'; } }), h('button', { type: 'button', textContent: dropping === k ? '한 번 더 누르면 지워요' : '지우기', onclick: () => { if (dropping !== k) { dropping = k; return drawFiles(); } dropping = null; dropRecords(x.site, m => !m.media && workDay(m.at) === x.day); const j = board.journalOf(x.site, x.day); if (j) board.saveJournal({ ...j, talk: '' }); } })), talkOpen === k ? h('pre', { textContent: text }) : ''); };
  setKids($('fileList'), list.length ? order.filter(b => list.some(x => x.box.key === b.key)).flatMap(b => [boxHead(b, `${list.filter(x => x.box.key === b.key).length}일`), ...list.filter(x => x.box.key === b.key).map(row)]) : [h('p', { className: 'empty', textContent: '아직 오간 말이 없어요.' })]);
}
/** 고른 기록을 저장소에서도 지운다. 저장한 일지에 든 것은 남는다 */
async function dropRecords(id, test) { const gone = board.dropLogs(id, test); try { await live?.dropRecords(id, gone); $('vaultMsg').textContent = '지웠어요.'; } catch (e) { console.warn(e?.code ?? e); $('vaultMsg').textContent = '지우지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'; } drawFiles(); render(); }
let endSure = null; function drawKeep() {
  const x = S.sites.find(y => y.id === $('fSite').value.split('|')[0]) ?? site, box = $('keepBox'), day = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }; if (box.contains(document.activeElement)) return;
  const keep = h('select', { onchange: e => { x.keep = Number(e.target.value); S.rev++; e.target.blur(); loadReels(); drawFiles(); render(); } }, ...KEEPS.map(([d, t]) => new Option(t, d))); if (!KEEPS.some(k => k[0] === daysOf(x))) keep.add(new Option(`${daysOf(x)}일`, daysOf(x))); keep.value = daysOf(x);
  const until = h('input', { type: 'date', value: x.until ? day(x.until) : '', onchange: e => { x.until = e.target.value ? new Date(`${e.target.value}T23:59:59`).getTime() : null; S.rev++; e.target.blur(); render(); } });
  setKids(box, [h('b', { textContent: x.name }), h('label', { className: 'timeRow' }, h('span', { textContent: '보관 기간' }), keep), h('label', { className: 'timeRow' }, h('span', { textContent: '행사 끝나는 날' }), until), h('button', { type: 'button', textContent: endSure === x.id ? '한 번 더 누르면 이 행사가 끝나요' : '행사 끝내고 보관함으로 옮기기', onclick: () => { if (endSure !== x.id) { endSure = x.id; setTimeout(() => { if (endSure === x.id) { endSure = null; if ($('vault').open) drawFiles(); } }, 7000); return drawKeep(); } endSure = null; if (endEvent(x, Date.now())) { S.rev++; $('vaultMsg').textContent = `“${x.name}” 행사를 끝냈어요. 지금까지 모인 것은 끝난 행사 보관함에 있어요.`; } drawFiles(); render(); } }), h('p', { className: 'hint', textContent: '행사 중에 온 것은 행사가 끝난 뒤부터 날짜를 세요. 끝나는 날을 넣으면 저절로 끝나요. 기간을 줄이면 지난 것은 앱을 다시 열 때 지워져요. 오래 둘수록 무료 저장 공간을 더 써요.' })]);
}
let reelUrl = null; async function openReel(r, m = null) {
  const b = await reelBox.blob(r.id).catch(() => null); if (!b) { duoDone('이 영상을 열 수 없어요.'); return loadReels(); } const [head, body] = $('media').children; URL.revokeObjectURL(reelUrl); reelUrl = URL.createObjectURL(b); head.children[0].textContent = `${r.siteName} · ${r.post} · ${dayOf(r.at)} ${clock(r.at)} · ${r.name}`;
  const v = h('video', { controls: true, playsInline: true }); v.onloadedmetadata = () => { if (v.duration === Infinity) { v.ontimeupdate = () => { v.ontimeupdate = null; v.currentTime = 0; v.play().catch(() => {}); }; v.currentTime = 1e7; } else v.play().catch(() => {}); }; v.src = reelUrl; body.replaceChildren(v); $('media').showModal(); if (m && board.check(m.id, Date.now())) render(); // 이어 담은 영상은 길이가 안 적혀 있어 끝까지 한 번 짚어야 앞뒤로 넘길 수 있다
}
const sayTime = t => { const d = new Date(t), m = d.getMinutes(); return `${d.getHours() < 12 ? '오전' : '오후'} ${d.getHours() % 12 || 12}시${m ? ` ${m}분` : ''}`; };
/** 사진이나 영상을 휴대폰에 내려받거나(파일 이름에 근무지·포지션·시각이 들어간다) 카톡·드라이브 등으로 보낸다 */
async function takeFile(x, send = false) {
  const b = x.r ? await reelBox.blob(x.r.id).catch(() => null) : await fetch(x.m.media.url).then(r => r.blob()).catch(() => null); if (!b) return void ($('vaultMsg').textContent = '이 파일을 열 수 없어요.');
  const d = new Date(x.at), two = n => String(n).padStart(2, '0'), name = `${siteOf(x.site).name}_${x.post}_${two(d.getMonth() + 1)}월${two(d.getDate())}일_${two(d.getHours())}시${two(d.getMinutes())}분_${x.clip && (x.r || x.m.media.type === 'video') ? '영상' : '사진'}.${/mp4/.test(b.type) ? 'mp4' : /webm/.test(b.type) ? 'webm' : /png/.test(b.type) ? 'png' : 'jpg'}`.replace(/[\\/:*?"<>|\s]+/g, '-');
  if (send) { const f = new File([b], name, { type: b.type }); try { if (navigator.canShare({ files: [f] })) return await navigator.share({ files: [f], title: name }); } catch (e) { if (e.name === 'AbortError') return; } $('vaultMsg').textContent = '이 휴대폰에서는 바로 보낼 수 없어서 내려받았어요. 내 파일에서 보내 주세요.'; } else $('vaultMsg').textContent = '내려받았어요. 휴대폰의 [내 파일] → [다운로드]에 있어요.';
  const u = URL.createObjectURL(b); h('a', { href: u, download: name }).click(); setTimeout(() => URL.revokeObjectURL(u), 6e4);
}
// ---- 근무자 한 사람과 오간 말 ----
let diaryId = null, diaryDay = null; const diaryCrew = () => S.workers.filter(w => inScope(w.site) && !['waiting', 'refused'].includes(w.status));
function drawDiary() {
  const w = diaryId && board.find(diaryId), q = $('diaryFind').value.replace(/\s/g, ''), hits = diaryCrew().filter(x => q ? x.name.replace(/\s/g, '').includes(q) || postName(x.post).replace(/\s/g, '').includes(q) : !w).slice(0, 30); $('diary').querySelector('h2').textContent = w ? `${w.name}님과 오간 말` : '오간 말';
  setKids($('diaryWho'), q || !w ? hits.length ? hits.map(x => h('button', { type: 'button', textContent: `${x.name} · ${x.status === 'left' ? '지금은 없는 사람' : postName(x.post)}`, onclick: () => { diaryId = x.id; diaryDay = null; $('diaryFind').value = ''; drawDiary(); } })) : [h('p', { className: 'empty', textContent: '그런 이름의 근무자가 없어요.' })] : []);
  const days = w ? diaryDays(board, w.id) : []; if (!days.includes(diaryDay)) diaryDay = days[0] ?? null; const sel = $('diaryDay'), sig = days.join(); if (sel.dataset.sig !== sig) { sel.dataset.sig = sig; sel.replaceChildren(...days.map(d => new Option(longDay(d), d))); } sel.value = diaryDay ?? ''; sel.hidden = !days.length || !!q;
  const list = w && diaryDay && !q ? diaryOf(board, w.id, diaryDay) : []; setKids($('diaryList'), !w || q ? [] : list.length ? list.map(x => h('div', { className: `dia${x.mine ? ' mine' : ''}` }, h('small', { textContent: `${x.hm} · ${x.who}` }), h('p', { textContent: x.text }))) : [h('p', { className: 'empty', textContent: '아직 오간 말이 없어요.' })]); $('diarySave').parentElement.hidden = !list.length; $('diaryWipe').hidden = !w || !!q; if (diarySure !== w?.id) $('diaryWipe').textContent = '이 사람의 기록 모두 지우기'; return { w, list };
}
function openDiary(id = null, day = null) { diaryId = id; diaryDay = day; $('diaryFind').value = ''; $('diaryMsg').textContent = ''; drawDiary(); if (!$('diary').open) $('diary').showModal(); }
let diarySure = null; $('diaryWipe').onclick = () => { const w = board.find(diaryId); if (!w) return; if (diarySure !== w.id) { diarySure = w.id; $('diaryWipe').textContent = '한 번 더 누르면 말·사진·영상·이름이 모두 지워져요'; return setTimeout(() => { diarySure = null; if ($('diary').open) drawDiary(); }, 7000); } diarySure = null; wipeWorker(w); }; $('diaryShut').onclick = () => $('diary').close(); $('diaryFind').oninput = drawDiary; $('diaryDay').onchange = e => { diaryDay = e.target.value; e.target.blur(); drawDiary(); };
const diaryOut = () => { const { w, list } = drawDiary(); return w && list.length ? { text: diaryText(w.name, siteOf(w.site).name, longDay(diaryDay), list), name: `${siteOf(w.site).name}_${w.name}_오간말_${diaryDay}.txt`.replace(/[\\/:*?"<>|\s]+/g, '-') } : null; };
$('diarySave').onclick = () => { const o = diaryOut(); if (!o) return; const u = URL.createObjectURL(new Blob(['\ufeff', o.text], { type: 'text/plain;charset=utf-8' })); h('a', { href: u, download: o.name }).click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); $('diaryMsg').textContent = '내려받았어요. 휴대폰의 [내 파일] → [다운로드]에 있어요.'; };
$('diarySend').onclick = async () => { const o = diaryOut(); if (!o) return; try { if (navigator.share) return await navigator.share({ text: o.text }); await navigator.clipboard.writeText(o.text); $('diaryMsg').textContent = '글을 복사했어요. 보낼 곳에 붙여넣으세요.'; } catch { /* 보내기를 그만둔 것 */ } };
/** 말풍선과 메시지에 붙는 작은 그림 */
function thumb(m, onclick = null) { const v = m.media.type === 'video', b = h('button', { className: `shot${v ? ' video' : ''}`, onclick }, v ? h('video', { src: `${m.media.url}#t=0.1`, muted: true, playsInline: true, preload: 'metadata' }) : h('img', { src: m.media.url, alt: '' })); b.dataset.id = m.id; b.setAttribute('aria-label', `${board.find(m.worker).name}님이 보낸 ${v ? '영상' : '사진'} 크게 보기`); return b; }
function openMedia(id, asWorker = false) {
  const m = board.message(id), w = board.find(m.worker); if (asWorker && !board.canOpen(me.id, id)) return; const [head, body] = $('media').children;
  head.children[0].textContent = `${dayOf(m.at)} ${clock(m.at)} · ${w.name} · ${postName(w.post)}`; body.replaceChildren(m.media.type === 'video' ? h('video', { src: m.media.url, controls: true, autoplay: true, playsInline: true }) : h('img', { src: m.media.url, alt: m.text })); $('media').showModal();
  if (!asWorker && role !== 'worker' && board.check(id, Date.now())) render(); // 상황실이 확인하면 근무자 위의 말풍선이 사라진다
}
$('media').children[0].children[1].onclick = () => $('media').close(); $('media').onclose = () => $('media').children[1].replaceChildren();
/** 일지에 넣을 한 장면. 영상은 앞부분을 캡처한다 */
async function still(url, video) {
  try {
    const e = h(video ? 'video' : 'img', video ? { muted: true, playsInline: true, preload: 'auto' } : {}), wait = (ok) => new Promise((f, no) => { e.addEventListener(ok, f, { once: true }); e.addEventListener('error', no, { once: true }); setTimeout(no, 6000); });
    const first = wait(video ? 'loadeddata' : 'load'); e.src = url; await first; if (video) { const s = wait('seeked'); e.currentTime = Math.min(1, (Number.isFinite(e.duration) ? e.duration : 1) / 2); await s; }
    const W = e.videoWidth || e.naturalWidth, H = e.videoHeight || e.naturalHeight, k = Math.min(1, 1000 / Math.max(W, H)), c = h('canvas', { width: Math.round(W * k), height: Math.round(H * k) }); c.getContext('2d').drawImage(e, 0, 0, c.width, c.height);
    return { still: c.toDataURL('image/jpeg', .8), w: c.width, h: c.height };
  } catch { return { still: null }; }
}
/** 저장소에 넣을 만큼 작게(약 280KB 아래로) 줄인다 */
async function slim(m) { const i = new Image(); i.src = m.still; await i.decode(); let { w, h: hh } = m, url = m.still; for (let q = .7; url.length > 380000 && q > .25; q -= .15) { const k = Math.min(1, 900 / Math.max(m.w, m.h)); w = Math.round(m.w * k); hh = Math.round(m.h * k); const c = h('canvas', { width: w, height: hh }); c.getContext('2d').drawImage(i, 0, 0, w, hh); url = c.toDataURL('image/jpeg', q); } return { still: url, w, h: hh }; }
$('shoot').onclick = () => { const on = $('shotMenu').hidden; openMore(false); $('shotMenu').hidden = !on; };
for (const b of $('shotMenu').children) b.onclick = () => { $('shotMenu').hidden = true; if ('cast' in b.dataset) return cast ? stopCast() : startCast(); $(b.dataset.pick).click(); };
// ---- 실시간 영상: 근무자만 켤 수 있고, 상황실은 보기만 한다 ----
let cast = null; const tiles = new Map(), skipped = new Set(); const working = () => !!me.consent && ['placed', 'moving'].includes(me.status), told = t => { $('heard').textContent = t; };
const openCamera = facing => navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 20, max: 24 } }, audio: { echoCancellation: true, noiseSuppression: true } });
async function startCast() {
  if (cast || !working()) return; if (rec) rec.abort(); if (!navigator.mediaDevices?.getUserMedia) return told('이 휴대폰에서는 실시간 영상을 쓸 수 없어요. 크롬으로 열어 주세요.');
  const c = cast = { who: me.id, site: me.site, at: Date.now(), facing: 'environment', stream: null, peers: new Map() }; told('카메라를 켜고 있어요');
  try { c.stream = await openCamera(c.facing); } catch (e) { if (cast === c) cast = null; return told(e.name === 'NotAllowedError' ? '카메라와 마이크를 허용해 주세요. 주소창의 자물쇠에서 바꿀 수 있어요.' : '카메라를 켤 수 없어요. 다른 앱이 쓰고 있는지 확인해 주세요.'); }
  if (cast !== c || !working()) { c.stream.getTracks().forEach(t => t.stop()); if (cast === c) cast = null; return; }
  if (live) try { await live.castOn(asks => { for (const [rid, sdp] of Object.entries(asks)) if (!c.peers.has(rid) && c.peers.size < 4) answerCast(c, rid, sdp); for (const [rid, p] of c.peers) if (!(rid in asks)) { p?.close?.(); c.peers.delete(rid); } drawCast(); }); } catch (e) { console.warn(e?.code ?? e); stopCast(); return told('실시간 영상을 아직 쓸 수 없어요. 관리자가 자물쇠 규칙을 새로 넣어야 해요.'); }
  if (cast !== c) return; $('castBar').querySelector('video').srcObject = c.stream; for (const t of c.stream.getTracks()) t.onended = () => { if (cast === c && !c.turning) stopCast('카메라가 꺼져서 실시간 영상을 끝냈어요'); };
  board.say(me.id, '실시간 영상을 켰어요', Date.now()); fade(me); told('실시간 영상을 켰어요. 상황실이 보면 알려 드릴게요'); drawCast(); render();
}
async function answerCast(c, rid, sdp) { if (sdp === RELAY) { c.peers.set(rid, relaySender($('castBar').querySelector('video'), c.stream, (x, v) => live.castAnswer(rid + x, v))); return drawCast(); } c.peers.set(rid, null); try { let p = null, on = false; p = await sender(c.stream, sdp, st => { on = st === 'connected'; if (!p) return; p.on = on; if (['failed', 'closed'].includes(st) && c.peers.get(rid) === p) { p.close(); c.peers.set(rid, { dead: true }); } drawCast(); }); p.on = on; if (cast !== c || !c.peers.has(rid)) return p.close(); c.peers.set(rid, p); await live.castAnswer(rid, p.sdp); } catch (e) { console.warn(e?.code ?? e); c.peers.set(rid, { dead: true }); } }
function stopCast(why = '실시간 영상을 껐어요') { const c = cast; if (!c) return; cast = null; for (const p of c.peers.values()) p?.close?.(); c.stream?.getTracks().forEach(t => t.stop()); $('castBar').querySelector('video').srcObject = null; if (live) live.castOff(); told(why); drawCast(); render(); }
$('castEnd').onclick = () => stopCast();
$('castFlip').onclick = async () => {
  const c = cast; if (!c?.stream || c.turning) return; c.turning = true; const next = c.facing === 'environment' ? 'user' : 'environment', old = c.stream; old.getVideoTracks().forEach(t => t.stop()); // 휴대폰은 카메라를 한 번에 하나만 켠다
  const get = f => navigator.mediaDevices.getUserMedia({ video: { facingMode: f, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 20, max: 24 } } });
  try { let got; try { got = await get(next); c.facing = next; } catch { got = await get(c.facing); } const v = got.getVideoTracks()[0]; if (cast !== c) return v.stop(); c.stream = new MediaStream([v, ...old.getAudioTracks()]); v.onended = () => { if (cast === c && !c.turning) stopCast('카메라가 꺼져서 실시간 영상을 끝냈어요'); }; for (const p of c.peers.values()) p?.swap?.(v); $('castBar').querySelector('video').srcObject = c.stream; } catch { stopCast('카메라를 바꿀 수 없어서 실시간 영상을 끝냈어요'); } finally { c.turning = false; }
};
for (const [t, e] of [[window, 'pagehide'], [document, 'visibilitychange']]) t.addEventListener(e, () => { if (cast?.stream && (e === 'pagehide' || document.visibilityState === 'hidden')) stopCast('화면이 꺼져서 실시간 영상을 끝냈어요. 다시 켜려면 [사진]을 누르세요'); });
const casts = () => live ? role === 'owner' ? live.casts().filter(c => board.find(c.id)) : [] : cast?.stream ? [{ site: cast.site, id: cast.who, at: cast.at, ans: {} }] : [], lasts = at => { const s = Math.max(0, Math.round((Date.now() - at) / 1000)); return `${Math.floor(s / 60)}분 ${s % 60}초`; };
/** 근무자의 "보내는 중" 칸과 상황실의 "보기" 칸 */
function drawCast() {
  if (cast && (cast.who !== me.id || cast.stream && !working())) return stopCast(); const on = !!cast?.stream; $('castBar').hidden = !on; $('shotMenu').querySelector('[data-cast]').textContent = cast ? '영상 끝내기' : '실시간 영상';
  if (on) { const seen = [...cast.peers.values()].some(p => p?.on); $('castText').textContent = `${seen ? '상황실이 보고 있어요' : '보내는 중 · 아직 보는 사람 없음'} · ${lasts(cast.at)}`; }
  if (role === 'worker') return; const list = casts().filter(c => inScope(board.find(c.id)?.site)), key = c => `${c.id}/${c.at}`;
  // CCTV처럼: 근무자가 켜면 바로 화면에 뜬다. 한 번에 네 개까지, 닫은 것은 다시 누를 때까지 뜨지 않는다
  if (document.visibilityState === 'visible') for (const c of list) if (!tiles.has(key(c)) && !skipped.has(key(c)) && tiles.size < 4) openTile(c, key(c));
  for (const [k, w] of tiles) { const c = list.find(x => key(x) === k); if (!c) { if (!w.over) { w.over = true; endReel(w); w.pc?.close(); w.relay?.close(); w.note.textContent = '근무자가 영상을 껐어요'; setTimeout(() => shutTile(k), 3000); } } else { const ans = live && c.ans[w.rid]; if (w.relay) w.relay.take(ans, c.ans[`${w.rid}a`]); else if (ans && !w.answered) { w.answered = true; Promise.resolve(w.pc.accept(ans)).catch(e => { console.warn(e); lostTile(w); }); } } }
  const rest = list.filter(c => !tiles.has(key(c))); $('castCard').hidden = !rest.length; setKids($('castCard'), rest.map(c => h('div', {}, h('b', { textContent: `${board.find(c.id).name}님 실시간 영상` }), h('button', { type: 'button', textContent: '보기', onclick: () => { skipped.delete(key(c)); if (tiles.size >= 4) shutTile([...tiles.keys()][0]); pressing = false; drawCast(); } }))));
  $('castView').hidden = !tiles.size; $('castView').dataset.n = tiles.size;
}
const lostTile = (w, text = '영상을 받지 못했어요. 인터넷을 확인하고 [다시 연결]을 눌러 주세요.') => { if (!w.over) { w.note.textContent = text; w.el.classList.add('lost'); } };
/** 직접 잇지 못하거나 이어졌는데 그림이 안 오면, 저장소를 거쳐 받는다 */
const detour = new Set(); // 직접 안 이어진 근무자는 다음부터 바로 다른 길로
async function relayTile(w, k) {
  const gone = () => tiles.get(k) !== w || w.over; if (gone() || w.relay) return; endReel(w); w.pc?.close(); if (w.rid) live.leaveCast(w.c, w.rid); w.rid = null; w.v.srcObject = null;
  const img = h('img', { alt: '실시간 화면' }), r = w.relay = relayViewer(img, () => w.v.muted, () => w.quiet(true)), from = Date.now(); w.v.hidden = true; w.v.after(img); w.note.textContent = '바로 잇지 못해서 다른 길로 받고 있어요';
  try { const rid = await live.askCast(w.c, RELAY); if (gone()) return live.leaveCast(w.c, rid); w.rid = rid; } catch (e) { console.warn(e?.code ?? e); return lostTile(w); }
  const watch = setInterval(() => {
    if (gone()) return clearInterval(watch); const t = Date.now(), quiet = t - (r.at || from);
    if (t - from > RELAY_MAX) { clearInterval(watch); live.leaveCast(w.c, w.rid); w.rid = null; r.close(); return lostTile(w, '무료 용량을 아끼려고 10분마다 멈춰요. 더 보려면 [다시 연결]을 누르세요.'); }
    if (document.visibilityState === 'visible' && quiet > 12000) lostTile(w); else if (r.at) { detour.add(w.id); w.el.classList.remove('lost'); w.note.textContent = quiet > 4000 ? '연결이 약해요. 잠시 기다려 주세요' : `실시간 · 천천히 보내는 중${w.reel?.on ? ' · 저장 중' : ''}`; if (!w.reel && reelOn() && img.naturalWidth) { const c = h('canvas', { width: img.naturalWidth, height: img.naturalHeight }), g = c.getContext('2d'), paint = () => { try { g.drawImage(img, 0, 0, c.width, c.height); } catch { /* 다음 장을 기다린다 */ } }; paint(); w.tap = setInterval(paint, 300); keepTile(w, c.captureStream(5)); } }
  }, 1000);
}
/** 화면 하나: 이름, 영상, 소리·크게·닫기 */
function openTile(c, k) {
  const p = board.find(c.id), v = h('video', { playsInline: true, autoplay: true }), note = h('p', { className: 'note', textContent: '연결하고 있어요' }), mute = h('button', { type: 'button' }), el = h('div', { className: 'tile' }, h('b', { textContent: `${p.name} · ${postName(p.post)}` }), v, note), w = { id: c.id, c, el, note, v }; note.setAttribute('role', 'status');
  const quiet = on => { v.muted = on; w.relay?.mute(on); mute.textContent = on ? '소리 켜기' : '소리 끄기'; }; quiet(!live || [...tiles.values()].some(x => !x.v.muted)); // 여럿이면 처음 것만 소리가 난다
  mute.onclick = () => { if (v.muted) for (const x of tiles.values()) if (x !== w) x.quiet(true); quiet(!v.muted); v.play().catch(() => {}); }; w.quiet = quiet;
  el.append(h('div', { className: 'acts' }, mute, h('button', { type: 'button', textContent: '지도에서 보기', onclick: () => { if (whole || p.site !== site.id) setSite(siteOf(p.site), many.size > 0); if (p.pos && site.kind !== 'indoor') T.map.easeTo({ center: ll(p.pos), zoom: Math.max(T.map.getZoom(), 17) }); } }), h('button', { type: 'button', className: 'again', textContent: '다시 연결', onclick: () => { shutTile(k); drawCast(); } }), h('button', { type: 'button', className: 'shut', textContent: '닫기', onclick: () => { skipped.add(k); shutTile(k); drawCast(); } })));
  tiles.set(k, w); $('castView').append(el);
  const show = s => { if (v.srcObject !== s) v.srcObject = s; v.play().catch(e => { if (e.name !== 'NotAllowedError') return; quiet(true); v.play().catch(() => {}); }); } /* 소리는 휴대폰이 막을 때만 끈 채로 시작한다 */, gone = () => tiles.get(k) !== w;
  if (!live) { show(cast.stream); keepTile(w, cast.stream); note.textContent = '연습 화면이라 이 휴대폰의 카메라가 그대로 보여요'; return; }
  if (detour.has(c.id)) return void relayTile(w, k);
  (async () => { try { const pc = await viewer(s => gone() || show(s), st => { if (gone() || w.over) return; if (st === 'connected') { w.ok = true; if (!w.last) note.textContent = '이어졌어요. 화면을 기다리고 있어요'; el.classList.remove('lost'); } else if (st === 'failed') relayTile(w, k); else if (st === 'disconnected') note.textContent = '연결이 약해요. 잠시 기다려 주세요'; }); if (gone()) return pc.close(); w.pc = pc; w.rid = await live.askCast(c, pc.sdp); if (gone()) return live.leaveCast(c, w.rid); drawCast();
    // 이어졌다는 신호만 믿지 않고, 그림이 정말 오는지 1초마다 센다
    let from = Date.now(), count = 0; const watch = setInterval(() => {
      if (gone() || w.over || w.relay) return clearInterval(watch); const t = Date.now(); if (document.visibilityState !== 'visible') { from = w.last = t; return; }
      const q = v.getVideoPlaybackQuality?.().totalVideoFrames ?? v.webkitDecodedFrameCount ?? Math.round(v.currentTime * 10); if (v.videoWidth && q > count) { count = q; w.last = t; if (w.ok) { keepTile(w, v.srcObject); note.textContent = `실시간${w.reel?.on ? ' · 저장 중' : ''}`; } return; }
      if (v.paused && v.srcObject) show(v.srcObject); if (t - (w.last || from) > 8000) { clearInterval(watch); relayTile(w, k); }
    }, 1000);
  } catch (e) { console.warn(e?.code ?? e); lostTile(w); } })();
}
function shutTile(k) { const w = tiles.get(k); if (!w) return; tiles.delete(k); endReel(w); w.pc?.close(); w.relay?.close(); if (w.rid) live.leaveCast(w.c, w.rid); w.v.srcObject = null; w.el.remove(); $('castView').hidden = !tiles.size; $('castView').dataset.n = tiles.size; }
for (const src of ['shot', 'camPhoto', 'camVideo'].map($)) src.onchange = async () => {
  const f = src.files[0], who = me; src.value = ''; if (!f) return; let media, moving = null;
  if (f.type.startsWith('video/')) { if (f.size > 60e6) return void ($('heard').textContent = '영상이 너무 커요. 30초 안쪽으로 짧게 찍어 주세요.'); media = { type: 'video', url: URL.createObjectURL(f) }; }
  else { try { const i = await createImageBitmap(f), k = Math.min(1, 1280 / Math.max(i.width, i.height)), c = h('canvas', { width: Math.round(i.width * k), height: Math.round(i.height * k) }); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); media = { type: 'photo', url: c.toDataURL('image/jpeg', .8) }; } catch { return void ($('heard').textContent = '이 사진은 열 수 없어요. 다시 찍어 주세요.'); } } // 다시 그리면 사진 속 숨은 위치 정보도 빠진다
  Object.assign(media, await still(media.url, media.type === 'video'));
  if (live && media.type === 'video') moving = media.url; if (live) { if (!media.still) return void ($('heard').textContent = '이 파일은 보낼 수 없어요. 사진으로 찍어 보내 주세요.'); Object.assign(media, await slim(media), { type: 'photo', clip: media.type === 'video' }); media.url = media.still; }
  const m = board.share(who.id, media, $('typed').value, Date.now()); if (!m) return; $('typed').value = ''; $('heard').textContent = media.clip ? '상황실에 영상의 한 장면을 사진으로 보냈어요' : `상황실에 ${media.type === 'video' ? '영상' : '사진'}을 보냈어요`; if (!m.urgent) chime(); render(); if (moving) sendMoving(m.id, moving);
};
/** 찍은 영상을 작게 줄여 상황실로 보낸다. 줄이는 데 영상 길이만큼 걸린다 */
async function sendMoving(id, url) { told('영상을 줄여서 보내고 있어요. 앱을 켜 두세요'); try { const got = await shrink(url), b64 = got && (await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(got.blob); })).split(',')[1], q = b64 && cut(b64, got.blob.type, got.ms); if (!q) throw new Error('video'); await live.sendVideo(id, q); told('영상을 보냈어요'); } catch (e) { console.warn('clip', e?.code ?? e?.message ?? e); told('움직이는 영상은 못 보냈고, 한 장면은 사진으로 갔어요'); } finally { URL.revokeObjectURL(url); } }
/** 긴급 해결: 출동한 순찰에게도 알리고 길 표시를 지운다 */
function solveOne(m) { const t = Date.now(); for (const w of board.recall(m.id, t)) { const q = rescue.get(w.id); if (!q) continue; if (live) { rescue.delete(w.id); continue; } if (w === me) stopGuide(); q.to = 'back'; const p = board.post(w.post) ?? w.pos; q.way = [...(q.line ?? []).slice().reverse().filter(x => distance(x, p) < distance(w.pos, p) + 5), { lat: p.lat, lng: p.lng }]; later(2000, () => { if (w.call?.over) { w.call.done = w.call.heard = true; board.say(w.id, '네, 자리로 돌아갑니다', Date.now()); fade(w); } }); } board.resolve(m.id, t); if (bossWay?.for === m.id) bossWay = null; render(); }
/** 같은 사람이 긴급을 여러 번 보냈어도 한 번에 모두 푼다. 가장 새 것이 마지막이어야 근무자 휴대폰에서도 다 풀린다 */
function solve(m) { pressing = false; const all = board.urgentsOf(m.worker); if (!all.length) return render(); for (const u of all) solveOne(u); }
/** “상황 해결했음” 하고 말했을 때. who를 주면 그 사람이 보낸 것이나 그 사람이 출동한 것만 */
function solveSaid(who = null) { const ids = new Set(S.log.filter(m => m.urgent && !m.resolved && (who ? m.worker === who.id || who.call?.for === m.id : inScope(board.find(m.worker)?.site))).map(m => m.worker)); for (const id of ids) solve(board.urgentsOf(id)[0]); return ids.size; }
/** 총괄이 있는 곳에서 그 근무자까지 빠른 길 */
let bossWay = null;
async function wayFromMe(w, m = null) {
  const g = bossWay = { for: m?.id ?? null, id: w.id, points: null, text: `${w.name}님에게 가는 길을 찾고 있어요` }; render(); const from = boss?.pos ?? (live ? null : at(-60, -200)), to = w.pos; if (!from || !to) { g.text = !to ? `${w.name}님의 위치를 아직 몰라요` : '내 위치를 아직 못 찾았어요. 위치 허용을 확인해 주세요'; return render(); }
  g.end = { ...to, name: `${w.name}님` }; const x = siteOf(w.site), d = distance(from, to); let way = null, straight = false;
  if (x.kind === 'indoor') { if (inPlan(x, from)) { const i = indoorWay(x, from, to); way = toRoute(i.line); straight = i.straight; } } else if (d < 2e4) { try { way = await footWay(from, to); } catch { /* 아래에서 거리만 알린다 */ } }
  if (bossWay !== g) return; if (!way) { g.text = `${w.name}님까지 곧은 거리로 ${distanceText(d)}예요. 네이버 지도로 길을 찾아 주세요`; return render(); }
  g.points = way.points; g.text = `${w.name}님까지 ${distanceText(way.total)} · ${walkText(way.total)}${straight ? ' (곧은 방향)' : ''}`; const b = new maplibregl.LngLatBounds(); g.points.forEach(p => b.extend(ll(p))); T.map.fitBounds(b, { padding: { top: 120, bottom: 40, left: 50, right: 50 }, maxZoom: 18, duration: 500 }); render();
}
function drawBossCard() { const g = bossWay; $('bossCard').hidden = !g; if (!g) return void delete $('bossCard').dataset.sig; const sig = `${g.text}${!!g.points}`; if ($('bossCard').dataset.sig === sig) return; $('bossCard').dataset.sig = sig; $('bossCard').replaceChildren(h('b', { textContent: g.text }), ...(g.end ? [h('a', { href: naverUrl(g.end, distance(boss?.pos ?? g.end, g.end) > 2000 ? 'drive' : 'walk', navigator.userAgent), target: '_blank', rel: 'noopener', textContent: '네이버' })] : []), h('button', { ariaLabel: '길 지우기', textContent: '✕', onclick: () => { bossWay = null; render(); } })); }
/** 위쪽 “근무자”: 앱이 켜진 사람은 파란색, 꺼진 사람은 회색 이름으로 보여 준다 */
let crewOpen = false, calling = null;
const awakeNow = w => ['placed', 'moving', 'rest'].includes(w.status) && (!live || Date.now() - (w.seen ?? 0) < 100000);
let leftNote = null, pickView = false;
function drawCrew() {
  $('crew').hidden = !crewOpen; if (role === 'owner') for (const b of document.querySelectorAll('[data-go=worker]')) b.setAttribute('aria-pressed', crewOpen); if (!crewOpen) { calling = null; return; }
  const hot = new Set(S.log.filter(m => m.urgent && !m.resolved).map(m => m.worker)), list = here().filter(w => !['waiting', 'refused', 'blocked', 'left'].includes(w.status)).sort((a, b) => hot.has(b.id) - hot.has(a.id) || awakeNow(b) - awakeNow(a) || a.name.localeCompare(b.name, 'ko')), on = list.filter(awakeNow).length, soon = S.roster.filter(e => e.site === site.id && !e.used);
  $('crewHead').textContent = list.length + soon.length ? `켜짐 ${on}명 · 꺼짐 ${list.length - on + soon.length}명` : '아직 들어온 근무자가 없어요';
  setKids($('crewList'), list.map(w => { const up = awakeNow(w), b = h('button', { className: hot.has(w.id) ? 'hot' : up ? 'up' : '', textContent: w.name, onclick: () => { if (awakeNow(w)) return openTalk(w); selected = w.id; calling = w.id; render(); } }); b.setAttribute('aria-label', `${w.name} ${up ? '켜짐' : '꺼짐'}`); return b; }).concat(soon.map(e => h('button', { textContent: e.name, ariaLabel: `${e.name} 아직 안 들어옴`, onclick: () => { calling = e.id; render(); } }))));
  const e = calling && S.roster.find(x => x.id === calling && !x.used), w = calling && !e && board.find(calling), p = e || w; $('crewCall').hidden = !p; if (!p) return;
  if (w && awakeNow(w)) { calling = null; $('crewCall').hidden = true; return; }
  const link = live ? live.link(siteOf(p.site), e || undefined) : location.href, note = leftNote?.id === p.id ? leftNote.text : '', text = `${p.name}님, ${note || '상황실에서 찾고 있어요.'}\n아래를 누르면 바로 지도가 열려요.\n${link}`;
  const state = e ? '아직 한 번도 들어오지 않았어요' : w.status === 'done' ? '나간 사람이에요' : w.seen > 1 ? `마지막 연결 ${agoText(w.seen, now)}` : STATUS[w.status];
  setKids($('crewCall'), [h('b', { textContent: `${p.name}님은 앱이 꺼져 있어요` }), h('small', { textContent: `${postName(p.post)} · ${state}${p.phone ? '' : ' · 전화번호가 없어요'}` }), speakBox('전할 말', t => { leftNote = { id: p.id, text: t }; if (w) board.leave(w.id, t, Date.now()); $('crewCall')._sig = ''; render(); }, 'memoBox'),
    ...(note ? [h('p', { className: 'sent', textContent: w ? `“${note}” 남겼어요. 앱을 열면 가장 먼저 보여요. 지금 보게 하려면 아래로 보내세요.` : `“${note}” 아래로 보내세요.` })] : []),
    h('div', { className: 'acts' }, ...(p.phone ? [h('a', { className: 'main', href: `sms:${p.phone}?body=${encodeURIComponent(text)}`, textContent: '문자로 지도 켜기' }), h('a', { href: `tel:${p.phone}`, textContent: '전화 걸기' })] : []), h('button', { textContent: '카톡 등으로', onclick: () => shareText(text) })), ...(w ? [outButton(w)] : [])]);
}
/** 전체 전달에 아직 답하지 않은 사람: 지도에서 이름이 깜빡이고, 아래에 이름이 남는다 */
let waitOff = null; const acks = new Map(), ackSeen = new Set();
function unanswered() { const n = S.notices.findLast(x => x.site === site.id && x.id[0] !== 'b' && x.to === 'all'); if (!n || Date.now() - n.at > 72e5) return { n: null, left: [] }; return { n, left: board.readers(n).left.filter(w => ['placed', 'moving'].includes(w.status) && w.call?.id === n.id) }; }
function drawWait() {
  const { n, left } = unanswered(), t = Date.now(); if (n) for (const w of here()) if (n.read[w.id] && !ackSeen.has(`${n.id}/${w.id}`)) { ackSeen.add(`${n.id}/${w.id}`); if (t - n.read[w.id] < 15000) acks.set(w.id, t + 6000); }
  const on = !!n && left.length > 0 && waitOff !== n.id; $('waitCard').hidden = !on; if (!on) return; const names = left.map(w => w.name);
  setKids($('waitCard'), [h('b', { textContent: `답 안 한 사람 ${left.length}명: ${names.slice(0, 6).join(', ')}${names.length > 6 ? ` 외 ${names.length - 6}명` : ''}` }), h('button', { textContent: '다시 부르기', onclick: () => { for (const w of unanswered().left) w.call = { ...w.call, at: Date.now() }; if (left.includes(me)) ring(); duoDone(`${left.length}명을 다시 불렀어요`); render(); } }), h('button', { ariaLabel: '숨기기', textContent: '✕', onclick: () => { waitOff = n.id; render(); } })]);
}
/** 순찰 자동 출동(총괄 화면에서 한 번만) */
const sentTeams = new Map(), rescue = new Map(); // rescue: 출동한 순찰 → 가는 길
function patrol() {
  const u = board.emergency(); if (!u || role === 'worker' || sentTeams.has(u.id) || Date.now() - u.at > 6e5) return; if (live) { const x = board.find(u.worker)?.site, turn = live.turn(x); if (turn && Date.now() - u.at < turn * 7000) return; } /* 총괄이 여럿이면 한 사람만 출동을 보낸다 */ const team = board.dispatch(u.id, Date.now()); sentTeams.set(u.id, team.map(x => `${x.w.name} ${distanceText(x.d)}`)); if (!team.length) return;
  $('urgent').dataset.sig = ''; duoDone(`가까운 순찰 ${team.length}명에게 가는 길을 보냈어요: ${team.map(x => x.w.name).join(', ')}`, 6000);
  for (const { w } of team) {
    const spot = w.call.spot, q = { id: w.id, to: 'go', at: w.call.at, spot, line: null, way: null }; rescue.set(w.id, q);
    // 저마다 자기 자리에서 가장 가까운 길
    (async () => { let pts = null; if (siteOf(w.site).kind === 'indoor') pts = indoorWay(siteOf(w.site), { ...w.pos, f: board.floorOf(w.id) }, spot).line; else { try { pts = (await footWay(w.pos, spot))?.points; } catch { /* 곧은 방향으로 */ } } if (rescue.get(w.id) !== q || q.to !== 'go') return; q.line = [{ ...w.pos }, ...(pts ?? []), { lat: spot.lat, lng: spot.lng }]; q.way = q.line.slice(1); render(); })();
    if (live) continue; if (w === me) { ring(); startGuide({ spot }, false, w.call.id); continue; } // 지금 보고 있는 근무자가 순찰이면 직접 눌러 본다
    later(2500, () => { if (!w.call?.spot || w === me) return; w.call.done = w.call.heard = true; board.say(w.id, '네, 출동합니다', Date.now()); fade(w); });
  }
}
/** 출동한 순찰이 어디까지 왔는지 */
function drawRescue() {
  for (const [id, q] of rescue) { const w = board.find(id); if (!w || live && !w.call?.spot) rescue.delete(id); } const go = [...rescue.values()].filter(q => q.to === 'go' && board.find(q.id)); $('rescueCard').hidden = !go.length || !!placing; if (!go.length) return;
  const all = go.every(q => q.there || board.find(q.id).pos && distance(board.find(q.id).pos, q.spot) < 15);
  setKids($('rescueCard'), [h('b', { textContent: all ? `순찰 ${go.length}명 모두 ${go[0].spot.name}에게 도착했어요` : `순찰 ${go.length}명이 ${go[0].spot.name}에게 가고 있어요` }), h('div', {}, ...go.map(q => { const w = board.find(q.id), rest = w.pos ? distance(w.pos, q.spot) : null, near = q.there || rest !== null && rest < 15, ahead = q.line && rest !== null ? Math.max(rest, leftOn(q.line, w.pos)) : rest; return h('button', { type: 'button', onclick: () => { selected = w.id; if (!live) { be(w); go2(w); return; } if (w.pos && site.kind !== 'indoor') T.map.easeTo({ center: ll(w.pos), zoom: 17 }); render(); } }, h('span', { textContent: w.name }), h('span', { textContent: near ? '도착' : ahead === null ? '위치 확인 안 됨' : `${distanceText(ahead)} · ${minutes(ahead, speedOf(w.trail, Date.now()))}분` })); })), ...(live ? [] : [h('small', { textContent: '이름을 누르면 그 순찰의 휴대폰이 보여요.' })])]);
}
/** 길 위에서 남은 거리: 가장 가까운 꺾이는 곳부터 끝까지 */
function leftOn(line, pos) { let best = 0, near = Infinity; line.forEach((p, i) => { const d = distance(p, pos); if (d <= near) { near = d; best = i; } }); let sum = near; for (let i = best + 1; i < line.length; i++) sum += distance(line[i - 1], line[i]); return sum; }
const go2 = () => { go('worker'); render(); };
function answers(m) {
  const w = board.find(m.worker), say = text => h('button', { textContent: text, onclick: () => { board.reply(m.id, text, Date.now()); if (w === me) chime(); render(); } }), box = h('div', { className: 'acts' }, h('button', { textContent: '지도에서 보기', onclick: () => { if (m.urgent) { folded = quiet = m.id; wayFromMe(w, m); } // 지도를 가리지 않게 작게 접고 사이렌을 멈춘다
    if (small()) openPanel(false); if (whole || w.site !== site.id) setSite(siteOf(w.site)); selected = w.id; if (w.pos) T.map.easeTo({ center: ll(w.pos), zoom: site.kind === 'indoor' ? 18.5 : 16.4 }); render(); } }));
  if (m.kind === '교대') box.append(h('button', { className: 'main', textContent: '가까운 사람 보내기', onclick: () => {
    const free = S.workers.filter(x => x.site === w.site && x !== w && x !== me && x.status === 'placed' && x.pos && !x.order).sort((a, b) => distance(a.pos, w.pos ?? board.post(w.post) ?? a.pos) - distance(b.pos, w.pos ?? board.post(w.post) ?? b.pos))[0];
    if (!free) return board.reply(m.id, '지금 갈 수 있는 사람을 찾고 있어요', Date.now()), render();
    board.order(free.id, w.post, Date.now()); board.reply(m.id, `${free.name}님이 교대하러 가요`, Date.now()); if (w === me) chime();
    if (live) { board.call(free.id, `${toward(w.post)} 교대하러 가 주세요`, Date.now()); return render(); }
    later(1400, () => { board.say(free.id, `${toward(free.order.to)} 교대 가겠습니다`, Date.now()); board.depart(free.id, Date.now()); }); render();
  } }));
  else box.append(say('확인했어요'), say('지금 가고 있어요'));
  if (m.urgent && !m.reply) box.append(h('button', { textContent: '소리 끄기', onclick: () => { quiet = m.id; render(); } }));
  if (m.urgent) box.append(h('button', { textContent: '해결됨', onclick: () => solve(m) }));
  return box;
}
function showInvite(w) {
  const url = new URL(`#${w.id}`, location.href).href, text = inviteText(w, siteOf(w.site).name, url), note = h('p', { className: 'hint' });
  $('invite').hidden = false;
  $('invite').replaceChildren(h('b', { textContent: `${w.name}님 전용 링크` }), h('code', { textContent: url }), h('div', { className: 'acts' },
    h('button', { type: 'button', textContent: '안내문 복사', onclick: async () => { try { await navigator.clipboard.writeText(text); note.textContent = '복사했어요. 문자나 카톡에 붙여넣으면 돼요.'; } catch { note.textContent = text; } } }),
    h('button', { type: 'button', className: 'main', textContent: '이 근무자 화면 보기', onclick: () => { be(w); go('worker'); render(); } })), note, h('p', { className: 'hint', textContent: '연습 화면 링크는 이 화면에서만 열려요. 진짜로 쓰려면 저장소를 연결해야 해요.' }));
}
// 바뀐 것이 없으면 그대로 둔다: 0.5초마다 새로 그리면 누르는 중인 단추가 사라진다
let pressing = false;
addEventListener('click', () => { pressing = false; }, true);
for (const [e, on] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) addEventListener(e, () => { if (on) pressing = true; else setTimeout(() => { pressing = false; }, 350); }, true);
const busy = el => pressing || el.contains(document.activeElement) && ['SELECT', 'INPUT'].includes(document.activeElement.tagName) || !!el.querySelector('button.on') || [...el.querySelectorAll('.speak input')].some(i => i.value);
const setKids = (el, kids) => { const sig = kids.map(k => k.outerHTML).join(''); if (el._sig === sig || busy(el)) return; el._sig = sig; const y = el.scrollTop; el.replaceChildren(...kids); el.scrollTop = y; };
function render() { if (side() === 'worker' && document.body.dataset.view === 'worker' && $('ownBox')) drawOwn();
  now = Date.now();
  for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', b.dataset.tab === tab);
  for (const id of ['people', 'talk', 'notice', 'gate', 'place']) $(id).hidden = id !== tab;
  if (role !== 'worker') {
  if (tab === 'place') { drawSiteRows(); drawShifts(); drawDocs(); drawPlanBox(); drawFloorBox(); if (live) $('erase').hidden = !live.first(site.id); drawNames(); drawGates(); $('hereBox').hidden = site.kind === 'indoor' || !herePosts(site.id).length; $('setup').hidden = !isNew(); }
  if (tab === 'gate') { $('recheck').hidden = !live; $('wipePeople').hidden = !live || !(here().length || S.roster.some(e => e.site === site.id)); $('recheck').setAttribute('aria-pressed', !!site.recheck); setKids($('asks'), gate()); if (live) drawRoster(); const posts = [...(live ? [['', '나중에 정하기']] : []), ...herePosts(site.id).map(p => [p.id, p.name])], sig = JSON.stringify(posts), f = $('fPost'); if (f.dataset.sig !== sig && document.activeElement !== f || f.options.length !== posts.length && document.activeElement !== f) { const was = f.value; f.dataset.sig = sig; f.replaceChildren(...posts.map(([v, t]) => new Option(t, v))); f.value = posts.some(p => p[0] === was) ? was : posts[1]?.[0] ?? posts[0]?.[0] ?? ''; } } if (tab === 'notice') setKids($('notice'), notices());
  if (tab === 'people') setKids($('people'), people()); if (tab === 'talk') setKids($('talk'), talk()); if (cardFor && S.roster.some(e => e.id === cardFor && e.used)) { cardFor = null; $('invited').hidden = true; } /* 링크로 들어왔으면 카드를 치운다 */ if ($('vault').open && !dropping) drawFiles(); if ($('diary').open && document.activeElement !== $('diaryDay')) drawDiary();
  const fresh = vaultSites().flatMap(x => board.files(x.id)).filter(m => !viewed(m)).length; $('fileCount').hidden = !fresh; $('fileCount').textContent = fresh;
  const pend = board.waiting().filter(w => inScope(w.site)).length; $('askCount').hidden = !pend; $('askCount').textContent = pend;
  $('siteName').textContent = `${site.name} ▾`; drawSites();
  if ([...$('site').options].map(o => o.text).join('/') !== S.sites.map(x => x.name).join('/')) $('site').replaceChildren(...S.sites.map(x => new Option(x.name, x.id))); if (document.activeElement !== $('site')) $('site').value = site.id; $('spotSite').textContent = site.name;
  const open = S.log.filter(m => m.open && board.find(m.worker).site === site.id).length; $('openCount').hidden = !open; $('openCount').textContent = open;
  drawMany(); drawRescue(); drawPost(); autoJournals(); relayTick(); lateTick(); if (live && !live.canMake) $('siteForm').hidden = $('newSite').hidden = $('newBox').hidden = true; patrol(); drawCast(); drawBossCard(); drawWait(); drawCrew(); drawTalk(); drawLay(); shiftTick(); document.body.style.setProperty('--panel', `${$('panel').offsetHeight}px`); drawWhole(); const any = board.emergency(), near = m => inScope(board.find(m.worker)?.site), u = !any || near(any) ? any : S.log.findLast(m => m.urgent && !m.resolved && near(m)) ?? null, off = u && !u.reply ? null : S.log.findLast(m => m.urgent && !m.resolved && !near(m)) ?? null; drawOff(off); $('urgent').hidden = !u;
  if (u) { const w = board.find(u.worker), tiny = folded === u.id, sig = `${u.id}${!!u.reply}${tiny}`; $('urgent').classList.toggle('tiny', tiny); if ($('urgent').dataset.sig !== sig) { $('urgent').dataset.sig = sig; if (tiny) $('urgent').replaceChildren(h('button', { className: 'unfold', textContent: `긴급 · ${w.name}`, ariaLabel: '긴급 알림 펼치기', onclick: () => { folded = null; render(); } }), h('button', { className: 'fixed', textContent: '해결됨', onclick: () => solve(u) })); else $('urgent').replaceChildren(h('button', { className: 'fold', ariaLabel: '작게 접기', textContent: '－', onclick: () => { folded = u.id; quiet = u.id; render(); } }), h('b', { textContent: `긴급 · ${w.name} (${w.site === site.id ? '' : siteOf(w.site).name + ' '}${postName(w.post)})` }), h('span', { textContent: u.reply ? `${u.text} → ${u.reply.text}` : u.text }), ...(sentTeams.get(u.id)?.length ? [h('small', { textContent: `순찰 출동: ${sentTeams.get(u.id).join(', ')}` })] : []), answers(u)); } } else delete $('urgent').dataset.sig;
  let a = askId && board.find(askId); if (a && a.status !== 'waiting') a = askId = null; /* 다른 총괄이 먼저 처리했다 */ $('askCard').hidden = !a || !!u || !inScope(a.site); $('placing').hidden = !placing; if (placing) $('placing').textContent = placing.pin ? '포지션을 넣을 자리를 누르세요 · 취소' : placing.fit ? '지금 서 있는 곳을 도면에서 누르세요 · 취소' : `지도에서 “${placing.name}” ${placing.move ? '새 ' : ''}자리를 누르세요 · 취소`;
  if (a && $('askCard').dataset.id !== a.id) { $('askCard').dataset.id = a.id; $('askCard').replaceChildren(h('b', { textContent: `${siteOf(a.site).name}에서 ${a.name}님이 사용하려고 해요. 허가할까요?` }), h('span', { textContent: `포지션 ${postName(a.post)}` }), h('div', { className: 'acts' }, h('button', { className: 'main', textContent: '허가', onclick: () => allow(a) }), h('button', { textContent: '거절', onclick: () => { board.refuse(a.id); askId = null; render(); } }), h('button', { textContent: '나중에', onclick: () => { askId = null; render(); } }))); }
  siren([u, off].find(m => m && !m.reply && quiet !== m.id) ?? null);
  }
  document.querySelectorAll('.kinds').forEach((b, i) => { b.hidden = (i ? siteOf(me.site) : site).kind === 'indoor'; for (const x of b.children) x.setAttribute('aria-pressed', { flat: !solid, solid, names }[x.dataset.kind]); });
  drawToday(); if (role === 'worker') drawCast(); if (role !== 'owner') phone(); drawFloors(); drawMaps(); autoBrief(); if (live) liveTick(); if (document.body.dataset.view === 'journal') journal();
  if (me.pos && me.status === 'moving' && !seeAll && !atSite && siteOf(me.site).kind !== 'indoor') M.map.easeTo({ center: ll(me.pos), duration: 450 });
}
/** 층 단추와 층별 3D */
let stackOn = false, stackLook = { yaw: -.55, tilt: .95 }, stackHits = [], stackImg = new Map(); const COLORS = ['#1d4ed8', '#0b7a4b', '#7c3aed', '#c2410c', '#0e7490', '#be185d', '#4d7c0f', '#92400e'];
function drawFloors() {
  if (role !== 'worker') { const on = layered(site); $('floorBar').hidden = !on; if (!on) stackOn = false; else setKids($('floorBar'), [...board.floorsOf(site.id).slice().reverse().map(v => { const n = here().filter(w => w.pos && board.floorOf(w.id) === v.f).length, b = h('button', { type: 'button', textContent: `${v.name}${n ? ` ${n}명` : ''}`, onclick: () => { viewing.set(site.id, v.f); stackOn = false; render(); } }); b.setAttribute('aria-pressed', !stackOn && seeF(site) === v.f); return b; }), (() => { const b = h('button', { type: 'button', className: 'cube', textContent: '3D 층 보기', onclick: () => { stackOn = !stackOn; if (stackOn && small()) openPanel(false); render(); } }); b.setAttribute('aria-pressed', stackOn); return b; })()]); $('stack').hidden = !stackOn; if (stackOn) paintStack(); }
  if (role !== 'owner') { const x = siteOf(me.site), on = layered(x) && !!me.consent && ['placed', 'moving'].includes(me.status) && !joining; $('myFloor').hidden = !on; if (on) setKids($('myFloor'), [h('span', { textContent: '지금 몇 층?' }), ...board.floorsOf(x.id).map(v => { const b = h('button', { type: 'button', textContent: v.name, onclick: () => { if (live) live.lastPos = -Infinity; board.setFloor(me.id, v.f, Date.now()); if (guide) stopGuide(); told(`${v.name}으로 바꿨어요. 상황실에도 보여요`); render(); } }); b.setAttribute('aria-pressed', board.floorOf(me.id) === v.f); return b; })]); }
}
function paintStack() {
  const c = $('stack').querySelector('canvas'), box = $('stack').getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (!box.width) return; if (c.width !== Math.round(box.width * d) || c.height !== Math.round(box.height * d)) Object.assign(c, { width: Math.round(box.width * d), height: Math.round(box.height * d) });
  const x = c.getContext('2d'), k = 111195 * Math.cos(site.center.lat * Math.PI / 180), xy = p => ({ x: (p.lng - site.center.lng) * k, y: (p.lat - site.center.lat) * 111195, f: p.f }), all = board.floorsOf(site.id), f0 = all[0].f, img = url => { if (!stackImg.has(url)) { const i = new Image(); i.onload = () => stackOn && paintStack(); i.src = url; stackImg.set(url, i); } return stackImg.get(url); };
  x.setTransform(d, 0, 0, d, 0, 0); stackHits = drawStack(x, { W: box.width, H: box.height, wide: site.wide, tall: site.tall, f0, ...stackLook, floors: all.map(v => ({ f: v.f, name: v.name, plan: v.plan, img: v.plan?.url && img(v.plan.url) })), posts: herePosts(site.id).filter(p => p.lat != null).map(p => ({ ...xy(p), name: p.name, f: p.f ?? f0 })), people: here().filter(w => w.pos).map((w, i) => ({ id: w.id, name: w.name, ...xy(w.pos), f: board.floorOf(w.id), color: COLORS[i % COLORS.length], hot: !!board.emergency(w.id), trail: w.trail.map(xy) })) });
}
{ const c = $('stack').querySelector('canvas'); let from = null, far = 0; c.onpointerdown = e => { from = [e.clientX, e.clientY]; far = 0; c.setPointerCapture(e.pointerId); }; c.onpointermove = e => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; far += Math.hypot(dx, dy); from = [e.clientX, e.clientY]; stackLook = { yaw: stackLook.yaw + dx * .008, tilt: Math.min(1.45, Math.max(.35, stackLook.tilt + dy * .005)) }; paintStack(); };
  c.onpointerup = e => { const b = c.getBoundingClientRect(), u = e.clientX - b.left, v = e.clientY - b.top; from = null; if (far > 8) return; const hit = stackHits.findLast(({ box: [l, t, w, hh] }) => u > l - 6 && u < l + w + 6 && v > t - 8 && v < t + hh + 24); if (!hit) return; selected = hit.id; viewing.set(site.id, board.floorOf(hit.id)); stackOn = false; tab = 'people'; openPanel(true); render(); }; }
function drawMaps() {
  const flat = (x, f, list) => layered(x) ? list.filter(w => board.floorOf(w.id) === f) : list;
  const more = site.kind === 'indoor' ? [] : manySites().filter(x => x.kind !== 'indoor').map(x => x.id), crew = (more.length ? S.workers.filter(w => w.site === site.id || more.includes(w.site)) : here()).filter(w => !talkTo || w.id === talkTo || rescue.has(w.id) || board.emergency(w.id)); // 한 사람을 고르면 그 사람만. 긴급은 늘 보인다
  if (role !== 'worker') { if (whole) T.show(ALL); else T.show(site, more); } if (role !== 'owner') M.show(siteOf(joining ? $('jSite').value || site.id : me.site));
  if (role !== 'worker') T.hubs?.(whole ? hubList() : []);
  if (whole) T.draw([], [], null); else if (role !== 'worker') T.draw(flat(site, seeF(site), crew), flat(site, seeF(site), crew).filter(w => w.status === 'moving' || layered(site)), bossWay?.points ?? null);
  if (role !== 'owner') M.draw(joining ? [] : seeAll && board.canSeeAll(me.id) ? flat(siteOf(me.site), board.floorOf(me.id), board.visibleTo(me.id)) : [me], me.status === 'moving' ? [me] : [], guide?.route ? [me.pos ?? guide.route.points[0], ...guide.route.points.filter(p => p.m > guide.run.progress)] : me.order && me.pos ? [me.pos, board.post(me.order.to)] : null);
}
function phone() {
  if ($('who').options.length !== S.workers.length + 1) $('who').replaceChildren(new Option('+ 처음 온 사람', 'new'), ...S.workers.map(w => new Option(w.name, w.id))); if (document.activeElement !== $('who')) $('who').value = joining ? 'new' : me.id;
  const shut = { waiting: ['허가를 기다리고 있어요', '총괄 팀장이 허락하면 바로 시작할 수 있어요.'], refused: ['허가를 받지 못했어요', '총괄 팀장에게 물어봐 주세요.'], blocked: ['사용할 수 없어요', '총괄 팀장이 사용 허가를 거두었어요. 위치와 이동 경로는 지웠어요.'] }[me.status];
  $('jPrivacy').hidden = !!live && me.status === 'left' && okayedHere(); $('cPrivacy').hidden = okayedHere(); // 나갔다 다시 오는 사람은 이미 동의했다
  $('join').hidden = !joining; $('wait').hidden = joining || !shut; if (shut) { $('wait').children[0].textContent = shut[0]; $('wait').children[1].textContent = `${siteOf(me.site).name} · ${me.name}님. ${shut[1]}`; }
  if (joining || shut) { for (const id of ['consent', 'phone', 'allMap', 'callCard', 'left', 'exit', 'where']) $(id).hidden = true; for (const id of ['openSite', 'siteInfo']) $(id).hidden = true; return; }
  $('cName').textContent = `${me.name}님, 안녕하세요`; const on = !!me.consent && !['done', 'left'].includes(me.status);
  const gone = ['done', 'left'].includes(me.status); $('consent').hidden = on || gone; $('left').hidden = !gone; $('exit').hidden = !on;
  $('where').hidden = !on; $('where').className = me.pos ? 'on' : ''; $('where').textContent = me.pos ? siteOf(me.site).kind === 'indoor' ? '내 자리가 보여요 · 옮기면 도면을 누르세요' : '내 위치가 상황실에 보여요' : me.status === 'rest' ? '쉬는 중 · 위치 확인 안 됨' : gps.trouble || '내 위치를 찾고 있어요'; $('phone').hidden = !on; $('agree').textContent = me.status === 'done' ? '다시 근무 시작' : '동의하고 근무 시작';
  for (const m of document.querySelectorAll('.memo')) { m.hidden = !me.call || !!me.call.heard; m.textContent = me.call ? `상황실에서 남긴 말: ${me.call.text}` : ''; }
  $('rest').textContent = me.status === 'rest' ? '다시 근무하기' : '잠시 쉬기';
  $('inbox').hidden = !me.inbox; if (me.inbox) $('inbox').textContent = `상황실: ${me.inbox.text}`;
  const all = on && board.canSeeAll(me.id); workerCards(on);
  $('allMap').hidden = !all || !$('callCard').hidden; $('allMap').setAttribute('aria-pressed', all && seeAll); $('allMap').textContent = all && seeAll ? '내 위치만 보기' : '전체 맵 보기';
  const c = on && me.call && !me.call.heard ? me.call : null; $('callCard').hidden = !c;
  if (c && $('callCard').dataset.id !== c.id) { $('callCard').dataset.id = c.id; $('callCard').replaceChildren(h('b', { textContent: c.spot ? '긴급 출동' : c.all ? '상황실 전체 전달' : '상황실에서 부릅니다' }), h('p', { textContent: c.text }), h('div', { className: 'acts' }, h('button', { textContent: c.spot ? '네, 출동합니다' : '네, 알겠습니다', onclick: () => { stopVoice(); if (c.spot) { board.heard(me.id); me.call.done = true; board.say(me.id, '네, 출동합니다', Date.now()); fade(me); if (guide?.sos === c.id) guide.walking = true; else startGuide({ spot: c.spot }, true, c.id); return render(); } if (c.notice) { board.readNotice(c.id, me.id, Date.now()); return render(); } board.heard(me.id); me.call.done = true; const g = me.order && !me.order.departed; board.say(me.id, g ? `네, ${postName(me.order.to)} 쪽으로 가겠습니다` : '네, 알겠습니다', Date.now()); if (g) { board.depart(me.id, Date.now()); startGuide({ post: board.post(me.order.to) }, true); } fade(me); render(); } }), h('button', { textContent: '다시 듣기', onclick: () => c.v && clipFor(c.id) ? playClip(() => clipFor(c.id), c.text) : speakOut(`상황실입니다. ${c.text}`) }))); }
  setKids($('orders'), board.noticesFor(me.id).filter(n => n.id[0] !== 'b' && (!n.read[me.id] || now - n.read[me.id] < 6e5)).slice(-4).reverse().map(n => h('div', { className: 'order' }, h('span', {}, h('small', { textContent: n.to === 'all' ? '전체 지시사항' : '나에게 온 지시사항' }), n.text), n.read[me.id] ? h('small', { textContent: '확인함' }) : h('button', { textContent: '확인', onclick: () => { board.readNotice(n.id, me.id, Date.now()); stopVoice(); render(); } }))));
  const goals = [new Option('어디로 갈까요?', ''), ...(guide ? [new Option('✕ 길 안내 지우기', 'stop')] : []), ...herePosts(me.site).map(p => new Option(p.name, `p:${p.id}`)), ...S.workers.filter(w => w !== me && w.site === me.site && w.consent && w.status !== 'done').map(w => new Option(`${w.name}님 (${postName(w.post)})`, `w:${w.id}`))], gs = goals.map(o => o.text).join(); if ($('dest').dataset.sig !== gs && document.activeElement !== $('dest')) { $('dest').dataset.sig = gs; $('dest').replaceChildren(...goals); }
  $('fix').className = fixing ? 'on' : ''; $('fix').textContent = fixing ? '지금 서 있는 곳을 지도에서 누르세요 · 취소' : '내 자리가 틀리면 지도에서 바로잡기';
  $('phone').classList.toggle('guiding', !!guide); $('guideCard').hidden = !guide; if (guide) { const g = guide, sig = `${g.title}${g.line}${!!g.route}${g.walking}`; if ($('guideCard').dataset.sig !== sig) { $('guideCard').dataset.sig = sig; const acts = h('div', { className: 'acts' }); if (g.route && !g.walking) acts.append(h('button', { textContent: '출발', onclick: () => { g.walking = true; render(); } })); if (g.route) acts.append(h('button', { textContent: '다시 듣기', onclick: () => speakOut(g.line) })); if (g.route && g.end && siteOf(me.site).kind !== 'indoor') acts.append(h('a', { href: naverUrl({ name: g.name, ...g.end }, 'walk', navigator.userAgent), target: '_blank', rel: 'noopener', textContent: '네이버 지도로' })); acts.append(h('button', { textContent: '안내 끝', onclick: () => { stopGuide(); render(); } })); $('guideCard').replaceChildren(h('button', { className: 'x', ariaLabel: '길 안내 지우기', textContent: '✕', onclick: () => { stopGuide(); render(); } }), h('b', { textContent: g.title }), h('span', { textContent: g.line }), acts); } } else delete $('guideCard').dataset.sig;
  $('orderCard').hidden = !me.order;
  if (me.order) { const left = board.remaining(me.id) ?? 0, sig = `${me.order.at}${!!me.order.departed}`; if ($('orderCard').dataset.sig !== sig) { $('orderCard').dataset.sig = sig; $('orderCard').replaceChildren(h('b', { textContent: `${toward(me.order.to)} 이동해 주세요` }), h('span'), h('button', { className: 'main', textContent: me.order.departed ? '도착했어요' : '출발', onclick: () => { me.order.departed ? (board.arrive(me.id), stopGuide()) : (board.depart(me.id, Date.now()), startGuide({ post: board.post(me.order.to) }, true)); render(); } })); } $('orderCard').children[1].textContent = `${distanceText(left)} · ${walkText(left)}`; } else delete $('orderCard').dataset.sig;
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
  const w = board.find(m.worker), horn = () => { if (rec) return; tone([[740, .22], [988, .22], [740, .22], [988, .22], [740, .22], [988, .3]], .5, 'square'); navigator.vibrate?.([300, 120, 300, 120, 300]); };
  const cycle = () => { horn(); wail = [setTimeout(horn, 1600), setTimeout(() => !rec && speakOut(`긴급. ${whole || w.site !== site.id ? `${siteOf(w.site).name} ` : ''}${postName(w.post)}, ${w.name}. ${m.text}`), 3200), setTimeout(cycle, 9000)]; };
  cycle(); if (w.pos && !whole && w.site === site.id) T.map.easeTo({ center: ll(w.pos), zoom: Math.max(T.map.getZoom(), 16.6), offset: [0, small() ? 20 : 40] });
}
const stopVoice = () => { window.speechSynthesis?.cancel(); playing?.pause(); playing = null; };
let playing = null; const VOICE_TEXT = '목소리로 말했어요';
/** 진짜 목소리를 들려준다. 조금 늦게 오면 기다렸다가, 끝내 안 오면 글을 읽는다 */
function playClip(get, text, head = '') { const t0 = Date.now(), go = () => { const url = get(); if (!isVoice(url)) return Date.now() - t0 < 6000 ? void setTimeout(go, 300) : speakOut(text); stopVoice(); const a = playing = new Audio(url); a.play().catch(() => speakOut(text)); }; if (head && window.speechSynthesis) { stopVoice(); const u = Object.assign(new SpeechSynthesisUtterance(head), { lang: 'ko-KR', rate: 1.1 }); let went = false; const next = () => { if (!went) { went = true; go(); } }; u.onend = next; setTimeout(next, 1800); speechSynthesis.speak(u); } else go(); }
/** 내가 말할 때 진짜 목소리로 보낼지 */
const realVoice = () => pref(`send-${side()}`) === 'voice' && canRecord();
function speakOut(text) { if (!window.speechSynthesis) return; stopVoice(); speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(text), { lang: 'ko-KR', rate: 1.05 })); }
const later = (ms, f) => setTimeout(() => { f(); render(); }, ms);
// ---- 가는 길: 실내는 그림의 벽을 피해서, 야외는 걷는 길로 ----
const TURN = { left: '왼쪽으로 도세요', right: '오른쪽으로 도세요', slightLeft: '왼쪽 길로 가세요', slightRight: '오른쪽 길로 가세요', uturn: '뒤로 도세요' };
const cueText = (c, end) => c.type === 'arrive' ? `도착했어요. ${end}` : c.type === 'now' ? `여기서 ${TURN[c.turn]}` : c.turn ? `${roundMeters(c.meters)}미터 앞에서 ${TURN[c.turn]}` : `${roundMeters(c.meters)}미터 곧장 가세요`;
/** 찾은 길 전체가 보이게 */
function showWay() { if (!guide?.route || guide.walking) return; const b = new maplibregl.LngLatBounds(); for (const p of guide.route.points) b.extend(ll(p)); M.map.fitBounds(b, { padding: { top: 110, bottom: 150, left: 45, right: 45 }, maxZoom: 20, duration: 0 }); }
M.map.on('resize', () => { if (joining) return; if (guide?.route && !guide.walking) showWay(); else if (siteOf(me.site).kind === 'indoor') M.center(siteOf(me.site)); });
const sayMetres = m => m < 1000 ? `${roundMeters(m)}미터` : `${(m / 1000).toFixed(m < 1e4 ? 1 : 0)}킬로미터`;
function stopGuide() { const had = guide; if (guide) stopVoice(); guide = null; if (had && role !== 'owner') focusMe(); }
let lastAsk = 0;
async function footWay(a, b) {
  const wait = lastAsk + 1100 - Date.now(); lastAsk = Date.now() + Math.max(0, wait); if (wait > 0) await new Promise(f => setTimeout(f, wait));
  const p = q => `${q.lng.toFixed(6)},${q.lat.toFixed(6)}`; return parseRoute(await (await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${p(a)};${p(b)}?overview=full&geometries=geojson&steps=true`, { signal: AbortSignal.timeout(9000) })).json());
}
/** 동료의 지금 위치는 전체 맵을 허락받은 사람만 쓴다. 아니면 그 동료의 포지션으로 안내한다 */
async function startGuide(goal, walking = false, sos = null) {
  if (!me.pos) return void ($('heard').textContent = '내 위치를 찾은 뒤에 다시 눌러 주세요.'); if (goal.worker && !board.post(goal.worker.post) && !(board.canSeeAll(me.id) && goal.worker.pos)) return void ($('heard').textContent = `${goal.worker.name}님의 포지션이 아직 없어요.`); const who = goal.worker, live = who && board.canSeeAll(me.id) && who.pos, end = goal.spot ?? (live || board.post(who ? who.post : goal.post.id)), x = siteOf(me.site), name = who ? `${who.name}님${live ? '' : ` 포지션(${postName(who.post)})`}` : (goal.spot ?? goal.post).name;
  const g = guide = { title: `${name} 가는 길`, line: '길을 찾고 있어요', name, end: goal.spot ?? board.post(who ? who.post : goal.post.id), walking: false, route: null, sos }; render(); let route = null, straight = false;
  if (layered(x) && end.f && end.f !== board.floorOf(me.id)) told(`${floorName(x, end.f)}에 있어요. 계단이나 승강기로 간 뒤 [${floorName(x, end.f)}]을 눌러 주세요`);
  if (x.kind === 'indoor') { const r = indoorWay(x, { ...me.pos, f: board.floorOf(me.id) }, end); route = toRoute(r.line); straight = r.straight; } else { try { route = await footWay(me.pos, end); } catch { /* 아래에서 직선으로 */ } if (!route) { route = toRoute([me.pos, end]); straight = true; } }
  if (guide !== g) return; g.route = route; g.run = createGuide(route, x.kind === 'indoor' ? 4 : 15); g.queue = route.points.slice(1); g.walking = walking; g.title = `${name}까지 ${distanceText(route.total)} · ${walkText(route.total)}`;
  const first = route.turns[0]; g.line = straight ? '길을 알 수 없어 곧은 방향만 보여 드려요. 벽이나 찻길을 조심하세요.' : first ? `${roundMeters(first.m)}미터 앞에서 ${TURN[first.turn]}` : '곧장 가면 돼요'; g.straight = straight; speakOut(`${name}까지 ${sayMetres(route.total)}예요. ${g.line}`); render(); showWay();
}
/** 점들을 따라 d미터 나아간다 */
function step(pos, queue, d) { while (d > 0 && queue.length) { const m = distance(pos, queue[0]); if (m <= d) { const q = queue.shift(); pos = { lat: q.lat, lng: q.lng }; d -= m; } else { const k = d / m; pos = { lat: pos.lat + (queue[0].lat - pos.lat) * k, lng: pos.lng + (queue[0].lng - pos.lng) * k }; d = 0; } } return pos; }
function guideTick(t) {
  const g = guide; if (!g?.walking || !g.route || !me.pos) return live ? null : board.move(me.id, me.pos, t);
  if (!live) board.move(me.id, step(me.pos, g.queue, siteOf(me.site).kind === 'indoor' ? 1.2 : 2.5), t); const r = g.run.move(me.pos);
  if (!g.straight || r.arrived) for (const c of r.cues) { g.line = cueText(c, g.name); speakOut(g.line); } if (r.arrived) { if (!live) board.move(me.id, step(me.pos, g.queue, 99), t); g.walking = false; const q = rescue.get(me.id); if (!live && g.sos && q?.to === 'go') { q.there = true; board.say(me.id, '현장에 도착했습니다', t); fade(me); } later(5000, () => { if (guide === g) guide = null; }); } else g.title = `${g.name}까지 ${distanceText(r.left)} · 약 ${minutes(r.left, live ? speedOf(me.trail, t) : null)}분`;
}
/** 등록하지 않은 장소: 우리가 넣은 이름 → 지도에 보이는 가게·시설 → 공개 지도 검색(내 둘레 10km) 차례로 가장 가까운 곳 */
async function findWay(q) {
  if (q.length < 2) return void tell('어디로 갈지 못 들었어요. “배드민턴장 가는 길 알려 줘”처럼 말해 주세요.'); if (!me.pos) return void tell('내 위치를 찾은 뒤에 다시 말해 주세요.');
  const k = x => (x ?? '').replace(/\s/g, '').toLowerCase(), near = l => l.map(p => ({ ...p, d: distance(me.pos, p) })).sort((a, b) => a.d - b.d)[0], hit = n => k(n).includes(k(q)), x = siteOf(me.site), own = near(S.places.filter(p => p.site === me.site && hit(p.name)));
  if (own) return startGuide({ spot: own }); if (x.kind === 'indoor') return void tell(`실내 지도에서 “${q}”을(를) 못 찾았어요. 장소 이름을 먼저 넣어 주세요.`);
  const pts = [...SHOPS.features, ...(M.map.getSource('openmaptiles') ? M.map.querySourceFeatures('openmaptiles', { sourceLayer: 'poi' }) : [])].filter(f => f.geometry.type === 'Point' && hit(f.properties['name:ko'] || f.properties.name)).map(f => ({ name: f.properties['name:ko'] || f.properties.name, lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] })).filter(p => distance(me.pos, p) < 1e4);
  if (pts.length) return startGuide({ spot: near(pts) }); tell(`“${q}”을(를) 찾고 있어요`); const at0 = me;
  try { const w = lastFind + 1100 - Date.now(); lastFind = Date.now() + Math.max(0, w); if (w > 0) await new Promise(f => setTimeout(f, w)); const c = me.pos, dy = .09, dx = .11, r = await fetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q, format: 'jsonv2', limit: 8, bounded: 1, viewbox: [c.lng - dx, c.lat + dy, c.lng + dx, c.lat - dy].map(v => v.toFixed(2)).join(), 'accept-language': 'ko' })}`, { signal: AbortSignal.timeout(12000) }), l = (await r.json()).map(v => ({ name: v.name || q, lat: +v.lat, lng: +v.lon })); if (at0 !== me) return; if (!l.length) return void tell(`가까운 곳에서 “${q}”을(를) 못 찾았어요. 장소 이름을 직접 넣어 두면 다음부터 찾아요.`); tell(''); startGuide({ spot: near(l) }); } catch { tell('지금은 장소를 찾을 수 없어요. 인터넷을 확인해 주세요.'); }
}
function send(text, urgent = false, radio = false, clip = null) {
  const cars = urgent ? [] : carsSaid(text, myCars()); if (cars.length) { $('typed').value = ''; for (const c of cars) carIn(c); return; }
  if (!urgent && solvedText(text) && calm()) { $('typed').value = ''; return render(); }
  const way = !urgent && wayTo(text, herePosts(me.site), S.workers.filter(w => w !== me && w.site === me.site));
  if (way?.unsure) { const q = placeAsked(text); $('typed').value = ''; findWay(q); return; }
  if (way) { $('typed').value = ''; $('heard').textContent = way.unsure ? '어디로 갈지 못 찾았어요. 포지션이나 동료 이름을 넣어 말해 주세요.' : `“${text}”`; if (!way.unsure) startGuide(way); return render(); }
  const m = board.say(me.id, text, Date.now(), urgent); if (!m) return; if (radio) m.radio = true; if (clip) { m.voice = true; m.clip = clip; } $('heard').textContent = `${m.radio || calledIn(m.text, mates(), herePosts(me.site)) ? '모두에게' : '상황실에'} 보냈어요: “${m.text}”`; $('typed').value = ''; if (!m.urgent) { chime(); if (!m.open) fade(me); } render(); }

// ---- 근무자 화면 ----
/** 진짜 위치: 근무 중일 때만 켜고, 쉬거나 나가면 바로 끈다 */
const gps = { id: null, trouble: '', fixed: null, set(on) {
  if (!live || on === (this.id !== null)) return; if (!on) { navigator.geolocation.clearWatch(this.id); this.id = null; this.fixed = null; return; }
  this.trouble = ''; this.id = navigator.geolocation.watchPosition(p => { this.trouble = ''; const c = p.coords, here = { lat: c.latitude, lng: c.longitude, accuracy: c.accuracy }; if (this.fixed) { if (distance(this.fixed.from, here) < Math.max(15, c.accuracy)) { board.move(me.id, this.fixed.to, Date.now()); return; } this.fixed = null; } const first = !me.pos, x = siteOf(me.site); if (x.kind === 'indoor') { this.last = here; const to = x.fit && c.accuracy <= 40 ? fitPlan(x.fit).to?.(here) : null; if (!to || !inPlan(x, to) || Date.now() - handAt < 60000) return; board.move(me.id, to, Date.now()); return; } board.move(me.id, here, Date.now()); this.last = here; if (first) focusMe(); }, e => { this.trouble = e.code === 1 ? '위치 허용이 꺼져 있어요' : '위치를 못 찾고 있어요'; if (e.code === 1) { me.pos = null; } render(); }, { enableHighAccuracy: true, maximumAge: 4000, timeout: 20000 });
} };
/** 도면으로 보는 행사장에서는 맡은 포지션 자리에 먼저 나온다. 자리를 옮기면 근무자가 도면을 눌러 알린다 */
let handAt = 0, stoodAt = null; function standIndoor() { const x = siteOf(me.site), p = board.post(me.post); if (x.kind !== 'indoor' || !me.consent || !['placed', 'moving'].includes(me.status)) return; const key = `${me.id}/${me.post}`; if (me.pos && (stoodAt === key || me.status === 'moving')) return; stoodAt = key; const to = p?.lat != null && p.site === x.id ? { lat: p.lat, lng: p.lng, ...(p.f && { f: p.f }) } : { ...x.center }; if (p?.f) me.f = p.f; board.move(me.id, to, Date.now()); focusMe(); }
let herePin = null; const dropHere = () => { herePin?.remove(); herePin = null; };
M.map.on('click', e => { const x = siteOf(me.site), p = { lat: e.lngLat.lat, lng: e.lngLat.lng }; dropHere(); if (x.kind !== 'indoor' || fixing || choosing || joining || !me.consent || !['placed', 'moving'].includes(me.status) || !inPlan(x, p)) return; const b = h('button', { type: 'button', className: 'herePin', textContent: '나 여기 있어요', onclick: ev => { ev.stopPropagation(); dropHere(); handAt = Date.now(); if (live) live.lastPos = -Infinity; /* 직접 옮긴 자리는 바로 보낸다 */ stopGuide(); board.move(me.id, { ...p, ...(layered(x) && { f: board.floorOf(me.id) }) }, Date.now()); told('자리를 옮겼어요. 상황실에도 보여요'); render(); } }); herePin = new maplibregl.Marker({ element: b, anchor: 'bottom' }).setLngLat(ll(p)).addTo(M.map); const mine = herePin; setTimeout(() => { if (herePin === mine) dropHere(); }, 7000); });
let awake = null; const stayAwake = async on => { try { if (on && !awake && document.visibilityState === 'visible') { awake = await navigator.wakeLock?.request('screen') ?? null; awake?.addEventListener('release', () => { awake = null; }); } else if (!on && awake) { await awake.release(); awake = null; } } catch { awake = null; } };
/** 소식이 온 근무자가 다른 지역(지금 보는 곳에서 3km 넘게)에 있으면 지도를 그쪽으로 옮긴다. 가까우면 그대로 둔다 */
function goTo(m) {
  const w = board.find(m.worker); if (!w?.pos || whole || !inScope(w.site) || placing || document.body.dataset.view !== 'tower') return; const c = T.map.getCenter(), far = distance({ lat: c.lat, lng: c.lng }, w.pos); if (far < 3000 && w.site === site.id) return;
  if (w.site !== site.id) setSite(siteOf(w.site)); if (siteOf(w.site).kind !== 'indoor') T.map.jumpTo({ center: ll(w.pos), zoom: 16.5, pitch: tilt() }); selected = w.id; duoDone(`${w.name}님이 있는 곳으로 지도를 옮겼어요 (${distanceText(far)} 떨어진 곳). 돌아가려면 “내 위치”를 누르세요.`, 12000);
}
/** 다른 휴대폰에서 온 것을 알리고, 내가 바꾼 것을 보낸다 */
const heardOf = { cast: new Set(), call: new Set(), ask: null, log: null };
function liveTick() {
  const t = Date.now(), on = ['placed', 'moving'].includes(me.status);
  if (role === 'worker') {
    gps.set(on && !!me.consent); standIndoor(); stayAwake(on); if (me.consent && document.visibilityState === 'visible' && t - (me.seen ?? 0) > 45000) me.seen = t; // 가만히 있어도 켜져 있다고 알린다
    if (!!me.consent !== heardOf.armed) { heardOf.armed = !!me.consent; if (me.consent) live.arm(); } if (!on || !guide) { if (!on && guide) stopGuide(); }
    const c = me.call; if (c && !heardOf.call.has(`${c.id}/${c.at}`)) { heardOf.call.add(`${c.id}/${c.at}`); if (c.over && guide?.sos) stopGuide(); if (!c.heard && on && t - c.at < (c.all || c.spot ? 6e5 : 432e5)) { if (c.spot) { tone([[740, .22], [988, .22], [740, .22], [988, .22], [740, .22], [988, .3]], .5, 'square'); navigator.vibrate?.([400, 150, 400, 150, 400]); startGuide({ spot: c.spot }, false, c.id); } else ring(); setTimeout(() => { if (me.call?.id === c.id && !me.call.heard && (c.spot || hears('worker'))) { const head = c.spot ? '긴급 출동' : c.all ? '전체 전달' : '상황실입니다'; if (c.v) playClip(() => clipFor(c.id), c.text, head); else speakOut(`${head}. ${c.text}`); } }, 900); } }
  } else {
    for (const x of S.sites) { const e = autoEnd(x, t); if (e) { S.rev++; duoDone(`“${e.name}” 행사가 끝났어요. 모인 사진·영상·대화는 보관함의 끝난 행사에 있어요.`, 15000); } }
    for (const m of S.log) if (m.kind === '포지션삭제' && board.post(m.ref)?.by === m.worker) { const n = board.post(m.ref).name, r = board.dropOwn(m.worker, m.ref); if (!r.error) duoDone(`${board.find(m.worker).name}님이 자기가 만든 “${n}” 포지션을 지웠어요`); }
    readyMic(); stayAwake(true); const came = board.admit(); if (came.length) { chime(); duoDone(`${came.map(w => w.name).join(', ')}님이 들어왔어요 (미리 등록한 근무자)`); }
    for (const w of S.workers) if (w.status === 'done' && siteOf(w.site).recheck) board.checkout(w.id);
    const asks = board.waiting().map(w => w.id), msgs = S.log.filter(m => m.from === 'worker').map(m => m.id);
    const first = !heardOf.ask; heardOf.ask ??= new Set(asks); heardOf.log ??= new Set(msgs);
    if (!first) { const a = asks.filter(id => !heardOf.ask.has(id) && inScope(board.find(id)?.site)), m = msgs.filter(id => !heardOf.log.has(id) && inScope(board.find(board.message(id).worker)?.site)); if (a.length) { askId = a.at(-1); const w = board.find(askId), x = siteOf(w.site); ring(); setTimeout(() => speakOut(`${x.name}에서 ${w.name}님이 사용 허가를 요청했어요.`), 900); } else if (m.length && m.some(id => !board.message(id).urgent)) chime(); const loud = m.filter(id => !['도착', '갈게요', '해제', '차량', '차량취소', '전파', '일정', '일정취소', '포지션삭제'].includes(board.message(id).kind)); if (loud.length) goTo(board.message(loud.at(-1))); hearNew(m.map(id => board.message(id))); }
    for (const w of S.workers) if (w.spot && w.give?.at !== w.spot.at) { const r = board.ownPost(w.id, w.spot); if (r.post) { S.rev++; duoDone(`${w.name}님이 “${r.post.name}” 포지션을 등록했어요`); settle(siteOf(w.site), r.post, w); if (w.site === site.id) $('fPost').replaceChildren(...herePosts(site.id).map(p => new Option(p.name, p.id))); } }
    heardOf.ask = new Set(asks); msgs.forEach(id => heardOf.log.add(id)); if (askId && board.find(askId)?.status !== 'waiting') askId = null;
  }
  if (live.master) { if (!$('bossPhone').dataset.on) { $('bossPhone').dataset.on = 1; $('bossPhone').value = live.contact ? phoneText(live.contact) : ''; } companies(); }
  live.push(); live.shareAll?.(); $('mode').textContent = live.trouble || (live.offline ? '인터넷 연결이 끊겼어요' : role === 'owner' ? !live.first(site.id) ? '함께 맡은 총괄 · 연결됨' : live.master ? '관리자 K2 · 연결됨' : `${live.org.name} · ${dayText(live.org.until)}까지` : '근무자 · 연결됨');
}
/** 회사 허가(마스터만): 요청 허락, 한 번 쓰는 코드, 기간 늘리기와 멈추기 */
const dayText = t => new Date(t).toLocaleDateString('ko-KR', { ...(new Date(t).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }), month: 'long', day: 'numeric' }) + ` ${clock(t)}`, codeText = c => `${c.slice(0, 4)}-${c.slice(4)}`;
let orgOut = null, askedOrgs = null, wipeSure = null;
/** 관리자가 적은 허가 기간. 1일부터 3년(1,095일)까지 */
const MAX_DAYS = 1095, termDays = () => Math.min(MAX_DAYS, Math.max(1, Math.round(Number($('oDays').value)) || 1)), termName = n => n === 1 ? '하루' : n % 365 === 0 ? `${n / 365}년` : `${n}일`;
$('oDays').onchange = () => { const raw = Number($('oDays').value), n = termDays(); $('oDays').value = n; $('oMsg').textContent = raw > MAX_DAYS ? '가장 길게 3년(1,095일)까지예요.' : ''; render(); }; $('oDays').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } };
for (const b of $('oQuick').children) b.onclick = () => { $('oDays').value = b.value; $('oMsg').textContent = ''; render(); };
const codeNote = (c, x) => `${x.name} ON-지기 사용 코드: ${codeText(c)}\n아래 주소에서 구글로 로그인하고 코드를 넣어 주세요. 한 번만 쓸 수 있고, 시작한 때부터 ${termName(x.days)} 동안 쓸 수 있어요.\n${location.origin}${location.pathname}?live&join`;
async function newCode(make, name, send = false) { try { const c = await make(), x = live.companies.codes[c]; if (send && x?.phone) location.href = `sms:${x.phone}?body=${encodeURIComponent(codeNote(c, x))}`; /* 코드를 만들면 바로 문자 글을 띄운다 */ $('oMsg').textContent = `${name} 코드: ${codeText(c)} · 아래에서 보내세요`; } catch (e) { console.warn(e?.code ?? e); $('oMsg').textContent = '코드를 만들지 못했어요. 인터넷을 확인해 주세요.'; } }
async function shareText(text) { try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); $('oMsg').textContent = '보낼 글을 복사했어요'; } } catch { /* 보내기를 그만둔 것 */ } }
$('sendJoin').onclick = () => shareText(`ON-지기 회사 등록 주소예요. 구글로 로그인하고 사업자등록번호를 넣어 신청해 주세요.\n${location.origin}${location.pathname}?live&join`);
function companies() {
  const { orgs, codes, asks } = live.companies, t = Date.now(), ids = Object.keys(asks); $('goCompany').hidden = false; $('orgCount').hidden = !ids.length; $('orgCount').textContent = ids.length;
  if (askedOrgs && ids.some(id => !askedOrgs.has(id))) { const a = asks[ids.find(id => !askedOrgs.has(id))]; ring(); duoDone(`${a.company.split(' · ')[0]} ${a.name}님이 회사 등록을 신청했어요. 맨 위 “회사등록”을 누르세요.`, 20000); setTimeout(() => speakOut(`${a.company.split(' · ')[0]} ${a.name}님이 회사 등록을 신청했어요.`), 900); } askedOrgs = new Set(ids); if (document.body.dataset.view !== 'company') return;
  const say = p => p.catch(() => { $('oMsg').textContent = '바꾸지 못했어요. 인터넷을 확인해 주세요.'; }), days = termDays, dayName = () => termName(termDays());
  setKids($('orgAsks'), ids.length ? [h('h3', { textContent: '회사 등록 신청' }), ...ids.map(id => h('div', { className: 'ask tall' }, h('span', {}, h('b', { textContent: `${asks[id].company} · ${asks[id].name}` }), ...(asks[id].biz ? [h('small', { textContent: `사업자 ${bizText(asks[id].biz)}` })] : []), h('small', { textContent: `${asks[id].mail ?? ''} · ${agoText(asks[id].at, t)}` })), h('button', { className: 'yes', textContent: '등록하고 코드 보내기', onclick: () => newCode(() => live.allow(id, asks[id], days()), asks[id].company.split(' · ')[0], true) }), h('button', { textContent: '거절', onclick: () => say(live.deny(id)) })))] : []);
  setKids($('orgCodes'), Object.entries(codes).map(([c, x]) => h('div', { className: 'ask' }, h('span', {}, h('b', { textContent: codeText(c) }), h('small', { textContent: `${x.name}${x.who ? ` ${x.who}` : ''} · ${x.days}일 · 아직 안 씀` })), h('a', { className: 'yes', href: `sms:${x.phone ?? ''}?body=${encodeURIComponent(codeNote(c, x))}`, textContent: '문자' }), h('button', { textContent: '공유', onclick: () => shareText(codeNote(c, x)) }), h('button', { textContent: '없애기', onclick: () => say(live.dropCode(c)) }))));
  const list = Object.entries(orgs).sort((a, b) => b[1].until - a[1].until); const using = list.filter(([, x]) => x.until > t), ended = list.filter(([, x]) => !(x.until > t)), row = ([o, x]) => { const on = x.until > t, acts = h('div', { className: 'acts' }, h('button', { textContent: `${dayName()} ${on ? '늘리기' : '다시 허가'}`, onclick: () => say(live.setUntil(o, Math.max(x.until, Date.now()) + days() * 864e5)) }), h('button', { textContent: '총괄 바꾸기 코드', onclick: () => newCode(() => live.makeCode(x.name, days(), o), x.name) })); if (!on) { const w = h('button', { textContent: '자료 모두 지우기', onclick: () => { if (wipeSure !== o) { wipeSure = o; setTimeout(() => { wipeSure = null; render(); }, 8000); return render(); } wipeSure = null; say(live.wipe(o)); } }); if (wipeSure === o) w.textContent = '한 번 더 누르면 모두 지워요'; acts.append(w); } if (on) acts.append(h('button', { className: 'outOrg', textContent: orgOut === o ? '한 번 더 누르면 내보내요. 총괄과 근무자 화면이 바로 닫혀요' : '내보내기', onclick: () => { pressing = false; if (orgOut !== o) { orgOut = o; setTimeout(() => { if (orgOut === o) { orgOut = null; render(); } }, 7000); return render(); } orgOut = null; say(live.setUntil(o, Date.now() - 1000)); $('oMsg').textContent = `${x.name}을(를) 내보냈어요. 다시 쓰게 하려면 [다시 허가]를 누르세요.`; } })); const left = Math.ceil((x.until - t) / 864e5); return h('div', { className: 'msg' }, h('b', { textContent: x.name }), h('p', { textContent: `총괄 ${x.chiefName ?? ''} ${x.mail ? `(${x.mail})` : ''}${x.biz ? ` · 사업자 ${bizText(x.biz)}` : ''}${x.lock ? ' · 자료 잠김' : ''}` }), h('span', { className: 'when', textContent: on ? `${dayText(x.until)}까지 · ${left <= 1 ? '하루 안에 끝나요' : `${left}일 남음`}` : `${dayText(x.until)}에 끝났어요. 총괄과 근무자가 들어올 수 없고, 자료는 하루 뒤 저절로 지워져요` }), acts); };
  setKids($('orgList'), [h('h3', { textContent: `지금 ON-지기 사용 중인 회사 ${using.length}곳` }), ...(using.length ? using.map(row) : [h('p', { className: 'empty', textContent: '지금 쓰는 회사가 없어요.' })]), ...(ended.length ? [h('h3', { textContent: `기간이 끝났거나 내보낸 회사 ${ended.length}곳` }), ...ended.map(row)] : [])]);
}
$('bossPhone').onchange = async () => { const raw = $('bossPhone').value.trim(), n = phoneText(raw); if (raw && !n) return void ($('oMsg').textContent = '전화번호를 010으로 시작하는 번호로 적어 주세요.'); try { await live.setContact(n ? n.replace(/\D/g, '') : null); $('bossPhone').value = n ?? ''; $('oMsg').textContent = n ? '이 번호로 회사 등록 신청 문자가 와요.' : '번호를 지웠어요.'; } catch (e) { console.warn(e?.code ?? e); $('oMsg').textContent = '저장하지 못했어요. 자물쇠 규칙을 새로 게시해 주세요.'; } };
$('codeForm').onsubmit = e => { e.preventDefault(); const n = $('oName').value.trim(); if (!n) return void ($('oMsg').textContent = '회사 이름을 적어 주세요.'); document.activeElement?.blur(); const who = $('oWho').value.trim(), raw = $('oPhone').value.trim(), phone = phoneText(raw); if (raw && !phone) return void ($('oMsg').textContent = '전화번호를 010으로 시작하는 번호로 적어 주세요.'); const no = $('oBiz').value.trim(), biz = bizNumber(no); if (no && !biz) return void ($('oMsg').textContent = '사업자등록번호 열 자리를 확인해 주세요.'); for (const id of ['oBiz', 'oName', 'oWho', 'oPhone']) $(id).value = ''; newCode(() => live.makeCode(n, Number($('oDays').value), undefined, { ...(biz && { biz }), ...(who && { who }), ...(phone && { phone }) }), n); $('oMsg').scrollIntoView({ block: 'center' }); };
document.addEventListener('visibilitychange', () => { if (rec && document.visibilityState === 'hidden') rec.stop(); if (live && document.visibilityState === 'visible') render(); });
// ---- 개인정보 동의: 등록할 때 직접 체크해야 넘어간다. 신청 시각(live는 requests/at)이 곧 동의한 시각이다 ----
const PRIVACY_FROM = LIVE ? Date.UTC(2026, 11, 24, 11, 0) : 0, okayed = new Set(crew.slice(1).map(w => w.id)); // 이 시각 전에 들어온 사람은 체크 칸이 없었다
const privacyAt = w => w.asked >= PRIVACY_FROM ? w.asked : w.consent >= PRIVACY_FROM ? w.consent : null, stamp = t => `${dayOf(t)} ${clock(t)}`, okKey = id => `onj-ok-${id}`;
const okayedHere = () => { if (!live) return okayed.has(me.id); try { return !!localStorage.getItem(okKey(me.site)); } catch { return false; } }, okayNow = () => { if (!live) return okayed.add(me.id); try { localStorage.setItem(okKey(me.site || site.id), Date.now()); } catch { /* 못 적으면 다음에 다시 묻는다 */ } };
for (const [box, tick] of [['jPrivacy', 'jOk'], ['cPrivacy', 'cOk']]) {
  const row = (a, b) => h('li', {}, h('b', { textContent: a }), ` ${b}`), more = h('details', {}, h('summary', { textContent: '자세히 보기' }), h('ul', {}, row('등록하는 것', '이름, 전화번호, 포지션, 근무 시간. 근무 중에는 위치와 이동 경로, 내가 보낸 메시지·사진·영상'), row('쓰는 곳', '지금 일하는 현장의 배치, 연락, 안전 확인, 업무 일지에만 써요'), row('보는 사람', '이 현장의 총괄과 상황실, 총괄이 지정한 근무자'), h('li', {}, h('b', { textContent: '보관하는 곳과 기간' }), ' ', h('span', { className: 'keepText' })), row('동의하지 않을 권리', '동의하지 않아도 돼요. 다만 이 앱으로는 근무할 수 없으니 총괄에게 다른 방법을 물어보세요. 동의한 뒤에도 총괄에게 말하면 거두고 지울 수 있어요')));
  const input = h('input', { type: 'checkbox', id: tick, onchange: () => { $(box).classList.remove('miss'); $(box).querySelector('.err').textContent = ''; } });
  $(box).append(h('b', { className: 'cardHead', textContent: '개인정보 동의' }), h('label', { className: 'tickRow' }, input, h('span', {}, h('em', { textContent: '필수' }), ' 내 개인정보를 등록하고, 지금 일하는 현장의 업무에 쓰는 것에 동의해요')), more, h('p', { className: 'err', role: 'alert' }));
}
const mustTick = (box, tick) => { if ($(box).hidden || $(tick).checked) return false; $(box).classList.add('miss'); $(box).querySelector('.err').textContent = '동의 칸을 눌러 체크해 주세요.'; $(box).scrollIntoView({ block: 'center' }); return true; };
$('agree').onclick = () => { if (mustTick('cPrivacy', 'cOk')) return; okayNow(); $('cOk').checked = false; if (live) { const t = Date.now(); board.consent(me.id, t); board.start(me.id); render(); return; } const t = Date.now(); board.consent(me.id, t); board.start(me.id); board.move(me.id, { ...at(0, 0), lat: board.post(me.post).lat, lng: board.post(me.post).lng }, t); focusMe(); render(); };
$('rest').onclick = () => { if (live) { me.status === 'rest' ? board.start(me.id) : board.rest(me.id); return render(); } me.status === 'rest' ? (board.start(me.id), board.move(me.id, { lat: board.post(me.post).lat, lng: board.post(me.post).lng }, Date.now())) : board.rest(me.id); render(); };
$('exit').onclick = () => $('bye').showModal(); $('byeNo').onclick = () => $('bye').close();
$('byeYes').onclick = () => { $('bye').close(); if (rec) rec.abort(); stopGuide(); stopVoice(); fixing = atSite = false; board.end(me.id); $('heard').textContent = ''; render(); };
$('again').onclick = () => { if (live && me.status === 'left') { joining = true; fillJoin(); if (!live.card) $('jName').value = me.name; render(); return; } board.withdraw(me.id); render(); };
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { try { audio ??= new AudioContext(); audio.resume?.(); } catch { /* 소리 없이도 쓴다 */ } }, { once: true });
// ---- 글로만 보기 / 음성으로 듣기, 블루투스 버튼(PTT) ----
const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem(`onj-${k}`); localStorage.setItem(`onj-${k}`, v); } catch { return null; } }, side = () => role === 'worker' || role === 'demo' && document.body.dataset.view === 'worker' ? 'worker' : 'owner';
const hears = (who = side()) => (pref(`hear-${who}`) ?? (who === 'worker' ? 'voice' : 'text')) !== 'text', onlyVoice = (who = side()) => pref(`hear-${who}`) === 'only';
/** 상황실: 새로 들어온 말. 도착은 늘 알리고, 나머지는 [음성으로 듣기]일 때 읽어 준다 */
function hearNew(list) {
  const seen = list.filter(m => inScope(board.find(m.worker)?.site)), who = m => { const w = board.find(m.worker); return `${whole || w.site !== site.id ? `${siteOf(w.site).name} ` : ''}${postName(w.post)} ${w.name}`; }, came = seen.filter(m => m.kind === '도착'); if (came.length) { chime(); duoDone(came.map(m => `${who(m)}님이 도착했어요`).join('\n'), 9000); }
  const real = seen.filter(m => m.voice).at(-1); if (real && pref('hear-owner') !== 'text') setTimeout(() => playClip(() => clipFrom(real), real.text, who(real)), 400);
  const say = seen.filter(m => !m.voice && !m.urgent && !/^차량/.test(m.kind) && (m.kind === '도착' || hears('owner'))).slice(-3); if (say.length) setTimeout(() => speakOut(say.map(m => m.kind === '도착' ? `${who(m)}님이 도착했습니다` : `${who(m)}. ${m.text}`).join('. ')), 700);
}
let ptt = null, learning = false, hush = null, downAt = 0; try { ptt = JSON.parse(pref('ptt') ?? 'null'); } catch { ptt = null; }
const pttTalk = () => { if (rec) return rec.stop(); if (side() === 'worker') return micMe(null, true); if (document.body.dataset.view !== 'tower') go('tower'); if (!duo) openDuo('all'); }, keyName = k => ({ MediaPlayPause: '재생 버튼', AudioVolumeUp: '소리 크게 버튼', AudioVolumeDown: '소리 작게 버튼', Enter: '엔터 버튼', ' ': '스페이스 버튼', play: '재생 버튼', pause: '재생 버튼', nexttrack: '다음 곡 버튼', previoustrack: '이전 곡 버튼' })[k] ?? `${k} 버튼`;
function learned(p) { learning = false; ptt = p; pref('ptt', JSON.stringify(p)); mediaKeys(); chime(); drawSound(`${keyName(p.key)}을 말하기 버튼으로 정했어요. 누르고 말해 보세요.`); }
addEventListener('keydown', e => { if (learning) { if (e.key === 'Escape') return; e.preventDefault(); e.stopPropagation(); return learned({ type: 'key', key: e.key, code: e.code }); } if (ptt?.type !== 'key' || e.key !== ptt.key || e.code !== ptt.code || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && !rec) return; e.preventDefault(); if (e.repeat) return; downAt = Date.now(); pttTalk(); }, true);
addEventListener('keyup', e => { if (ptt?.type !== 'key' || e.key !== ptt.key || e.code !== ptt.code || !downAt) return; e.preventDefault(); if (Date.now() - downAt > 500 && rec) rec.stop(); downAt = 0; }, true); // 누르고 있으면 뗄 때 끝난다
/** 이어폰·동글의 재생 버튼은 소리가 나고 있는 화면에만 온다. 그래서 소리 없는 소리를 틀어 둔다 */
function mediaKeys() {
  const on = learning || ptt?.type === 'media', ms = navigator.mediaSession; if (!ms) return; if (!on) { hush?.pause(); for (const a of ['play', 'pause', 'nexttrack', 'previoustrack']) try { ms.setActionHandler(a, null); } catch { /* 없는 버튼 */ } return; }
  if (!hush) { const n = 80000, b = new Uint8Array(44 + n), v = new DataView(b.buffer), t = (o, x) => [...x].forEach((c, i) => { b[o + i] = c.charCodeAt(0); }); t(0, 'RIFF'); v.setUint32(4, 36 + n, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); t(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44); hush = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); hush.loop = true; }
  hush.play().catch(() => {}); try { ms.metadata = new MediaMetadata({ title: 'ON-지기', artist: '버튼을 누르고 말하세요' }); } catch { /* 이름 없이도 된다 */ }
  for (const a of ['play', 'pause', 'nexttrack', 'previoustrack']) try { ms.setActionHandler(a, () => { hush.play().catch(() => {}); ms.playbackState = 'playing'; if (learning) return learned({ type: 'media', key: a === 'pause' ? 'play' : a }); if (ptt?.type === 'media' && (a === 'pause' ? 'play' : a) === ptt.key) pttTalk(); }); } catch { /* 없는 버튼 */ }
}
addEventListener('pointerdown', () => { if (ptt?.type === 'media' && (!hush || hush.paused)) mediaKeys(); }, true);
function drawSound(text = '') {
  const who = side(), v = onlyVoice() ? 'only' : hears() ? 'voice' : 'text', pick = (on, a, b) => { const x = h('button', { type: 'button', className: 'pick', onclick: () => { pref(`hear-${who}`, on); if (on === 'text') stopVoice(); drawSound(); if (on !== 'text') speakOut(on === 'only' ? '이제 음성으로만 알려 드려요.' : '이제 말풍선과 음성을 함께 써요.'); render(); } }, h('b', { textContent: a }), h('small', { textContent: b })); x.setAttribute('aria-pressed', v === on); return x; };
  $('soundBody').replaceChildren(pick('text', '말풍선만', '글로만 떠요. 긴급은 소리도 나요'), pick('voice', '말풍선 + 음성 함께', '말풍선이 뜨고 읽어 주기도 해요. 블루투스 이어폰으로도 들려요'), pick('only', '음성만', '지도에 말풍선 없이 소리로만 들어요. 긴급은 말풍선도 떠요'), h('h3', { textContent: '내가 말할 때 보내는 것' }), ...[['text', '글자 + 휴대폰 목소리', '말이 글자로 바뀌어 말풍선에 뜨고, 받는 휴대폰이 읽어 줘요'], ['voice', '내 진짜 목소리', `내 목소리 그대로 들려요(한 번에 12초까지). 휴대폰에서는 말풍선에 내용 대신 “${VOICE_TEXT}”가 떠요. ${who === 'worker' ? '같은 행사장 근무자 모두에게 들려요. ' : ''}“긴급 해제”나 “입차 완료”는 알아듣지 못하니 단추나 on AI를 쓰세요`]].map(([k, a, b]) => { const x = h('button', { type: 'button', className: 'pick', disabled: k === 'voice' && !canRecord(), onclick: () => { pref(`send-${who}`, k); drawSound(k === 'voice' ? '이제 내 목소리 그대로 보내요.' : '이제 글자로 바꿔 보내요.'); } }, h('b', { textContent: a }), h('small', { textContent: b })); x.setAttribute('aria-pressed', ((pref(`send-${who}`) ?? 'text') === k)); return x; }), h('h3', { textContent: '버튼을 누를 때만 말하기' }), h('p', { className: 'hint', textContent: '휴대폰 설정에서 블루투스 이어폰이나 무전기 동글(PTT)을 먼저 연결하세요. 평소 대화는 들어가지 않고, 정한 버튼을 누를 때만 말이 올라가고, 근무자가 누르면 같은 행사장 근무자 모두에게 이름과 말이 들려요.' }),
    h('p', { className: 'now', role: 'status', textContent: text || (learning ? '지금 쓸 버튼을 한 번 눌러 주세요…' : ptt ? `지금 쓰는 버튼: ${keyName(ptt.key)}` : '아직 정한 버튼이 없어요') }), h('button', { type: 'button', className: 'main', textContent: learning ? '그만두기' : '버튼 정하기', onclick: () => { learning = !learning; mediaKeys(); drawSound(); } }), ...(ptt && !learning ? [h('button', { type: 'button', className: 'plain', textContent: '버튼 지우기', onclick: () => { ptt = null; pref('ptt', 'null'); mediaKeys(); drawSound('버튼을 지웠어요'); } })] : []), h('p', { className: 'hint', textContent: '화면이 켜져 있고 이 앱이 앞에 있을 때만 돼요. 동글에 따라 웹에서는 버튼이 안 잡히는 것도 있어요.' }));
}
for (const id of ['soundOpen', 'soundTop']) $(id).onclick = () => { learning = false; drawSound(); $('sound').showModal(); }; $('soundShut').onclick = () => { learning = false; mediaKeys(); $('sound').close(); };
// ---- 물어보기 ----
const chats = []; let fest = { id: null, x: null };
/** 지금 지도에 실려 있는 가게·화장실 가운데 가까운 것 */
const nearPlaces = (m, from) => kind => { try { const own = S.places.filter(p => ({ toilets: /화장실/, parking: /주차/, health: /약국|병원|의무/, convenience: /편의점/, food: /식당|푸드|먹거리/, cafe: /카페/, bank: /은행|현금/ })[kind]?.test(p.name)).map(p => ({ ...p, meters: distance(from, p) })); return [...own, ...nearby(m.querySourceFeatures('openmaptiles', { sourceLayer: 'poi' }), from, kind, 5)].filter(p => p.meters < 5000).sort((x, y) => x.meters - y.meters); } catch { return []; } };
function askAbout(q) {
  const w = side() === 'worker', x = w ? siteOf(me.site) : site, said = q.trim().slice(0, 200), text = resume(said, chats, S.workers.filter(p => p.site === x.id).map(p => p.name)); if (!text) return; const early = beforeAnswer(said, text, w, x); if (early) return early === true ? undefined : reply(said, early, w); const posts = S.posts.filter(p => p.site === x.id), people = S.workers.filter(p => p.site === x.id && p !== me && !['waiting', 'refused', 'blocked', 'left'].includes(p.status)), all = w ? people : [...people, ...(me.site === x.id && me.id && !live && !people.includes(me) ? [me] : [])];
  const cmd = command(text, { role: w ? 'worker' : 'owner', site: x, sites: S.sites, posts, workers: all, soon: S.roster.filter(e => e.site === x.id && !e.used).map(e => e.name), cars: w ? myCars() : carsOf(x.id) }); let a = null; if (cmd) try { a = obey(cmd, text); } catch (e) { console.warn(e); a = { text: '하지 못했어요. 화면의 단추로 해 주세요.' }; }
  if (!cmd && /날씨|기온|몇도|비(가)?(와|올|오|온)|눈(이)?(와|올|오|온)|우산|바람.{0,3}(불|세)/.test(text.replace(/\s/g, '')) && !/어떻게|피해|많이오면/.test(text.replace(/\s/g, ''))) return void askWeather(text, w, x);
  const pos = w ? me.pos : boss?.pos ?? x.center ?? spotOf(x) ?? null, map = w ? M.map : T.map; if (!a && HOW.test(text)) a = howTo(text, { sure: 1.3 }); a ??= answer(text, { role: w ? 'worker' : 'owner', site: x, posts, places: S.places.filter(p => p.site === x.id), me: w ? me : null, post: w ? board.post(me.post) : null, workers: w ? [] : all.map(p => { const mine = S.log.filter(m => m.worker === p.id); return { ...p, info: { awake: awakeNow(p), came: cameToday(p), hot: board.urgentsOf(p.id).at(-1)?.text, last: mine.findLast(m => m.from === 'worker' && !['도착', '해제'].includes(m.kind))?.text, told: mine.findLast(m => m.from === 'tower')?.text } }; }), pos, faq: x.faq, cars: w ? (S.cars ?? []).filter(c => c.post === me.post) : carsOf(x.id), docs: (S.docs ?? []).filter(d => d.site === x.id && (d.open || !w)), briefs: board.briefs(x.id, Date.now()), notices: w ? board.noticesFor(me.id) : S.notices.filter(n => n.site === x.id), shifts: w ? (S.shifts ?? []).filter(g => (g.site ?? x.id) === x.id) : shiftsHere(x.id), near: pos && x.kind !== 'indoor' ? nearPlaces(map, pos) : null, vacant: p => live && w ? !!p.vacant : onPost(p).empty, fest: fest.id === x.id ? fest.x : null }) ?? (HOW.test(text) ? howTo(text) : null); if (a && !a.how && !a.acts && !a.sos && HOW.test(text)) a = { ...a, text: steps(a.text), slow: true };
  if (a?.shut) { $('helper').close(); chats.push({ q: said, a, w, at: Date.now() }); saveChats(); if (a.text) (w ? told : duoDone)(a.text, 12000); sayAI(a); return render(); }
  if (!a) return void askWiki(said, text, w);
  reply(said, a, w);
}
/** 앱에 답이 없으면 상식은 위키백과에서, 아니면 비슷한 기능을 알려 준다. 사람 이름이 든 물음은 밖으로 보내지 않는다 */
async function askWiki(q, text, w) {
  const word = S.workers.some(p => p.name && text.replace(/\s/g, '').includes(p.name.replace(/\s/g, ''))) ? null : topic(text); if (word) { chats.push({ q, a: { text: '찾아보고 있어요' }, w, at: Date.now() }); drawChat(); let got = null, bad = false; try { got = await lookUp(word); } catch (e) { console.warn('wiki', e?.message ?? e); bad = true; } chats.pop(); if (got) return reply(q, { text: `${got.text}\n(위키백과 “${got.title}”)`, link: got.link, slow: true }, w); if (bad) return reply(q, { text: '지금은 찾아보지 못했어요. 인터넷을 확인하고 다시 물어봐 주세요.' }, w); }
  const near = findHelp(text).slice(0, 3); reply(q, near.length ? { text: `그건 정확히 모르겠어요. 혹시 이걸 물으셨나요?\n${near.map((x, i) => `${i + 1}. ${x.name}`).join('\n')}\n번호를 말하면 알려 드릴게요!`, cheer: true, listed: near.map(x => `${x.name} 어떻게 해?`) } : null, w);
}
const aiSpeaks = () => pref('ai-voice') !== 'off';
/** on AI의 말: 평소에는 밝고 신나게, 위급한 답은 차분하게 */
let byVoice = false, ear = null, lastSaid = ''; const handsFree = () => pref('ai-hands') !== 'off', deaf = () => { ear?.stop(); ear = null; };
function sayAI(a) {
  deaf(); if (!aiSpeaks() || !a?.text || !window.speechSynthesis) return; stopVoice(); const calmly = a.sos || /119|112|긴급/.test(a.text), text = a.text.replace(/[①-⑳]/g, ' ').replace(/^(\d)\.\s/gm, '$1번. ').replace(/\[([^\]]+)\]/g, '$1').replace(/[“”]/g, '').replace(/\((?:노르웨이 기상청 예보|위키백과[^)]*)\)/, '').slice(0, 600); lastSaid = text;
  const u = Object.assign(new SpeechSynthesisUtterance(calmly || a.cheer || a.slow ? text : `${['네!', '좋아요!', '알려 드릴게요!'][chats.length % 3]} ${text}`), { lang: 'ko-KR', rate: calmly ? 1 : a.slow ? .95 : 1.14, pitch: calmly ? 1 : a.slow ? 1.2 : 1.35 });
  const talk = byVoice && handsFree() && Rec; if (talk) { const again = () => { deaf(); if ($('helper').open && !rec) $('askMic').click(); }; u.onend = () => { if (lastSaid === text && byVoice) again(); }; watchVoice(() => { if (lastSaid !== text) return; u.onend = null; stopVoice(); again(); }).then(x => { if (lastSaid === text && speechSynthesis.speaking) ear = x; else x.stop(); }); } speechSynthesis.speak(u);
}
const chatKey = () => `onj-chat-${side()}-${live ? live.uid ?? live.org?.name ?? '' : 'demo'}`; let chatFrom = null;
/** 나눈 이야기는 이 휴대폰에만 남는다(200개까지). 앱을 껐다 켜도 이어진다 */
function loadChats() { const k = chatKey(); if (chatFrom === k) return; chatFrom = k; chats.length = 0; if (!live) return; try { chats.push(...JSON.parse(localStorage.getItem(k) ?? '[]')); } catch { /* 처음부터 */ } }
function saveChats() { if (!live) return; try { localStorage.setItem(chatKey(), JSON.stringify(chats.slice(-200).map(({ q, a, w, at }) => ({ q, a: a && { text: a.text, link: a.link, topic: a.topic, listed: a.listed, recalled: a.recalled }, w, at })))); } catch { /* 자리가 없으면 이번만 기억한다 */ } }
function reply(q, a, w) { chats.push({ q, a, w, at: Date.now() }); if (chats.length > 200) chats.shift(); saveChats(); drawChat(); sayAI(a); }
/** 사용법이나 행사장 물음보다 먼저 볼 것: 다시 묻기, 기억, 일정, 통역. true면 이미 처리했다 */
function beforeAnswer(said, text, w, x) {
  const t = Date.now(); if (isAgain(said)) { const last = chats.filter(c => c.a?.text).at(-1); return last ? { text: last.a.text, slow: true, topic: last.a.topic } : { text: '아직 답한 것이 없어요. 무엇이든 물어보세요!', cheer: true }; }
  if (isRecall(said)) return recall(said, chats, t);
  if (/(이|저|그|앞에|옆)\s*(에\s*있는\s*)?(사람|분|손님|외국인|관람객)(이|가|은|는|의)?.{0,12}(무슨\s*말|뭐라|뭐래|하는\s*말|말하는\s*거|말이\s*뭐)|무슨\s*말(을|인지)?.{0,6}(하는|모르)/.test(said) && !S.workers.some(p => p.name && said.includes(p.name))) { $('helper').close(); openInterp(langIn(said)); $('iNote').textContent = `${langOf(lang)[1]}로 듣고 있어요. 다른 나라 말이면 위에서 바꾸세요.`; hearLang(lang); return true; }
  if (/통역|번역/.test(text) && !HOW.test(text)) { $('helper').close(); openInterp(langIn(text), /사진|글자|간판|메뉴/.test(text)); return true; }
  if (w) {
    if (isPlanDrop(text)) { const list = myPlans(), key = text.replace(/\s|일정|스케줄|알림|취소|지워|삭제|빼|해?줘|을|를/g, ''), hit = /모두|전부|다/.test(key) ? list : list.filter(p => key && `${p.text}${hmText(p.at, t)}`.replace(/\s/g, '').includes(key)); if (!hit.length) return { text: list.length ? `어느 일정인지 못 찾았어요. 지금 일정은 이래요.\n${list.map(p => planLine(p, t)).join('\n')}` : '저장한 일정이 없어요.' }; for (const p of hit) dropPlan(p); return { text: `일정을 지웠어요: ${hit.map(p => planLine(p, t)).join(', ')}` }; }
    const got = parsePlans(text, t); if (got.length) { if (!working()) return { text: '근무를 시작한 뒤에 일정을 넣을 수 있어요.' }; for (const p of got) addPlan(p); return { text: `일정을 저장했어요!\n${got.map(p => planLine(p, t)).join('\n')}\n30분 전과 5분 전에 알려 드릴게요. 앱을 켜 두세요!`, cheer: true }; }
    if (isPlanAsk(text)) return { text: myDay(t), cheer: true };
  } else if (isPlanAsk(text)) { const n = text.replace(/\s/g, ''), who = S.workers.filter(p => p.site === x.id && p.status !== 'left' && n.includes(p.name.replace(/\s/g, ''))).sort((a, b) => b.name.length - a.name.length)[0], list = plansOf(S.log, who?.id ?? null).filter(p => p.at > t - 36e5 && board.find(p.worker)?.site === x.id); return { text: list.length ? `${who ? `${who.name}님의` : '근무자들의'} 일정이에요.\n${list.slice(0, 20).map(p => `${who ? '' : `${board.find(p.worker).name}: `}${planLine(p, t)}`).join('\n')}` : `${who ? `${who.name}님이` : '근무자가'} 저장한 일정이 없어요. 근무자가 on AI에게 “3시에 무대 점검 알려줘”라고 하면 여기서도 보여요.` }; }
  return null;
}
// ---- 근무자 일정과 알림 ----
const planKey = () => `onj-plan-${me.site}-${me.id}`, rang = new Set(); let planCache = null;
function myPlans() { if (!live) return plansOf(S.log, me.id).filter(p => p.at > Date.now() - 36e5); if (planCache?.k !== planKey()) { let l = []; try { l = JSON.parse(localStorage.getItem(planKey()) ?? '[]'); } catch { l = []; } planCache = { k: planKey(), l }; } return planCache.l.filter(p => p.at > Date.now() - 36e5).sort((a, b) => a.at - b.at); }
const keepPlans = l => { planCache = { k: planKey(), l }; try { localStorage.setItem(planKey(), JSON.stringify(l)); } catch { /* 이번 화면에서만 */ } };
function addPlan(p) { const t = Date.now(), m = board.signal(me.id, '일정', `${hmText(p.at, t)} · ${p.text}`, t, String(p.at)); if (!m) return; fade(me); if (live) keepPlans([...myPlans(), { id: m.id, at: p.at, text: p.text, made: t }]); render(); }
function dropPlan(p) { board.signal(me.id, '일정취소', `일정 취소: ${p.text}`, Date.now(), p.id); fade(me); if (live) keepPlans(myPlans().filter(x => x.id !== p.id)); render(); }
/** 비서처럼 오늘 할 일을 한 번에 */
function myDay(t) { const x = siteOf(me.site), p = board.post(me.post), start = p?.start || x.start, g = (S.shifts ?? []).find(y => turnOf(y, me.name, t)), list = onDay(myPlans(), t), later = myPlans().filter(y => !list.includes(y)); return [`${me.name}님, 오늘 일정이에요!`, p ? `자리: ${p.name}` : '', start ? `근무 시작: ${start}` : '', g ? turnText(g, me.name, t, id => board.post(id)?.name ?? '포지션', true) : '', list.length ? list.map(y => planLine(y, t)).join('\n') : '따로 저장한 일정은 없어요. “3시에 무대 점검 알려줘”처럼 말하면 챙겨 드릴게요!', later.length ? `다음: ${later.map(y => planLine(y, t)).join(', ')}` : ''].filter(Boolean).join('\n'); }
let planShown = []; function planTick(t) {
  if (side() === 'worker') { if (me.id && working()) for (const p of duePlans(myPlans(), t, rang)) { planShown = [...planShown.filter(x => x.id !== p.id), { ...p, until: t + 36e4 }]; ring(); navigator.vibrate?.([200, 100, 200]); setTimeout(() => speakOut(`${me.name}님, ${p.min}분 전 알림이에요. ${hmText(p.at, t)} ${p.text}.`), 700); } }
  else for (const p of duePlans(plansOf(S.log).filter(p => inScope(board.find(p.worker)?.site) && board.find(p.worker)?.status !== 'left'), t, rang)) { const w = board.find(p.worker); planShown = [...planShown.filter(x => x.id !== p.id), { ...p, until: t + 36e4, who: `${postName(w.post)} ${w.name}` }]; chime(); if (hears('owner')) setTimeout(() => speakOut(`${w.name}님의 일정 ${p.min}분 전입니다. ${p.text}`), 700); }
  planShown = planShown.filter(p => p.until > t && p.at > t - 6e4); const mine = planShown.filter(p => (side() === 'worker') === !p.who), box = $(side() === 'worker' ? 'planCard' : 'planTower'); box.hidden = !mine.length; setKids(box, mine.map(p => h('div', {}, h('p', {}, h('b', { textContent: p.who ? `${p.who} 근무자 일정 알림` : `${p.min}분 전 알림` }), ` ${p.who ? `“${hmText(p.at, t)} ${p.text}” ${p.min}분 전 알림이 발생되었습니다` : `${hmText(p.at, t)} ${p.text}`}`), h('button', { type: 'button', textContent: '확인', onclick: () => { planShown = planShown.filter(x => x !== p); pressing = false; stopVoice(); box._sig = ''; render(); } }))));
}
// ---- 통역·번역 ----
let lang = 'en', turnBack = false, lines = [], ready = {};
function openInterp(code = null, photo = false) { lang = code ?? pref('lang') ?? 'en'; $('iLang').value = lang; stopVoice(); drawInterp(); if (!$('interp').open) $('interp').showModal(); checkLang(); if (photo) $('iNote').textContent = '[사진 번역]을 눌러 찍은 뒤, 파파고나 구글 번역을 고르세요.'; }
async function checkLang() { const l = lang; ready = { to: await able('ko', l), back: await able(l, 'ko') }; if (l !== lang) return; $('iNote').textContent = ready.to === 'no' ? '이 휴대폰의 크롬은 아직 안에서 번역하지 못해요. 담아 둔 현장 회화로 답하고, 없는 말은 구글 번역으로 열어 드려요. 크롬을 새로 고치면 될 수 있어요.' : ready.to === 'load' || ready.back === 'load' ? '처음 한 번은 언어 파일을 내려받아요. 와이파이에서 해 주세요.' : '이 휴대폰 안에서 바로 번역해요. 말이 밖으로 나가지 않아요.'; }
function drawInterp() { const L = langOf(lang); $('iThem').querySelector('b').textContent = `${L[3]}`; $('iThem').querySelector('small').textContent = `${L[1]}로 말하기`; setKids($('iLines'), lines.length ? lines.slice(-12).map(x => h('div', { className: `dia${x.from === 'ko' ? '' : ' mine'}` }, h('small', { textContent: x.src }), h('p', { textContent: x.out ?? '번역하고 있어요', lang: x.to }), x.link ? h('a', { href: x.link, target: '_blank', rel: 'noopener', textContent: '구글 번역으로 열기' }) : x.out ? h('button', { type: 'button', textContent: '▶ 다시 듣기', onclick: () => sayLang(x.out, x.to) }) : '')) : [h('p', { className: 'hint', textContent: '아래 단추를 누르고 말하세요. 번역한 말을 소리로 들려줘요.' })]); $('iLines').scrollTop = 1e6; setKids($('iPhrases'), PHRASES.map(p => h('button', { type: 'button', textContent: p[0], onclick: () => interpret(p[0], 'ko') }))); }
const sayLang = (text, code, then = null) => { stopVoice(); const u = Object.assign(new SpeechSynthesisUtterance(text), { lang: langOf(code)[2], rate: .95 }); if (then) u.onend = then; speechSynthesis.speak(u); };
async function interpret(src, from) {
  const text = src.trim().slice(0, 500); if (!text) return; const to = from === 'ko' ? lang : 'ko', x = { src: text, from, to, out: null }; lines.push(x); if (lines.length > 40) lines.shift(); drawInterp(); const own = phrase(text, from, to);
  if (own?.sure) x.out = own.text; else { const can = await able(from, to); if (can !== 'no') try { x.out = await translate(text, from, to, p => { $('iNote').textContent = `언어 파일을 받고 있어요 ${Math.round(p * 100)}%`; }); } catch (e) { console.warn('translate', e?.name ?? e); } if (!x.out && own) { x.out = own.text; x.src = `${text} → “${own.from}”`; } if (!x.out) { x.out = '이 말은 휴대폰 안에서 번역하지 못했어요.'; x.link = webLink(text, from, to); drawInterp(); return; } }
  drawInterp(); sayLang(x.out, to, turnBack ? () => { if ($('interp').open && turnBack) hearLang(from === 'ko' ? lang : 'ko'); } : null);
}
const warm = code => { const [f, t] = code === 'ko' ? ['ko', lang] : [lang, 'ko'], st = code === 'ko' ? ready.to : ready.back; if (st === 'load' || st === 'yes') try { prepare(f, t, p => { $('iNote').textContent = p < 1 ? `언어 파일을 받고 있어요 ${Math.round(p * 100)}%` : '준비됐어요. 말해 주세요.'; }); } catch { /* 번역할 때 다시 해 본다 */ } };
function hearLang(code) { warm(code); const b = $(code === 'ko' ? 'iMe' : 'iThem'); if (rec) return rec.stop(); stopVoice(); listen(b, t => { $('iText').value = t; }, t => { $('iText').value = ''; if (t === null) return void ($('iNote').textContent = '마이크를 쓸 수 없어요. 글로 적어 주세요.'); if (t.trim()) interpret(t, code); }, langOf(code)[2]); }
$('iLang').replaceChildren(...LANGS.map(l => new Option(`${l[1]} · ${l[3]}`, l[0]))); $('iLang').onchange = e => { lang = e.target.value; pref('lang', lang); e.target.blur(); drawInterp(); checkLang(); }; $('iMe').onclick = () => hearLang('ko'); $('iThem').onclick = () => hearLang(lang); $('iForm').onsubmit = e => { e.preventDefault(); const t = $('iText').value; $('iText').value = ''; const c = /[가-힣]/.test(t) ? 'ko' : lang; warm(c); interpret(t, c); }; $('iTurn').onchange = e => { turnBack = e.target.checked; }; $('iShut').onclick = () => { turnBack = false; $('iTurn').checked = false; if (rec) rec.dropped = true, rec.stop(); stopVoice(); $('interp').close(); };
$('iShot').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { if (navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f] }); } catch (x) { if (x.name === 'AbortError') return; } $('iNote').replaceChildren('이 휴대폰에서는 사진을 바로 넘길 수 없어요. ', h('a', { href: 'https://translate.google.com/?op=images', target: '_blank', rel: 'noopener', textContent: '구글 사진 번역 열기' })); };
/** 날씨를 가져와 답한다. 세 시간 안에는 받아 둔 것을 쓴다 */
async function askWeather(q, w, x) {
  const at = x.center ?? spotOf(x) /* 사람의 위치는 보내지 않는다 */, t = Date.now(), when = /모레/.test(q) ? 2 : /내일/.test(q) ? 1 : 0; if (at?.lat == null) return reply(q, { text: '행사장 위치를 몰라서 날씨를 볼 수 없어요. 포지션을 하나 넣어 주세요!' }, w); const key = `onj-sky-${at.lat.toFixed(2)},${at.lng.toFixed(2)}`; let got = null; try { got = JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { got = null; }
  if (!(t - got?.at < 108e5)) { chats.push({ q, a: { text: '날씨를 보고 있어요' }, w, at: Date.now() }); drawChat(); try { const r = await fetch(weatherUrl(at), { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(r.status); const j = await r.json(); got = { at: t, j: { properties: { timeseries: j.properties.timeseries.slice(0, 70) } } }; try { for (const k of Object.keys(localStorage)) if (k.startsWith('onj-sky-')) localStorage.removeItem(k); localStorage.setItem(key, JSON.stringify(got)); } catch { /* 다음에 다시 받는다 */ } } catch (e) { console.warn('weather', e?.message ?? e); } chats.pop(); }
  const text = got && weatherText(got.j, when, t, x.name); reply(q, text ? { text: `${text}\n(노르웨이 기상청 예보)`, cheer: true } : { text: '지금은 날씨를 가져오지 못했어요. 인터넷을 확인하고 조금 뒤 다시 물어봐 주세요. 기상청 131번으로도 들을 수 있어요.' }, w);
}
/** 말로 시킨 일을 한다. shut: 지도를 봐야 하므로 묻는 칸을 닫는다. acts: 한 번 더 확인하는 단추 */
function obey(c, text) {
  const t = Date.now(), shut = text => ({ text, shut: true }), look = p => { if (p?.lat != null && site.kind !== 'indoor') T.map.easeTo({ center: ll(p), zoom: 17.5 }); };
  if (c.do === 'hear') { pref(`hear-${side()}`, c.only ? 'only' : c.on ? 'voice' : 'text'); if (!c.on) stopVoice(); return { text: c.only ? '이제 음성으로만 알려 드려요. 긴급은 말풍선도 떠요.' : c.on ? '이제 말풍선과 음성을 함께 써요.' : '이제 글로만 보여 드려요. 긴급은 소리도 나요.' }; }
  if (c.do === 'solid' || c.do === 'names') { document.querySelector(`#${side() === 'worker' ? 'worker' : 'tower'} .kinds [data-kind=${c.do === 'names' ? 'names' : c.on ? 'solid' : 'flat'}]`)?.dispatchEvent(new Event('click', { bubbles: true })); if (c.do === 'names' && names !== c.on) { names = c.on; T.look(); M.look(); } return shut(c.do === 'names' ? `장소 이름을 ${c.on ? '켰어요' : '껐어요'}` : `${c.on ? '3D' : '일반'} 지도로 바꿨어요`); }
  if (c.do === 'open' && c.what === 'guide') return { text: '이용 방법을 모두 모아 두었어요. 아래 [이용 방법 모두 보기]를 누르세요.' };
  if (c.do === 'brief') { if (c.text) { addBrief(c.text); return { text: `금일 전파사항에 올렸어요: “${c.text}”` }; } $('helper').close(); openToday(); return shut(''); }
  if (c.do === 'carIn') { for (const x of c.cars) carIn(x); return shut(`${c.cars.map(x => x.plate).join(', ')} 들어온 것으로 지웠어요.`); }
  if (side() === 'worker') {
    if (c.do === 'solve') return calm() ? shut('긴급을 해제했어요. 상황실에 알렸어요') : { text: '지금 풀 긴급이 없어요.' };
    if (!me.consent || ['done', 'left'].includes(me.status)) return { text: '먼저 [동의하고 근무 시작]을 눌러 주세요.' };
    if (c.do === 'here') { if (!c.name) return { text: '무슨 이름으로 등록할까요? “지금 있는 내 위치를 정문으로 등록해 줘”처럼 말해 주세요.' }; if (!me.pos) return { text: '아직 내 위치를 못 찾았어요. 조금 뒤 다시 말해 주세요.' }; const was = me.post, wasSpot = board.post(was); naming = c.place ? 'place' : 'post'; saveSpot(c.name, me.pos); return shut(c.place ? `지금 있는 곳에 “${c.name}” 이름을 넣었어요.` : `지금 있는 곳을 내 포지션 “${c.name}”(으)로 등록했어요.${wasSpot ? ` 전에는 ${wasSpot.name}이었어요.` : ''}`); }
    if (c.do === 'sos') return { text: '긴급을 보낼까요? 아래를 누르면 바로 상황실에 사이렌이 울려요. 다쳤거나 불이 났으면 119에도 전화하세요.', acts: [['긴급 보내기', () => $('danger').click()]] };
    if (c.do === 'say') { send(c.text); return shut(`상황실에 보냈어요: “${c.text}”`); } if (c.do === 'radio') { const say = c.who ? `${c.who}님, ${c.text}` : `모두, ${c.text}`; send(say, false, true); return shut(`모두에게 보냈어요: “${say}”`); }
    if (c.do === 'photo') return { text: '무엇을 보낼까요?', acts: [['사진 찍기', () => $('camPhoto').click()], ['영상 찍기', () => $('camVideo').click()], ['앨범에서', () => $('shot').click()]] }; if (c.do === 'cast') { if (!c.on) { stopCast(); return shut('실시간 영상을 껐어요'); } return { text: '실시간 영상을 켤까요? 주변 사람의 얼굴과 말소리도 함께 나가요.', acts: [['실시간 영상 켜기', () => startCast()]] }; }
    if (c.do === 'rest') { if ((me.status === 'rest') !== c.on) $('rest').click(); return shut(c.on ? '쉬는 중이에요. 위치를 껐어요.' : '다시 근무를 시작했어요.'); } if (c.do === 'leave') return { text: '근무를 끝내고 나갈까요?', acts: [['나가기', () => $('exit').click()]] };
    if (c.do === 'fullMap') { if (!board.canSeeAll(me.id)) return { text: '총괄이 허락한 사람만 전체 맵을 볼 수 있어요. 상황실에 말해 주세요.' }; if (seeAll !== c.on) $('allMap').click(); return shut(c.on ? '전체 맵이에요' : '내 위치만 보여요'); } if (c.do === 'mySite') { showSite(true); return shut('내가 근무할 행사장이에요'); }
    if (c.do === 'noWay') { stopGuide(); return shut('길 안내를 지웠어요'); } if (c.do === 'way') { send(c.text); return shut(''); } return null;
  }
  if (c.do === 'solve') { const n = c.who ? board.urgentsOf(c.who.id).length ? (solve(board.urgentsOf(c.who.id)[0]), 1) : 0 : solveSaid(); return n ? shut(`긴급 ${n}건을 해제했어요. 출동한 순찰에게도 알렸어요.`) : { text: '지금 울리는 긴급이 없어요.' }; }
  if (c.do === 'here') { if (!c.name) return { text: '무슨 이름으로 등록할까요? “지금 있는 내 위치를 정문으로 등록해 줘”처럼 말해 주세요.' }; if (!boss) { if (!live) { const q = T.map.getCenter(); return hereAt(c, { lat: q.lat, lng: q.lng }, '연습이라 지도 한가운데에 '); } return { text: '아직 내 위치를 못 찾았어요. 위치를 허용했는지 보고 다시 말해 주세요.' }; } return hereAt(c, boss.pos, '지금 있는 곳에 '); }
  if (c.do === 'carDrop') { const gone = carsOf(site.id).filter(x => !x.in && c.plates.some(p => last4(p) === last4(x.plate))); S.cars = S.cars.filter(x => !gone.includes(x)); S.rev++; return { text: gone.length ? `${gone.map(x => x.plate).join(', ')} 번호를 뺐어요.` : '그 번호는 목록에 없어요.' }; }
  if (c.do === 'cars') { const put = list => addCars(c.plates, list, c.label), spots = c.posts.length ? c.posts : herePosts(site.id).filter(p => /주차|차량|게이트/.test(p.name)); if (c.posts.length || spots.length === 1) return { text: put(spots) }; return { text: `${c.plates.join(', ')} 차량 ${c.plates.length}대를 어디에 띄울까요?`, acts: (spots.length ? spots : herePosts(site.id)).slice(0, 8).map(p => [p.name, () => duoDone(put([p]), 9000)]) }; }
  if (c.do === 'post') { $('helper').close(); if (c.name && herePosts(site.id).some(p => same2(p.name, c.name))) return { text: `“${c.name}” 포지션은 이미 있어요.` }; if (!c.name) { $('pinAdd').click(); return shut('포지션을 넣을 자리를 지도에서 누르세요.'); } placing = { name: c.name }; if (small()) openPanel(false); return shut(`지도에서 “${c.name}” 자리를 누르세요.`); }
  if (c.do === 'seePost') { look(c.post); openPost(c.post); return shut(''); }
  if (c.do === 'goSite') { stepIn(c.site); if (whole || site !== c.site) setSite(c.site); if (small()) openPanel(false); return shut(`${c.site.name}(으)로 왔어요`); }
  if (c.do === 'newSite') { if (mayMake()) return { text: mayMake().error }; $('find').hidden = false; closePin(); openSites(false); if (small()) openPanel(false); if (c.q) { $('findText').value = c.q; setTimeout(() => $('findForm').requestSubmit(), 50); return shut(`“${c.q}”을(를) 찾고 있어요. 아래 목록에서 맞는 곳을 누르면 등록돼요.`); } setTimeout(() => $('findText').focus(), 50); return shut('등록할 행사장 이름을 적거나 [말하기]를 누르세요.'); }
  if (c.do === 'renameSite') { const was = site.name, r = board.renameSite(site.id, c.name); return r.error ? { text: r.error } : { text: `행사장 이름을 “${was}”에서 “${c.name}”(으)로 바꿨어요.`, acts: [['되돌리기', () => { board.renameSite(site.id, was); }]] }; }
  if (c.do === 'renamePost') { const was = c.post.name, r = board.renamePost(c.post.id, c.name); return r.error ? { text: r.error } : { text: `포지션 “${was}”을(를) “${c.name}”(으)로 바꿨어요.`, acts: [['되돌리기', () => { board.renamePost(c.post.id, was); }]] }; }
  if (c.do === 'start') { board.setStart(site.id, c.post?.id ?? null, c.hm); return { text: `${c.post ? c.post.name : '전체'} 근무 시작을 ${timeText(c.hm)}로 정했어요. 5분 전까지 안 온 사람을 알려 드려요.` }; }
  if (c.do === 'crew') { if (!live && !herePosts(site.id).length) return { text: '먼저 포지션을 하나 넣어 주세요. [+ 포지션]을 누르세요.' }; tab = 'gate'; openPanel(true); render(); $('fName').value = c.name; $('fPhone').value = c.phone; if (c.post) $('fPost').value = c.post.id; $('add').scrollIntoView(); return shut(c.name ? `${c.name}님을 적어 두었어요. 맞으면 [등록하고 링크 만들기]를 누르세요.` : '이름과 전화번호를 적고 등록하세요.'); }
  if (c.do === 'all') { const n = sendNotice(c.text, 'all'); return shut(`전체 ${board.readers(n).all.length}명에게 보냈어요: “${n.text}”`); } if (c.do === 'record') { const r = board.record(site.id, formal(c.text), c.text, isSpecial(c.text), t); return { text: `일지에 적었어요: “${r.text}”` }; }
  if (c.do === 'tell' || c.do === 'move') { const w = c.who, say = c.do === 'move' ? `${toward(c.post.id)} 이동해 주세요` : c.text; if (['placed', 'moving'].includes(w.status)) callWorker(w, say); else if (!board.leave(w.id, say, t)) return { text: `${w.name}님은 아직 들어오지 않아서 보낼 수 없어요.` }; return { text: `${w.name}님에게만 보냈어요: “${say}”${awakeNow(w) ? '' : ' 지금은 앱이 꺼져 있어서, 열면 보여요.'}` }; }
  if (c.do === 'talk' || c.do === 'see') { $('helper').close(); openTalk(c.who, c.do === 'talk'); return shut(''); } if (c.do === 'viewer') { board.setViewer(c.who.id, c.on); return { text: `${c.who.name}님에게 전체 맵을 ${c.on ? '보여 줘요. 끌 때까지 그대로예요.' : '껐어요.'}` }; }
  if (c.do === 'out' || c.do === 'drop') { const w = c.who; return { text: c.do === 'out' ? `${w.name}님을 내보낼까요? 근무가 끝나고 기록은 남아요.` : `${w.name}님의 이름, 전화번호, 메시지, 사진을 모두 지울까요? 되돌릴 수 없어요.`, acts: [[c.do === 'out' ? '내보내기' : '모두 지우기', () => { if (c.do === 'drop') return void removeWorker(w); walks.delete(w.id); rescue.delete(w.id); if (w === me) stopGuide(); board.checkout(w.id); S.rev++; duoDone(`${w.name}님을 내보냈어요.`); }]] }; }
  if (c.do === 'whole') { seeWhole(); return shut('모든 행사장을 보고 있어요'); }
  if (c.do === 'shift') { fillShift(c); tab = 'place'; openPanel(true); render(); $('shiftBox').scrollIntoView(); const b = beat({ ...c, work: c.work ?? 60 }); return shut(b.error ? `교대표를 열었어요. ${b.error}` : '교대표를 채워 두었어요. 맞으면 [교대 시작]을 누르세요.'); }
  if (c.do === 'report') { const x = c.site ?? site, d = workDay(t), j = report(board, x.id, d); if (!j.head) return { text: `${x.name}에는 오늘 적을 일이 아직 없어요.` }; return { text: `${x.name} 오늘 업무 일지를 정리했어요.\n${j.head}\n\n특이사항\n${j.special}`, acts: [['일지 열기', () => { go('journal'); openDay(x.id, d); }]] }; }
  if (c.do === 'diary') { const n = text.replace(/\s/g, ''), old = c.who ?? S.workers.filter(w => inScope(w.site) && w.name && n.includes(w.name.replace(/\s/g, ''))).sort((a, b) => b.name.length - a.name.length)[0]; /* 내보낸 사람의 기록도 찾는다 */ $('helper').close(); openDiary(old?.id ?? null); return shut(''); }
  if (c.do === 'open') {
    if (c.what === 'journal') { go('journal'); return shut(''); } if (c.what === 'brief') { go('journal'); $('bRead').click(); return shut(''); } if (c.what === 'sound') { $('helper').close(); $('soundTop').click(); return shut(''); } if (c.what === 'crew') { if (document.body.dataset.view !== 'tower') go('tower'); crewOpen = true; if (small()) openPanel(false); return shut(''); }
    if (c.what === 'me') { $('toMe').onclick?.(); return shut(''); } if (c.what === 'site') { T.center(site, 16.5); return shut(''); } if (c.what === 'crewFile') return { text: '포지션, 이름, 전화번호가 든 파일을 골라 주세요.', acts: [['파일 고르기', () => $('crewPick').click()]] };
    if (c.what === 'files') { $('helper').close(); openVault(c.kind ?? ''); return shut(''); }
    tab = c.what === 'plan' ? 'place' : c.what; openPanel(true); render(); if (c.what === 'plan') $('planBox').scrollIntoView(); return shut(c.what === 'plan' ? '[행사장 도면 파일 올리기]를 눌러 도면 사진을 고르세요.' : '');
  }
  return null;
}
// ---- 들어올 차량 ----
const carsOf = id => (S.cars ?? []).filter(c => c.site === id), carHid = new Map(); /* 방금 지운 번호: 상황실이 고칠 때까지 내 화면에서 먼저 뺀다 */ const myCars = () => (S.cars ?? []).filter(c => c.site === me.site && c.post === me.post && !c.in && !(carHid.get(c.id) > Date.now() - 6e5));
function addCars(plates, posts, label = '') {
  const t = Date.now(); let n = 0; S.cars = (S.cars ?? []).filter(c => t - c.at < 864e5); for (const p of posts) for (const plate of plates) if (!S.cars.some(c => c.post === p.id && c.plate === plate && !c.in)) { S.cars.push({ id: `c${t.toString(36)}${Math.random().toString(36).slice(2, 7)}`, site: p.site, post: p.id, plate, label, at: t, in: null }); n++; } S.rev++;
  const who = posts.flatMap(p => onPost(p).crewAt).map(w => w.name); return n ? `${posts.map(p => p.name).join(', ')}에 차량 ${plates.length}대를 띄웠어요: ${plates.join(', ')}. ${who.length ? `${who.join(', ')}님 화면에 보여요.` : '지금은 그 자리에 근무자가 없어요. 근무자가 오면 보여요.'}` : '이미 올려 둔 번호예요.';
}
function carIn(c, back = false) {
  const t = Date.now(); if (side() === 'worker') { if (back) carHid.delete(c.id); else carHid.set(c.id, t); lastCar = back ? null : { c, at: t, who: me.id }; board.signal(me.id, back ? '차량취소' : '차량', `${c.plate} ${back ? '아직 안 들어왔어요(잘못 눌렀어요)' : '들어왔어요'}`, t, c.id); fade(me); if (!live) markCar(c.id, back ? null : t); if (!back) { const n = myCars().length; speakOut(`${plateSay(c.plate)} 입차 완료. ${n ? `${n}대 남았습니다` : '모두 들어왔습니다'}`); } } else { markCar(c.id, back ? null : t); } render();
}
const plateSay = p => `${p.slice(0, -4)}${p.length > 4 && p.at(-5) !== ' ' ? ' ' : ''}${[...last4(p)].join(' ')}`;
function markCar(id, at) { const c = (S.cars ?? []).find(x => x.id === id); if (c) { c.in = at; S.rev++; } }
let lastCar = null, carSmall = false, carSeen = '';
/** 근무자 화면: 들어올 차 번호를 크게 */
function drawCars(on) {
  const list = on && me.status !== 'rest' ? myCars() : [], undo = on && lastCar?.who === me.id && Date.now() - lastCar.at < 12000 ? lastCar.c : null, ids = list.map(c => c.id).join(), fresh = list.filter(c => !carSeen.includes(c.id)); if (fresh.length) { carSmall = false; ring(); if (hears('worker')) setTimeout(() => speakOut(`들어올 차량 ${fresh.length}대입니다. ${fresh.slice(0, 5).map(c => `${c.label} ${plateSay(c.plate)}`.trim()).join(', ')}`), 700); } if (list.length || !on) carSeen = ids || carSeen;
  const box = $('carBoard'); box.hidden = !list.length && !undo; const tiny = carSmall || !list.length || ['sosCard', 'favCard', 'orderCard'].some(id => !$(id).hidden); /* 긴급이나 부탁을 가리지 않는다 */ box.classList.toggle('small', tiny); if (box.hidden) return;
  const again = () => { pressing = false; box._sig = ''; render(); }; setKids(box, [h('div', { className: 'head' }, h('b', { textContent: list.length ? `들어올 차량 ${list.length}대` : '모두 들어왔어요' }), ...(list.length ? [h('button', { type: 'button', textContent: tiny ? '크게' : '지도 보기', onclick: () => { carSmall = !carSmall; again(); } })] : [])), ...(tiny ? [] : [h('p', { textContent: '“3456 입차 완료”라고 말하거나 번호를 누르면 지워져요' }), h('div', { className: 'plates' }, ...list.map(c => h('button', { type: 'button', ariaLabel: `${c.plate} 들어왔어요`, onclick: () => { pressing = false; box._sig = ''; carIn(c); } }, ...(c.label ? [h('small', { textContent: c.label })] : []), h('b', { textContent: c.plate }))))]), ...(undo ? [h('button', { type: 'button', className: 'undo', textContent: `${undo.plate} 지웠어요 · 되돌리기`, onclick: () => { pressing = false; box._sig = ''; carIn(undo, true); } })] : [])]);
}
// ---- 행사 서류 ----
function drawDocs() { setKids($('docList'), (S.docs ?? []).filter(d => d.site === site.id).map(d => h('div', { className: 'ask' }, h('span', {}, h('b', { textContent: d.name }), h('small', { textContent: `${d.open ? '근무자에게도 답해요' : '상황실만 봐요'} · 글자 ${d.text.length.toLocaleString()}자` })), h('button', { type: 'button', textContent: '지우기', onclick: () => { S.docs = S.docs.filter(x => x !== d && x.id !== d.id); S.rev++; pressing = false; render(); } })))); }
$('docFile').onchange = async () => {
  const f = $('docFile').files[0], x = site, say = t => { $('docErr').textContent = t; }; $('docFile').value = ''; if (!f) return; say('읽고 있어요'); if (/\.pdf$/i.test(f.name)) return say('PDF 파일은 아직 못 읽어요. 한글이나 워드로 저장해 올려 주세요.'); if (f.size > 3e7) return say('파일이 너무 커요. 30MB보다 작은 파일을 올려 주세요.'); if ((S.docs ?? []).filter(d => d.site === x.id).length >= DOCS) return say(`서류는 ${DOCS}개까지예요. 안 쓰는 것을 지우고 올려 주세요.`);
  let d; try { d = await docText(new Uint8Array(await f.arrayBuffer()), f.name); } catch (e) { console.warn(e); return say('이 파일은 읽을 수 없어요. 한글(hwpx), 워드(docx), 엑셀, 글 파일로 올려 주세요.'); } if (d.text.length < 10) return say('글을 찾지 못했어요. 그림으로 된 서류는 읽을 수 없어요.');
  S.docs = [...(S.docs ?? []), { id: `d${Date.now().toString(36)}`, site: x.id, open: $('docOpen').checked, name: f.name.replace(/\.\w+$/, '').slice(0, 60), text: d.text, at: Date.now() }]; S.rev++; say(''); duoDone(`“${f.name}”을(를) 읽었어요. 이제 on AI에 물어보세요.${d.cut ? ' 너무 길어서 앞부분만 넣었어요.' : ''}`, 10000); render();
};
function hereAt(c, p, where) {
  if (site.kind === 'indoor' && !inPlan(site, p)) return { text: '도면으로 보는 행사장이에요. [+ 포지션]을 누르고 도면에서 자리를 찍어 주세요.' }; if (c.place) { const r = board.addPlace(site.id, c.name, p); return r.error ? { text: r.error } : { text: `${where}“${c.name}” 이름을 넣었어요.`, acts: [['되돌리기', () => board.dropPlace(r.place.id)]] }; }
  const old = herePosts(site.id).find(q => same2(q.name, c.name)); if (old) { const was = { lat: old.lat, lng: old.lng }; return { text: `“${old.name}” 포지션은 이미 있어요. ${where}옮길까요?`, acts: [['여기로 옮기기', () => { board.movePost(old.id, p); duoDone(`“${old.name}”을(를) 옮겼어요`); }]], was }; }
  const e = putPost(c.name, '', p); if (e) return { text: e }; const made = herePosts(site.id).find(q => q.name === c.name); return { text: `${where}“${c.name}” 포지션을 넣었어요. 근무자가 없어서 파란 큰 원으로 보여요.`, go: made, acts: [['되돌리기', () => { board.dropPost(made.id); }]] };
}
function drawChat() {
  $('chat').replaceChildren(...(chats.length ? chats.slice(-30).flatMap(({ q, a, w }, i, all) => [h('p', { className: 'q', textContent: q }), h('div', { className: 'a' }, h('p', { textContent: a?.text ?? '앗, 그건 아직 몰라요! 다르게 물어봐 주시겠어요?' }), ...(a?.sos ? [h('button', { type: 'button', className: 'red', textContent: '상황실에 긴급 보내기', onclick: () => { $('helper').close(); $('danger').click(); } })] : []), ...(a?.acts && !a.used && i === all.length - 1 ? a.acts.map(([label, run]) => h('button', { type: 'button', textContent: label, onclick: () => { a.used = true; $('helper').close(); run(); render(); } })) : []), ...(a?.link ? [h('a', { href: a.link, target: '_blank', rel: 'noopener', textContent: '위키백과에서 더 보기' })] : []), ...(a?.go ? [h('button', { type: 'button', textContent: w ? '가는 길' : '지도에서 보기', onclick: () => { $('helper').close(); if (w) { atSite = false; startGuide({ spot: a.go }); } else T.map.easeTo({ center: ll(a.go), zoom: 17.5 }); } })] : []), ...(!a && w ? [h('button', { type: 'button', textContent: '상황실에 물어보기', onclick: () => { $('helper').close(); send(q); } })] : []))]) : [h('p', { className: 'hint', textContent: '사용법, 행사장, 안전, 교대 시간을 물어보거나 “지금 있는 내 위치를 정문으로 등록해 줘”처럼 시켜 보세요.' })])); $('chat').scrollTop = 1e6;
}
function openHelper() { const w = side() === 'worker', people = here().filter(p => !['waiting', 'refused', 'blocked', 'left'].includes(p.status)); $('chips').replaceChildren(...(w ? ['오늘 내 일정 알려줘', '내 다음 교대 언제 와?', '내 근무지 어디야?', '가까운 화장실 어디야?', '포지션 등록 어떻게 해?', '사람이 쓰러졌어', '통역해 줘', '무슨 기능이 있어?'] : [...(people.length ? [`${people.find(p => p.pos)?.name ?? people[0].name} 지금 어디야?`] : []), '근무자 현황 알려줘', '지금 쉬는 사람 누구야?', '근무자 일정 알려줘', '다음 교대 누구야?', '빈 포지션 알려줘', '근무자 초대는 어떻게 해?', '사람이 몰리면 어떻게 해?', '통역해 줘', '무슨 기능이 있어?']).map(q => h('button', { type: 'button', textContent: q, onclick: () => askAbout(q) }))); const x = w ? siteOf(me.site) : site; if (fest.id !== x.id) { fest = { id: x.id, x: null }; loadFestivals().then(() => { const k = x.name.replace(/\s*(행사장|행사)$/, ''), f = k.length > 3 ? findFestivals(festivals ?? [], k)[0] : null; if (fest.id === x.id) fest.x = f ?? null; }); } loadChats(); drawChat(); $('helper').showModal(); }
for (const id of ['askBar', 'askTower', 'askWhole']) $(id).onclick = openHelper; const drawVoice = () => { $('aiVoice').textContent = aiSpeaks() ? '목소리 켜짐' : '목소리 꺼짐'; $('aiVoice').setAttribute('aria-pressed', aiSpeaks()); }; drawVoice(); $('aiVoice').onclick = () => { pref('ai-voice', aiSpeaks() ? 'off' : 'on'); drawVoice(); if (aiSpeaks()) sayAI({ text: '안녕하세요! 이제 신나게 말해 드릴게요!', cheer: true }); else stopVoice(); }; $('askOpen').onclick = () => { open('guide/', '_blank', 'noopener'); }; $('helperShut').onclick = () => $('helper').close(); $('helper').onclose = () => { byVoice = false; deaf(); if (rec && $('askMic').classList.contains('on')) { rec.dropped = true; rec.stop(); } }; $('helper').onpointerdown = e => { if (window.speechSynthesis?.speaking && !e.target.closest('#aiVoice')) { lastSaid = ''; stopVoice(); deaf(); } }; $('aiHands').checked = handsFree(); $('aiHands').onchange = e => { pref('ai-hands', e.target.checked ? 'on' : 'off'); if (!e.target.checked) { byVoice = false; deaf(); } };
$('askForm').onsubmit = e => { byVoice = false; deaf(); e.preventDefault(); const q = $('askText').value; $('askText').value = ''; askAbout(q); };
$('askMic').onclick = () => { deaf(); const was = lastSaid; listen($('askMic'), t => { $('askText').value = t; }, t => { if (t === null) return void ($('askText').placeholder = '마이크를 쓸 수 없어요. 적어 주세요'); $('askText').value = ''; if (!t.trim() || byVoice && was && echo(t, was)) return void (byVoice = false); byVoice = true; askAbout(t); }); };
// ---- 근무자: 행사장 열기, 부탁 받기, 긴급 해제, 시작 시간 ----
let previewing = false, myPin = null, sosSure = 0; const heardRadio = [], news = { me: null, radio: null, inbox: 0, ask: null, help: '', late: '' };
const mySites = () => { try { return JSON.parse(localStorage.getItem('onj-sites') ?? '[]'); } catch { return []; } };
function keepSite() { if (role !== 'worker' || !me.site || !siteOf(me.site)?.name) return; const x = siteOf(me.site), one = { id: x.id, name: x.name, hash: location.hash }, old = mySites(); if (old[0]?.id === one.id && old[0].name === one.name && old[0].hash === one.hash) return; try { localStorage.setItem('onj-sites', JSON.stringify([one, ...old.filter(y => y.id !== one.id)].slice(0, 20))); } catch { /* 목록 없이도 쓴다 */ } }
function showSite(on) { atSite = on; if (on) { openMore(false); const x = siteOf(me.site), p = board.post(me.post); if (guide && !guide.walking) stopGuide(); if (x.kind === 'indoor') M.center(x); else { const to = p?.lat != null ? p : x.center ?? spotOf(x); if (to) M.map.jumpTo({ center: ll(to), zoom: 17, pitch: tilt() }); } } else { previewing = false; if (me.pos) focusMe(); } render(); }
$('openSite').onclick = () => showSite(!atSite); $('peekSite').onclick = () => { previewing = true; showSite(true); };
/** 총괄이 정해 준 내 자리와 시간. 멀리 있어도 볼 수 있다 */
function drawSiteInfo() {
  const on = atSite && !joining, x = siteOf(me.site), p = board.post(me.post); $('siteInfo').hidden = !on; if (!on || p?.lat == null) { myPin?.remove(); myPin = null; } if (!on) return;
  if (p?.lat != null) { if (!myPin) myPin = new maplibregl.Marker({ element: h('div', { className: 'myPost' }), anchor: 'bottom' }).setLngLat(ll(p)).addTo(M.map); myPin.setLngLat(ll(p)); const e = myPin.getElement(), t = `내 포지션 · ${p.name}`; if (e.textContent !== t) e.textContent = t; }
  const hm = startOf(x, p), from = gps.last ?? me.pos, to = p?.lat != null ? p : x.center, far = from && to ? distance(from, to) : null, others = mySites().filter(y => y.id !== me.site), find = $('siteInfo').querySelector('input')?.value ?? '';
  setKids($('siteInfo'), [h('div', { className: 'head' }, h('b', { textContent: x.name }), h('button', { type: 'button', textContent: previewing ? '돌아가기' : '내 위치 보기', onclick: () => showSite(false) })), h('p', { textContent: `${p ? `내 포지션은 ${p.name}` : '포지션은 아직 안 정해졌어요'}${hm ? ` · ${timeText(hm)} 시작` : ''}` }), ...(far !== null && far > 60 ? [h('p', { className: 'hint', textContent: `지금 있는 곳에서 ${distanceText(far)} 떨어져 있어요` })] : []),
    ...(to ? [h('div', { className: 'acts' }, h('a', { href: naverUrl({ name: `${x.name}${p ? ` ${p.name}` : ''}`, lat: to.lat, lng: to.lng }, far > 1500 ? 'transit' : 'walk', navigator.userAgent), target: '_blank', rel: 'noopener', textContent: '네이버 지도로 가는 길' }))] : []),
    ...(others.length ? [h('input', { type: 'search', placeholder: '내 다른 행사장 찾기', value: find, oninput: e => { const q = e.target.value.replace(/\s/g, ''); for (const b of $('siteInfo').querySelectorAll('.go')) b.hidden = !b.textContent.replace(/\s/g, '').includes(q); } }), ...others.map(y => h('button', { type: 'button', className: 'go', textContent: y.name, onclick: () => { location.hash = y.hash; location.reload(); } }))] : [])]);
}
function hearInbox() { chime(); if (hears('worker') && me.inbox) { const t = me.inbox.text; setTimeout(() => speakOut(t), 500); } }
/** 내가 누른 긴급이나 내가 출동한 긴급을 끝낸다. 끝낼 것이 있었으면 true */
function calm() {
  const mine = board.urgentsOf(me.id), sent = me.call?.spot && !me.call.over ? me.call : null; if (!mine.length && !sent) return false;
  board.signal(me.id, '해제', '긴급을 해제했어요. 이제 괜찮아요', Date.now(), mine.length ? live ? null : mine.at(-1).id : sent.for); fade(me);
  if (live) { for (const u of mine) { u.resolved = true; u.open = false; } if (!mine.length) { me.call.over = true; stopGuide(); } } told('긴급을 해제했어요. 상황실에 알렸어요'); return true;
}
const mates = () => S.workers.filter(w => w !== me && w.site === me.site);
/** 동료의 무전 듣기 */
function hearRadio() { const r = me.radio; if (!r) return; chime(); if (hears('worker') || ptt) setTimeout(() => r.v ? playClip(() => clipFor(r.id), r.text, r.name) : speakOut(`${r.name}. ${r.text}`), 400); }
function workerCards(on) {
  keepSite(); $('openSite').hidden = !on; $('openSite').textContent = atSite ? '내 위치 보기' : '행사장 열기'; $('openSite').setAttribute('aria-pressed', atSite); if (previewing && !on) $('consent').hidden = true; drawSiteInfo();
  const t = Date.now(), first = news.me !== me.id; if (first) heardRadio.length = 0; if (first) Object.assign(news, { me: me.id, inbox: me.inbox?.at ?? 0, ask: me.ask?.id ?? null, help: me.help?.text ?? '', late: '' });
  if (on && me.inbox && me.inbox.at > news.inbox) { news.inbox = me.inbox.at; if (live) hearInbox(); }
  // 동료의 무전
  if (on && me.radio && me.radio.id !== news.radio) { news.radio = me.radio.id; if (!first && Date.now() - me.radio.at < 6e4) { heardRadio.push({ ...me.radio, got: t }); if (live) hearRadio(); } }
  while (heardRadio.length && t - heardRadio[0].got > 25000) heardRadio.shift(); $('radioCard').hidden = !on || !heardRadio.length; if (heardRadio.length) setKids($('radioCard'), heardRadio.slice(-3).map(r => h('p', {}, h('b', { textContent: r.name }), ` ${r.text}`)));
  drawMyTurn(on); drawCars(on);
  // 다른 근무자의 부탁
  const a = on && me.ask && !S.log.some(m => m.worker === me.id && m.urgent && !m.resolved) && me.askDone !== me.ask.id && !me.call?.spot ? me.ask : null; $('favCard').hidden = !a; if (a) { if (news.ask !== a.id) { news.ask = a.id; ring(); if (hears('worker')) setTimeout(() => speakOut(`${a.name}님의 부탁이에요. ${a.text}`), 700); } setKids($('favCard'), [h('b', { textContent: `${a.name}님의 부탁` }), h('p', { textContent: `${a.text}${a.spot && me.pos ? ` · ${distanceText(distance(me.pos, a.spot))}` : ''}` }), h('div', { className: 'acts' }, h('button', { type: 'button', className: 'main', textContent: '알았어요, 제가 갈게요', onclick: () => { me.askDone = a.id; board.signal(me.id, '갈게요', '제가 갈게요', Date.now(), a.id); fade(me); if (a.spot && me.pos) startGuide({ spot: { ...a.spot, name: `${a.name}님` } }, true); told('상대방과 상황실에 알렸어요'); pressing = false; render(); } }), h('button', { type: 'button', textContent: '지금은 못 가요', onclick: () => { me.askDone = a.id; pressing = false; render(); } }))]); }
  // 내가 누른 긴급: 누가 오는지, 해제하기
  const mine = on ? S.log.findLast(m => m.worker === me.id && m.urgent && !m.resolved) : null, sent = on && me.call?.spot && !me.call.over && me.call.heard ? me.call : null, help = mine && me.help?.id === mine.id ? me.help : mine && me.help && live ? me.help : null; $('sosCard').hidden = !mine && !sent;
  if (help && help.text !== news.help) { const was = new Set(news.help.split('\n').map(r => r.split(' · ')[0])), fresh = help.text.split('\n').filter(r => !was.has(r.split(' · ')[0]) && !/에게 알렸어요/.test(r)); news.help = help.text; if (fresh.length) { chime(); setTimeout(() => speakOut(fresh.join('. ').replaceAll(' · ', ', ')), 500); } } if (!mine) news.help = '';
  if (mine || sent) setKids($('sosCard'), [h('b', { textContent: mine ? '긴급을 보냈어요' : `${sent.spot.name}에게 출동 중` }), ...(mine ? (help ? help.text.split('\n') : ['상황실에 사이렌이 울리고 있어요']).map(r => h('p', { textContent: r })) : []), h('button', { type: 'button', className: 'plain', textContent: t - sosSure < 6000 ? '한 번 더 누르면 해제돼요' : '긴급 해제', onclick: () => { pressing = false; if (Date.now() - sosSure > 6000) { sosSure = Date.now(); setTimeout(render, 6100); return render(); } sosSure = 0; calm(); render(); } })]);
  // 근무 시작 시간과 도착
  const p = board.post(me.post), x = siteOf(me.site), hm = startOf(x, p), key = `onj-came-${me.site}-${me.post}`; let came = live ? Number(pref(key.slice(4))) || null : cameToday(me, p); if (!cameFor(hm, t, came)) came = null;
  if (live && on && p && !came) { const g = gps.last, near = g && (x.kind === 'indoor' ? x.center && g.accuracy <= 100 && distance(g, x.center) <= Math.hypot(x.wide, x.tall) / 2 + NEAR : isNear(g, p, g.accuracy)); if (near) came = reached(`${p.name}에 도착했어요`); }
  const late = on && p && lateNow(hm, t, came) && !(S.shifts ?? []).some(g => g.from < t && turnOf(g, me.name, t)); $('lateMe').hidden = !late; if (late) { const k = `${me.id}/${startAt(hm, t)}`; if (news.late !== k) { news.late = k; ring(); setTimeout(() => speakOut('근무 시작 5분 전입니다. 아직 도착하지 않았습니다.'), 900); } const g = gps.last ?? me.pos, far = g && p.lat != null ? distance(g, p) : null; setKids($('lateMe'), [h('b', { textContent: `근무 시작 ${timeText(hm)} · 아직 도착하지 않았습니다` }), h('p', { textContent: `${p.name}${far !== null ? `까지 ${distanceText(far)}${etaText(far, me.trail)}` : '으로 와 주세요'}` }), h('div', { className: 'acts' }, h('button', { type: 'button', textContent: '행사장 열기', onclick: () => showSite(true) }), h('button', { type: 'button', textContent: '이미 도착했어요', onclick: () => { reached(`${p.name}에 도착했다고 눌렀어요`); pressing = false; render(); } }))]); }
}
function reached(text) { const t = Date.now(), m = board.signal(me.id, '도착', text, t); if (m) fade(me); pref(`came-${me.site}-${me.post}`, t); told('도착했다고 상황실에 알렸어요'); return t; }
/** 내 이름을 길게 누르면: 지금 자리에 포지션 등록 */
function askHere() { $('hereWhere').textContent = ''; if (me.pos) placeName(me.pos).then(n => { if (n) $('hereWhere').textContent = `지금 있는 곳: ${n}`; }); if (!me.consent || !['placed', 'moving'].includes(me.status)) return; if (rec) rec.abort(); $('hereForm').hidden = true; $('hereYes').parentElement.hidden = false; $('hereErr').textContent = me.pos ? '' : '아직 내 위치를 못 찾았어요.'; $('hereAsk').showModal(); }
$('hereNo').onclick = () => $('hereAsk').close(); $('hereYes').onclick = () => { if (!me.pos) return; $('hereYes').parentElement.hidden = true; $('hereForm').hidden = false; $('hereName').value = ''; $('hereName').focus(); };
$('hereForm').onsubmit = e => { e.preventDefault(); const n = $('hereName').value.trim(); if (!n) return void ($('hereErr').textContent = '포지션 이름을 적어 주세요.'); $('hereAsk').close(); naming = 'post'; saveSpot(n, me.pos); };
$('danger').onclick = () => { openMore(false); atSite = false; send('상황 발생! 지금 도와주세요', true); };
$('type').onsubmit = e => { e.preventDefault(); send($('typed').value); };
for (const q of ['화장실 교대 부탁해요', '생수가 부족해요', '사람이 너무 몰려요', '아이를 잃어버렸대요']) $('quick').append(h('button', { textContent: q, onclick: () => send(q) }));
const Rec = window.SpeechRecognition ?? window.webkitSpeechRecognition; let rec = null;
/** 듣던 것을 버린다: 글로 적기 시작했거나 칸을 닫았을 때 엉뚱한 말이 가지 않게 */
const dropRec = () => { if (rec) { const r = rec; r.dropped = true; rec = null; document.querySelectorAll('button.on').forEach(b => { if (b.closest('.speak')) b.classList.remove('on'); }); r.abort(); } };
/** 말을 글자로. 다 들으면 done(글), 마이크를 못 쓰면 done(null) */
/** 총괄이 들어오면 마이크를 미리 준비한다. 처음 한 번만 브라우저가 묻고, 허용하면 바로 끈다(계속 듣지 않는다) */
let micAsked = false; async function readyMic() {
  if (micAsked || !live || role !== 'owner' || document.visibilityState !== 'visible' || $('login').hidden === false) return; micAsked = true; const how = '주소창 왼쪽의 표시를 누르고 [마이크] → [허용]을 고른 뒤 새로고침해 주세요.', media = navigator.mediaDevices; if (!media?.getUserMedia) return;
  let state = 'prompt'; try { state = (await navigator.permissions.query({ name: 'microphone' })).state; } catch { /* 물어볼 수 없는 브라우저 */ }
  if (state === 'granted') return; if (state === 'denied') return duoDone(`마이크가 막혀 있어요. ${how}`, 15000); duoDone('마이크를 연결할게요. 위쪽에 창이 뜨면 [허용]을 눌러 주세요.', 12000);
  try { (await media.getUserMedia({ audio: true })).getTracks().forEach(t => t.stop()); duoDone('마이크가 연결됐어요. 근무자를 누르고 바로 말하면 돼요.', 8000); } catch (e) { duoDone(e.name === 'NotFoundError' ? '이 컴퓨터에서 마이크를 찾지 못했어요. 이어폰이나 USB 마이크를 꽂고 새로고침해 주세요.' : `마이크를 허용하지 않았어요. 글로는 보낼 수 있어요. 말로 보내려면 ${how}`, 15000); }
}
/** 이 행사장에서 쓰는 이름들: 잘못 들린 말을 바로잡을 때 쓴다 */
const wordsHere = () => { const id = side() === 'worker' ? me.site : site.id; return [...S.workers.filter(w => w.site === id && w.status !== 'left').map(w => w.name), ...herePosts(id).map(p => p.name), ...S.places.filter(p => p.site === id).map(p => p.name), ...S.roster.filter(e => e.site === id && !e.used).map(e => e.name)]; };
let fixTimer = null; function fixedNote(list) { const p = $('fixNote'); p.textContent = `잘못 들린 말을 고쳤어요: ${list.slice(0, 3).map(([a, b]) => `${a} → ${b}`).join(', ')}`; p.hidden = false; clearTimeout(fixTimer); fixTimer = setTimeout(() => { p.hidden = true; }, 6000); }
function listen(button, live, done, tongue = 'ko-KR') {
  if (rec) return rec.stop();
  if (!Rec) return done(null);
  let final = '', denied = false; stopVoice(); const r = rec = new Rec(); rec.lang = tongue; rec.interimResults = true; rec.maxAlternatives = 5; const names = tongue === 'ko-KR' ? wordsHere() : null;
  rec.onresult = e => { const all = [...e.results]; final = all.filter(x => x.isFinal).map(x => names ? best([...x], names) : x[0].transcript).join(' '); live(all.map(x => x[0].transcript).join(' ')); };
  rec.onerror = e => { denied = ['not-allowed', 'service-not-allowed', 'audio-capture'].includes(e.error); };
  rec.onend = () => { if (rec === r) rec = null; button.classList.remove('on'); if (r.dropped) return; if (denied || !names || !final.trim()) return done(denied ? null : final); const ok = fix(final, names); if (ok.changed.length) fixedNote(ok.changed); done(ok.text); };
  setTimeout(() => { if (rec === r) r.stop(); }, 20000); // 마이크를 계속 켜 두지 않는다
  button.classList.add('on'); try { rec.start(); } catch { rec = null; button.classList.remove('on'); done(null); }
}
/** 진짜 목소리로 담는다. listen과 똑같이 쓰되 done(글, 목소리). 안드로이드는 글자로 바꾸기와 목소리 담기를 함께 할 수 없어서 글자는 없다 */
function speakIn(button, live, done) {
  if (!realVoice()) return listen(button, live, done); if (rec) return rec.stop(); stopVoice(); let r = null, off = false; button.classList.add('on'); live('');
  const box = rec = { dropped: false, stop() { r ? r.stop() : off = true; }, abort() { box.dropped = true; r ? r.drop() : off = true; } }, over = () => { if (rec === box) rec = null; button.classList.remove('on'); };
  recordVoice().then(async x => { r = x; if (off) x.drop(); const c = await x.done; over(); if (box.dropped) return; if (!c) return done(''); if (c.big) { (side() === 'worker' ? told : duoDone)('목소리가 너무 길어요. 10초 안으로 짧게 말해 주세요.'); return done(''); } done(VOICE_TEXT, c.url); }).catch(e => { console.warn(e?.name ?? e); over(); if (!box.dropped) done(null); });
}
/** 내 이름이나 큰 단추를 누르고 말하면 내 머리 위에 말풍선이 뜬다 */
function micMe(e, radio = false) { if ([...(cast?.peers.values() ?? [])].some(p => p?.on)) return told('지금 목소리가 상황실에 바로 들려요. 그냥 말하세요');
  if (!me.consent || me.status === 'done') return;
  $('micText').textContent = '듣는 중'; hearing = '듣고 있어요. 말씀하세요'; render();
  speakIn($('mic'), text => { hearing = text || hearing; render(); }, (text, clip) => {
    $('micText').textContent = '말하기'; hearing = null; render();
    if (text === null) { $('heard').textContent = '마이크를 쓸 수 없어요. 주소창의 자물쇠에서 허용하거나 글로 적어 주세요.'; openMore(true); return $('typed').focus(); }
    if (text.trim()) send(text, false, radio || !!clip, clip); else $('heard').textContent = '잘 못 들었어요. 다시 눌러 말해 주세요.';
  });
}
$('mic').onclick = micMe;
/** 자주 안 쓰는 것은 접어 두어 지도를 넓게 쓴다 */
const openMore = on => { $('shotMenu').hidden = true; if (!on) $('mySpot').hidden = true; $('more').hidden = !on; $('moreOpen').textContent = on ? '접기' : '더보기'; $('moreOpen').setAttribute('aria-expanded', on); }; $('moreOpen').onclick = () => openMore($('more').hidden);
const small = () => innerWidth < 1000; let panelOpen = false; try { panelOpen = localStorage.getItem('staff-panel') === 'open'; } catch { /* 기억을 못 해도 된다 */ }
function openPanel(on) { panelOpen = on; try { localStorage.setItem('staff-panel', on ? 'open' : 'closed'); } catch { /* 위와 같음 */ } fitPanel(); }
/** 지도는 화면 가득 두고, 아래를 덮는 만큼 가운데를 위로 올린다 */
function fitPanel() { $('panel').classList.toggle('closed', small() && !panelOpen && !whole); T.map.setPadding?.({ top: 0, left: 0, right: 0, bottom: small() ? $('panel').offsetHeight : 0 }); M.map.setPadding?.({ top: 40, left: 0, right: 0, bottom: small() ? 80 : 0 }); }
addEventListener('resize', fitPanel); fitPanel();
document.addEventListener('click', e => {
  const k = e.target.closest?.('.kinds button')?.dataset.kind; if (!k) return;
  if (k === 'names') names = !names; else { solid = k === 'solid'; if (site.kind !== 'indoor') T.map.easeTo({ pitch: tilt(), bearing: 0 }); if (siteOf(me.site).kind !== 'indoor') M.map.easeTo({ pitch: tilt(), bearing: 0 }); }
  if (k !== 'names' && guide?.route && !guide.walking) M.map.once('moveend', showWay);
  T.look(); M.look(); render();
});
$('who').onchange = () => { if ($('who').value === 'new') { stopGuide(); joining = true; fillJoin(); } else be(board.find($('who').value)); $('who').blur(); render(); };
function fillJoin(id = site.id) { $('jSite').replaceChildren(...S.sites.filter(x => live || herePosts(x.id).length).map(x => new Option(x.name, x.id))); $('jSite').value = id; if (!$('jSite').value) $('jSite').selectedIndex = 0; $('jPost').replaceChildren(...herePosts($('jSite').value).map(p => new Option(p.name, p.id)), ...(live ? [new Option('들어가서 직접 등록할게요', 'self')] : [])); M.show(siteOf($('jSite').value)); M.center(siteOf($('jSite').value), 15.6); }
$('jSite').onchange = () => { fillJoin($('jSite').value); render(); };
$('join').onsubmit = async e => { e.preventDefault(); if (mustTick('jPrivacy', 'jOk')) return; if (live) { const name = $('jName').value.trim(), phone = phoneText($('jPhone').value); $('jError').textContent = !name ? '이름을 적어 주세요.' : $('jPhone').value.trim() && !phone ? '전화번호를 010으로 시작하는 번호로 적어 주세요.' : ''; if ($('jError').textContent) return; const b = $('join').querySelector('button'); b.disabled = true; try { await live.ask({ name, phone, post: $('jPost').value }); joining = false; okayNow(); $('jOk').checked = false; } catch { $('jError').textContent = '신청하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'; } b.disabled = false; live.onchange(); return; } const r = board.ask({ name: $('jName').value, phone: '', post: $('jPost').value }, Date.now()); $('jError').textContent = r.error ?? ''; if (r.worker) { okayed.add(r.worker.id); $('jOk').checked = false; $('jName').value = ''; document.activeElement?.blur(); be(r.worker); askId = r.worker.id; ring(); const x = siteOf(r.worker.site); later(900, () => { if (askId === r.worker.id) speakOut(`${x.name}에서 ${r.worker.name}님이 사용 허가를 요청했어요.`); }); } render(); };
$('dest').onchange = () => { const v = $('dest').value; $('dest').value = ''; $('dest').blur(); if (!v) return; openMore(false); if (v === 'stop') { stopGuide(); return render(); } if (v) startGuide(v[0] === 'p' ? { post: board.post(v.slice(2)) } : { worker: board.find(v.slice(2)) }); };
/** 근무자가 직접: 자기 포지션을 등록하거나 옮기고, 건물이나 우리끼리 부르는 장소 이름을 넣는다 */
let choosing = null, naming = 'post';
const tell = t => { $('heard').textContent = t; };
async function saveSpot(name, p) {
  const spot = { name, lat: p.lat, lng: p.lng, ...(p.f && { f: p.f }), at: Date.now() }; choosing = null; $('mySpot').hidden = true; $('mName').value = ''; openMore(false);
  if (naming === 'place') { const { place } = board.addPlace(me.site, name, p); place.by = me.id; if (!names) { names = true; M.look(); } if (live) { try { await live.mark(place); } catch { board.dropPlace(place.id); render(); return tell('장소 이름을 보내지 못했어요. 인터넷을 확인하고 다시 넣어 주세요.'); } } tell(`지도에 “${name}” 이름을 넣었어요. 상황실과 동료도 볼 수 있어요.`); }
  else if (live) { me.spot = spot; tell(`내 포지션 “${name}”을(를) 보냈어요. 상황실 앱이 켜져 있으면 바로 바뀌어요.`); } else { const p = board.ownPost(me.id, spot).post; if (p) settle(siteOf(me.site), p, me); tell(`내 포지션을 “${name}”(으)로 바꿨어요`); }
  render();
}
/** 새로운 곳에 포지션이 생기면 그곳으로 지도를 옮기고, 시설 이름을 알아본다 */
const PLAIN = /^(새 근무지|내 행사장|행사장|새로운 곳|.{0,20} 행사장)$/;
async function settle(x, p, w) {
  if (!x || p.lat == null || x.kind === 'indoor') return; const posts = S.posts.filter(q => q.site === x.id && q.lat != null), first = posts.length <= 1, far = x.center ? distance(x.center, p) : Infinity; if (!first && far < 800) return;
  if (first) { x.center = { lat: p.lat, lng: p.lng }; S.rev++; } if (role !== 'worker' && x.id === site.id) { T.map.easeTo({ center: ll(p), zoom: 17.2, pitch: tilt() }); solidOn(); }
  const name = await placeName(p); if (!name) return; if (first && PLAIN.test(x.name) && role !== 'worker') { const old = x.name; if (!board.renameSite(x.id, name).error) { S.rev++; duoDone(`${w.name}님이 있는 곳은 “${name}”이에요. 그곳 지도로 옮기고 행사장 이름을 “${old}”에서 바꿨어요. [행사장] 칸에서 고칠 수 있어요.`, 15000); } } else duoDone(`${w.name}님의 “${p.name}” 포지션은 ${name}에 있어요. 그곳 지도로 옮겼어요.`, 12000); render();
}
const solidOn = () => { const b = document.querySelector('#towerMap ~ .kinds [data-kind=solid], .kinds [data-kind=solid]'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); };
/** 그 자리의 시설 이름. 먼저 지도에 있는 이름에서, 없으면 무료 주소 찾기(OpenStreetMap)에서. 사람 이름은 보내지 않는다 */
async function placeName(p) {
  const wait = lastFind + 1100 - Date.now(); lastFind = Date.now() + Math.max(0, wait); if (wait > 0) await new Promise(f => setTimeout(f, wait));
  try { const r = await fetch(`https://nominatim.openstreetmap.org/reverse?${new URLSearchParams({ lat: p.lat.toFixed(4), lon: p.lng.toFixed(4), format: 'jsonv2', zoom: 18, extratags: 1, 'accept-language': 'ko' })}`, { signal: AbortSignal.timeout(9000) }); if (!r.ok) return venueAt(p); return nameHere(await r.json(), p); } catch { return venueAt(p); }
}
const spotName = () => { const n = $('mName').value.trim(); $('mError').textContent = !n ? '이름을 적거나 말로 넣어 주세요.' : ''; return n; };
function openSpot(kind) { const same = naming === kind && !$('mySpot').hidden; naming = kind; choosing = null; $('mySpot').hidden = same; if (same) return; $('mError').textContent = ''; $('mName').value = ''; $('mPickBox').hidden = kind !== 'post'; $('mLabel').textContent = kind === 'post' ? '새 포지션 이름' : '장소 이름'; $('mName').placeholder = kind === 'post' ? '예: 매표소 앞' : '예: 도예관, 2번 창고'; $('mPick').replaceChildren(new Option('안 옮길래요', ''), ...herePosts(me.site).filter(p => p.id !== me.post).map(p => new Option(p.name, p.id))); $('mySpot').scrollIntoView({ block: 'nearest' }); }
function drawOwn() { const mine = me.id ? herePosts(me.site).filter(p => p.by === me.id) : []; $('ownBox').hidden = !mine.length; setKids($('ownBox'), mine.length ? [h('b', { textContent: '내가 만든 포지션' }), ...mine.map(p => h('div', { className: 'ask' }, h('span', { textContent: p.name }), h('button', { type: 'button', textContent: ownSure === p.id ? '한 번 더 누르면 지워요' : '지우기', onclick: () => { pressing = false; $('ownBox')._sig = ''; if (ownSure !== p.id) { ownSure = p.id; setTimeout(() => { ownSure = null; }, 6000); return drawOwn(); } ownSure = null; if (live) { board.signal(me.id, '포지션삭제', `내가 만든 “${p.name}” 포지션을 지울게요`, Date.now(), p.id); fade(me); tell(`“${p.name}” 포지션을 지워 달라고 보냈어요. 상황실 앱이 켜져 있으면 바로 지워져요.`); } else { const r = board.dropOwn(me.id, p.id); tell(r.error ?? `“${p.name}” 포지션을 지웠어요`); } render(); } }))), h('small', { textContent: '상황실이 정한 포지션은 상황실만 지울 수 있어요.' })] : []); } let ownSure = null;
$('mShut').onclick = () => { $('mySpot').hidden = true; }; $('spotOpen').onclick = () => openSpot('post'); $('nameOpen').onclick = () => openSpot('place');
$('mPick').onchange = () => { const p = board.post($('mPick').value); $('mPick').blur(); if (p) saveSpot(p.name, p); else $('mySpot').hidden = true; };
$('mSay').onclick = () => listen($('mSay'), t => { $('mName').value = t.slice(0, 20); }, t => { if (t === null) { $('mError').textContent = '마이크를 쓸 수 없어요. 글로 적어 주세요.'; $('mName').focus(); } else if (t.trim()) $('mName').value = t.trim().slice(0, 20); });
$('mySpot').onsubmit = e => { e.preventDefault(); const n = spotName(); if (!n) return; if (!me.pos) return void ($('mError').textContent = '아직 내 위치를 못 찾았어요. 지도에서 골라 주세요.'); document.activeElement?.blur(); saveSpot(n, me.pos); };
$('mTap').onclick = () => { const n = spotName(); if (!n) return; document.activeElement?.blur(); choosing = n; openMore(false); tell(`지도에서 “${n}” 자리를 누르세요`); };
M.map.on('click', e => { if (!choosing) return; const x = siteOf(me.site), p = { lat: e.lngLat.lat, lng: e.lngLat.lng, ...(layered(x) && { f: board.floorOf(me.id) }) }; if (x.kind === 'indoor' && !inPlan(x, p)) return; saveSpot(choosing, p); });
$('fix').onclick = () => { fixing = !fixing; if (fixing) { openMore(false); tell('지금 서 있는 곳을 지도에서 누르세요'); } render(); };
M.map.on('click', e => { if (!fixing || !me.pos) return; const x = siteOf(me.site), p = { lat: e.lngLat.lat, lng: e.lngLat.lng }; if (x.kind === 'indoor' && !inPlan(x, p)) return; fixing = false; stopGuide(); board.move(me.id, p, Date.now()); handAt = Date.now(); if (live && gps.last && x.kind !== 'indoor') gps.fixed = { from: gps.last, to: p }; $('heard').textContent = '내 자리를 바로잡았어요'; render(); });
$('allMap').onclick = () => { seeAll = !seeAll; atSite = false; keepFull(); const x = siteOf(me.site); if (x.kind === 'indoor' || (seeAll && x.center)) M.center(x, 15.6); else M.map.easeTo(seeAll ? { center: ll(at(10, 0)), zoom: 15 } : { center: ll(me.pos), zoom: 17.2 }); render(); };
// ---- 상황실 화면 ----
// 단추 둘: 전체에게 말하기는 근무자 모두에게, 기록만 하기는 상황실 일지에만
let duo = null;
function duoDone(text, keep = 7000) { $('duoDone').textContent = text; $('duoDone').hidden = !text; clearTimeout(duoDone.t); duoDone.t = setTimeout(() => { $('duoDone').hidden = true; }, keep); }
function closeDuo() { duo = null; if (rec) rec.abort(); rec = null; $('duoForm').hidden = true; $('duo').hidden = false; }
function sayDuo(text, clip = null) {
  const kind = duo; if (!text.trim() || !kind) return; closeDuo();
  if (kind === 'all') { const n = sendNotice(text, 'all', clip); duoDone(`전체 ${board.readers(n).all.length}명에게 보냈어요: “${n.text}”`); }
  else { const r = board.record(site.id, formal(text), text.trim(), isSpecial(text), Date.now()); duoDone(`일지에만 적었어요 (${r.special ? '특이사항' : '업무 내용'}): “${r.text}”`); }
}
function openDuo(kind) {
  duo = kind; const f = $('duoForm'), box = f.querySelector('input'), p = f.querySelector('p'); f.className = kind; box.value = ''; $('duo').hidden = true; f.hidden = false; $('duoDone').hidden = true; f.querySelector('div :last-child').textContent = kind === 'all' ? '전체에게 보내기' : '기록하기';
  const head = kind === 'all' ? '전체에게 말하는 중' : '기록만 하는 중 (전파 안 됨)'; p.textContent = `${head} · 말씀하세요`;
  (kind === 'all' ? speakIn : listen)(p, text => { if (duo === kind) box.value = text; }, (text, clip) => { if (duo !== kind || f.hidden) return; if (text?.trim()) return sayDuo(text, clip); p.textContent = `${head} · ${text === null ? '마이크를 쓸 수 없어요. 글로 적어 주세요' : '잘 못 들었어요. 글로 적어 주세요'}`; box.focus(); });
}
$('toAll').onclick = () => openDuo('all'); $('toLog').onclick = () => openDuo('log'); $('duoForm').querySelector('button').onclick = closeDuo;
$('duoForm').onsubmit = e => { e.preventDefault(); sayDuo($('duoForm').querySelector('input').value); };

// ---- 업무 일지 ----
const drafts = new Map(), AUTO = { jOrders: 'orders', jWork: 'work', jSpecial: 'special', jTalk: 'talk' }, HAND = ['jTitle', 'jAuthor', 'jDay', 'jNight'];
const draft = () => { const k = `${$('jPlace').value}/${$('jDate').value}`; if (!drafts.has(k)) drafts.set(k, { hand: {}, edit: {}, drop: new Set() }); return drafts.get(k); };
function journal() {
  if ([...$('jPlace').options].map(o => o.text).join('/') !== S.sites.map(x => x.name).join('/')) { const v = $('jPlace').value || site.id; $('jPlace').replaceChildren(...S.sites.map(x => new Option(x.name, x.id))); $('jPlace').value = v; } if (!$('jDate').value) $('jDate').value = workDay(Date.now());
  const d = draft(), j = report(board, $('jPlace').value, $('jDate').value), kept = board.journalOf($('jPlace').value, $('jDate').value), auto = kept?.author === AUTO_BY, saved = d.fresh || auto && (j.talk || j.work || j.special) ? null : kept, HK = { jTitle: 'title', jAuthor: 'author', jDay: 'day', jNight: 'night' }; if (saved) { for (const p of saved.shots) { if (!p.still && live) live.pic(saved.site, p.id); if (!j.shots.some(q => q.id === p.id)) j.shots.push({ id: p.id, text: p.text, still: p.still || live?.picOf(p.id) || '' }); } if (!d.seen) { d.seen = true; for (const q of j.shots) if (!saved.shots.some(p => p.id === q.id)) d.drop.add(q.id); } } drawSaved(saved, d); drawPlaces(); if (auto && !saved && !d.dirty) $('jState').textContent = `저절로 저장되고 있어요 · 마지막 ${clock(kept.at)}. 고쳐서 [일지 저장하기]를 누르면 고친 것이 남아요.`;
  for (const [id, k] of Object.entries(AUTO)) { const v = d.edit[id] ?? saved?.[k] ?? j[k]; if (document.activeElement !== $(id) && $(id).value !== v) $(id).value = v; }
  for (const id of HAND) if (document.activeElement !== $(id)) $(id).value = d.hand[id] ?? saved?.[HK[id]] ?? '';
  const a = $('jDay').value, b = $('jNight').value; $('jSum').textContent = a || b ? `총 인원 ${Number(a || 0) + Number(b || 0)}명 (주간 ${a || 0} · 야간 ${b || 0})` : '총 인원은 주간과 야간을 적으면 더해져요';
  if (!saved && !d.touched) { const keep = new Set(album(j.shots).map(s => s.id)); d.drop = new Set(j.shots.filter(s => !keep.has(s.id)).map(s => s.id)); }
  if (live) for (const m of album(j.media)) if (!j.shots.some(s => s.id === m.id)) live.pic($('jPlace').value, m.id);
  setKids($('jShots'), j.shots.length ? j.shots.map(s => { const b = h('button', { type: 'button', onclick: () => { d.drop.has(s.id) ? d.drop.delete(s.id) : d.drop.add(s.id); d.dirty = d.touched = true; pressing = false; journal(); } }, h('img', { src: s.still, alt: '' }), h('small', { textContent: s.text })); b.setAttribute('aria-pressed', !d.drop.has(s.id)); return b; }) : [h('p', { className: 'empty', textContent: '이날 올라온 사진이나 영상이 없어요.' })]);
  const bf = brief(board, $('jPlace').value, $('jDate').value, Date.now()), li = x => h('li', { textContent: x }); $('bHead').textContent = bf.head; setKids($('bTodo'), bf.todo.length ? bf.todo.map(li) : [li('지금 챙길 일이 없어요')]); setKids($('bDone'), bf.done.map(li));
  return { ...j, shots: j.shots.filter(s => !d.drop.has(s.id)) };
}
for (const id of Object.keys(AUTO)) $(id).oninput = () => { draft().edit[id] = $(id).value; draft().dirty = true; journal(); }; for (const id of HAND) $(id).oninput = () => { draft().hand[id] = $(id).value; draft().dirty = true; journal(); };
$('bRead').onclick = () => { const b = brief(board, $('jPlace').value, $('jDate').value, Date.now()); speakOut([b.head.replaceAll(' · ', ', '), ...(b.todo.length ? ['챙길 일이에요', ...b.todo] : ['지금 챙길 일은 없어요']), ...b.done].join('. ')); };
const openDay = (x, d) => { $('jPlace').value = x; $('jDate').value = d; drafts.delete(`${x}/${d}`); journal(); $('jState').scrollIntoView({ block: 'start' }); }; $('jYesterday').onclick = () => openDay($('jPlace').value || site.id, workDay(Date.now() - 864e5));
/** 행사장마다 업무 일지를 저절로 쓴다. 총괄이 고쳐서 저장한 일지는 건드리지 않는다 */
const AUTO_BY = '자동 작성'; let autoAt = 0;
function autoJournals(t = Date.now()) {
  if (!live || role !== 'owner' || t - autoAt < 6e4) return; autoAt = t; const today = workDay(t), days = new Set(); for (const m of S.log) { const x = m.site ?? board.find(m.worker)?.site; if (x) days.add(`${x}|${workDay(m.at)}`); } for (const r of [...S.records, ...S.notices]) days.add(`${r.site}|${workDay(r.at)}`);
  for (const k of days) { const [x, d] = k.split('|'), s = S.sites.find(y => y.id === x); if (!s || live.turn(x)) continue; const had = board.journalOf(x, d); if (had && had.author !== AUTO_BY || had && d === today && t - had.at < 3e5) continue; const j = report(board, x, d); if (!j.talk && !j.work && !j.special && !j.media.length) continue; const pics = album(j.media); if (had && had.talk === j.talk && had.orders === j.orders && had.work === j.work && had.special === j.special && had.shots.length === pics.length) continue; board.saveJournal({ site: x, date: d, title: s.name, author: AUTO_BY, day: '', night: '', orders: j.orders, work: j.work, special: j.special, talk: j.talk, shots: pics.map(p => ({ id: p.id, text: p.text })), at: t }); }
}
/** 고른 날짜의 행사장별 일지를 한눈에 */
function drawPlaces() { const d = $('jDate').value; $('jDayName').textContent = `${longDay(d)} 행사장별 일지`; setKids($('jPlaces'), S.sites.map(x => { const j = report(board, x.id, d), kept = board.journalOf(x.id, d), n = [j.orders, j.work, j.special].join('\n').split('\n').filter(l => l.trim()).length || (kept ? [kept.orders, kept.work, kept.special].join('\n').split('\n').filter(l => l.trim()).length : 0); return h('div', { className: `ask${x.id === $('jPlace').value ? ' now' : ''}` }, h('span', {}, h('b', { textContent: x.name }), h('small', { textContent: `${n ? `적힌 일 ${n}건` : '아직 적힌 일이 없어요'}${kept ? kept.author === AUTO_BY ? ` · 저절로 저장 ${clock(kept.at)}` : ` · 저장함 ${clock(kept.at)}` : ''}` })), h('button', { type: 'button', className: 'yes', textContent: '보기', onclick: () => { pressing = false; $('jPlace').value = x.id; journal(); $('jState').scrollIntoView({ block: 'start' }); } })); })); }
/** 날짜별로 저장한 일지 */
const longDay = date => { const [y, m, d] = date.split('-').map(Number); return `${m}월 ${d}일 (${'일월화수목금토'[new Date(y, m - 1, d).getDay()]})`; }; let jSure = '';
function drawSaved(saved, d) {
  const all = S.journals, months = [...new Set(all.map(j => j.date.slice(0, 7)))], sel = $('jMonth'), sig = `${months.join()}/${all.length}`; const shown = [...new Set(S.log.filter(m => m.from === 'worker').map(m => `${m.site ?? board.find(m.worker)?.site}/${workDay(m.at)}`))].filter(k => { const [x, d] = [k.slice(0, k.lastIndexOf('/')), k.slice(k.lastIndexOf('/') + 1)]; return d < workDay(Date.now()) && !board.journalOf(x, d) && S.sites.some(y => y.id === x); }).sort().reverse(); $('jYesterday').textContent = `어제 일지 보기 (${longDay(workDay(Date.now() - 864e5))})`; $('jSavedBox').querySelector('.empty').hidden = !!all.length || !!shown.length; if (sel.dataset.sig !== sig && document.activeElement !== sel) { const v = sel.value; sel.dataset.sig = sig; sel.replaceChildren(new Option(`모든 달 (${all.length}장)`, ''), ...months.map(m => new Option(`${m.slice(0, 4)}년 ${+m.slice(5)}월`, m))); sel.value = months.includes(v) ? v : ''; }
  setKids($('jUnsaved'), shown.slice(0, 14).map(k => { const x = k.slice(0, k.lastIndexOf('/')), d2 = k.slice(k.lastIndexOf('/') + 1); return h('div', { className: 'ask' }, h('span', {}, h('b', { textContent: longDay(d2) }), h('small', { textContent: `${siteOf(x).name} · 아직 저장 안 함 (보관 기간이 지나면 지워져요)` })), h('button', { type: 'button', className: 'yes', textContent: '열기', onclick: () => { pressing = false; openDay(x, d2); } })); }));
  setKids($('jSaved'), all.filter(j => !sel.value || j.date.startsWith(sel.value)).slice(0, 60).map(j => { const k = `${j.site}/${j.date}`, now = j.site === $('jPlace').value && j.date === $('jDate').value; return h('div', { className: `ask${now ? ' now' : ''}` }, h('span', {}, h('b', { textContent: longDay(j.date) }), h('small', { textContent: `${siteOf(j.site).name} · ${j.title}` })), h('button', { type: 'button', className: 'yes', textContent: '열기', onclick: () => { pressing = false; $('jPlace').value = j.site; $('jDate').value = j.date; drafts.delete(k); journal(); $('jState').scrollIntoView({ block: 'start' }); } }), h('button', { type: 'button', textContent: jSure === k ? '한 번 더' : '지우기', onclick: () => { pressing = false; if (jSure !== k) { jSure = k; setTimeout(() => { if (jSure === k) { jSure = ''; if (document.body.dataset.view === 'journal') journal(); } }, 6000); return journal(); } jSure = ''; board.dropJournal(j.site, j.date); drafts.delete(k); journal(); render(); } })); }));
  $('jState').textContent = saved ? d.dirty ? '고친 내용이 있어요. [일지 저장하기]를 눌러야 남아요.' : `저장한 일지예요 · ${dayOf(saved.at)} ${clock(saved.at)}. 칸을 고치고 다시 저장할 수 있어요.` : '아직 저장하지 않은 일지예요.'; $('jSave').textContent = saved ? '고친 일지 저장하기' : '일지 저장하기';
}
$('jMonth').onchange = () => { $('jMonth').blur(); journal(); };
/** 지금 칸에 있는 일지. 업무명이 비어 있으면 행사장 이름을 쓴다 */
const jNow = () => { const j = journal(), v = id => $(id).value.trim(), x = siteOf($('jPlace').value); return { site: x.name, siteId: x.id, date: v('jDate'), title: v('jTitle') || x.name, author: v('jAuthor') === AUTO_BY ? '' : v('jAuthor'), day: v('jDay'), night: v('jNight'), orders: v('jOrders'), work: v('jWork'), special: v('jSpecial'), talk: v('jTalk'), shots: j.shots }; }, jTell = t => { $('jDone').textContent = t; };
$('jSave').onclick = () => { document.activeElement?.blur(); const { site: _, siteId, ...j } = jNow(); if (!j.date) return jTell('날짜를 골라 주세요.'); board.saveJournal({ ...j, site: siteId, shots: j.shots.map(p => ({ id: p.id, text: p.text, still: p.still })), at: Date.now() }); drafts.delete(`${siteId}/${j.date}`); journal(); render(); jTell(live ? `${longDay(j.date)} 일지를 저장했어요. 위 “저장한 일지”에서 언제든 열어 고칠 수 있어요.` : `${longDay(j.date)} 일지를 저장했어요. 연습 화면이라 닫으면 사라져요.`); };
async function jPaper() { const j = jNow(), shots = (await Promise.all(j.shots.filter(p => p.still).map(async p => { const img = new Image(); img.src = p.still; try { await img.decode(); return { img, text: p.text }; } catch { return null; } }))).filter(Boolean), pages = drawJournal(j, shots).map(c => ({ w: c.width, h: c.height, bytes: Uint8Array.from(atob(c.toDataURL('image/jpeg', .86).split(',')[1]), q => q.charCodeAt(0)) })), name = `업무일지_${j.date}_${j.title.replace(/[\\/:*?"<>|\s]+/g, '_')}.pdf`; return { j, file: new File([pdf(pages, `업무 일지 ${j.date} ${j.title}`)], name, { type: 'application/pdf' }) }; }
const saveFile = file => { const url = URL.createObjectURL(file); h('a', { href: url, download: file.name }).click(); setTimeout(() => URL.revokeObjectURL(url), 60000); };
$('jPdf').onclick = async () => { jTell('파일을 만들고 있어요'); try { const { file } = await jPaper(); saveFile(file); jTell(`내려받았어요: ${file.name}`); } catch (e) { console.warn(e); jTell('파일을 만들지 못했어요. 다시 눌러 주세요.'); } };
$('jSms').onclick = () => { const j = jNow(); jTell('문자 앱에 글이 준비돼요. 받는 사람을 고르고 보내기를 누르세요. 사진은 [카톡 등으로 보내기]로 보내 주세요.'); location.href = `sms:?body=${encodeURIComponent(journalText(j))}`; };
$('jShare').onclick = async () => { jTell('보낼 파일을 만들고 있어요'); let made; try { made = await jPaper(); } catch (e) { console.warn(e); return jTell('파일을 만들지 못했어요. 다시 눌러 주세요.'); } try { if (navigator.canShare?.({ files: [made.file] })) { await navigator.share({ files: [made.file], title: made.file.name }); jTell('보낼 곳을 골라 보냈어요.'); } else { saveFile(made.file); await shareText(journalText(made.j)); jTell('이 휴대폰에서는 파일을 바로 못 보내서 내려받았어요. 카톡에서 [파일]로 붙여 주세요.'); } } catch (e) { if (e.name === 'AbortError') return jTell(''); console.warn(e); saveFile(made.file); jTell('바로 보내지 못해서 파일로 내려받았어요. 카톡에서 [파일]로 붙여 주세요.'); } };
/** 그때그때 보고: 긴급이 끝나면 바로, 새 일이 있으면 한 시간마다 상황실 화면에 정리해 띄운다 */
let reported = null, lastBrief = Date.now(), briefSize = 0;
function autoBrief() { if (role === 'worker') return; const over = S.log.filter(m => m.urgent && m.resolved); reported ??= new Set(over.map(m => m.id)); for (const m of over) if (!reported.has(m.id)) { reported.add(m.id); if (!inScope(board.find(m.worker)?.site)) continue; const took = m.resolvedAt ? Math.max(1, Math.round((m.resolvedAt - m.at) / 6e4)) : null; duoDone(`정리 보고: ${clock(m.at)} ${m.place ?? board.find(m.worker)?.name ?? ''}, ${formal(m.text)}${m.reply ? ` → ${formal(m.reply.text)}` : ''} → 해결${took ? ` (${took}분)` : ''}. 일지 특이사항에 넣었어요.`, 15000); } const t = Date.now(); if (t - lastBrief > 36e5) { lastBrief = t; if (S.log.length !== briefSize) { const b = brief(board, site.id, workDay(t), t); duoDone(`한 시간 정리: ${b.head}${b.todo.length ? ` · 챙길 일 ${b.todo.length}건: ${b.todo[0]}` : ' · 챙길 일 없음'}`, 30000); } briefSize = S.log.length; } }
/** 일지 칸에 말로 넣기: 보고서 말투로 바꿔 한 줄을 더한다 */
for (const b of document.querySelectorAll('.tell')) { const id = b.dataset.for, label = b.textContent; b.onclick = () => { b.textContent = '듣고 있어요. 다 말하면 누르세요'; listen(b, t => { b.textContent = t || '듣고 있어요'; }, t => { b.textContent = label; if (t === null) { $('jMsg').textContent = '마이크를 쓸 수 없어요. 칸에 글로 적어 주세요.'; return $(id).focus(); } if (!t.trim()) return; const kind = { jOrders: 'orders', jWork: false, jSpecial: true }[id]; if (draft().edit[id] === undefined && $('jDate').value === workDay(Date.now())) { board.record($('jPlace').value, formal(t), t.trim(), kind, Date.now()); journal(); return render(); } const v = $(id).value.trimEnd(), line = `${clock(Date.now())} ${formal(t)}`; $(id).value = v ? `${v}\n${line}` : line; draft().edit[id] = $(id).value; journal(); }); }; }
$('jPlace').onchange = $('jDate').onchange = () => { document.activeElement?.blur(); journal(); };
$('jAgain').onclick = () => { Object.assign(draft(), { edit: {}, fresh: true, touched: false }); draft().drop.clear(); journal(); $('jMsg').textContent = '오간 내용에서 다시 추렸어요.'; };
$('jDemo').onclick = () => {
  if (live) return; const x = siteOf($('jPlace').value), crewAt = S.workers.filter(w => w.site === x.id && w.consent && w.status !== 'done'), t = Date.now(); if (!crewAt.length) return void ($('jMsg').textContent = '이 근무지에는 일하는 사람이 없어요.'); const w = i => crewAt[i % crewAt.length].id, keep = crewAt.map(c => [c, c.bubble]);
  board.notice(x.id, 'all', '안전모와 조끼를 꼭 착용하세요', t); board.notice(x.id, w(0), '소화기 위치 확인해 주세요', t); const a = board.say(w(1), '생수가 부족해요', t); board.reply(a.id, '두 상자 보냈습니다', t); board.say(w(2), '사람이 너무 많이 몰려요', t); const u = board.say(w(0), '다친 사람이 있어요', t); board.reply(u.id, '의무실에서 출동했습니다', t); board.resolve(u.id, t);
  for (const r of ['무대 점검했어요', '손님 민원이 한 건 있었어요']) board.record(x.id, formal(r), r, isSpecial(r), t); for (const [c, b] of keep) { c.bubble = b; c.inbox = null; } journal(); $('jMsg').textContent = '가짜 내용을 넣었어요. 위로 올려서 보세요.';
};
// 회사 양식: 이 휴대폰 안(IndexedDB)에만 둔다
const shelf = (mode, fn) => new Promise((ok, no) => { const o = indexedDB.open('staff-forms', 1); o.onupgradeneeded = () => o.result.createObjectStore('forms'); o.onerror = () => no(o.error); o.onsuccess = () => { const r = fn(o.result.transaction('forms', mode).objectStore('forms')); r.onsuccess = () => { ok(r.result); o.result.close(); }; r.onerror = () => no(r.error); }; });
async function drawForms(pick) { let names = []; try { names = await shelf('readonly', s => s.getAllKeys()); } catch { /* 저장이 막힌 브라우저 */ } const now = pick ?? localStorage.getItem('staff-form') ?? ''; $('jKind').replaceChildren(new Option('기본 양식 (워드)', ''), ...names.map(n => new Option(n, n))); $('jKind').value = names.includes(now) ? now : ''; $('jDrop').hidden = !$('jKind').value; localStorage.setItem('staff-form', $('jKind').value); }
$('jKind').onchange = () => drawForms($('jKind').value); $('jDrop').onclick = async () => { await shelf('readwrite', s => s.delete($('jKind').value)); drawForms(''); $('jMsg').textContent = '양식을 지웠어요.'; };
$('jFile').onchange = async () => {
  const f = $('jFile').files[0]; $('jFile').value = ''; if (!f) return; if (/\.(hwp|hwpx|doc|xls|pdf)$/i.test(f.name)) return void ($('jMsg').textContent = '이 파일은 채울 수 없어요. 워드(.docx)나 엑셀(.xlsx)로 저장해서 올려 주세요.'); if (f.size > 1e7) return void ($('jMsg').textContent = '파일이 너무 커요. 10MB보다 작은 양식을 올려 주세요.');
  try { const b = new Uint8Array(await f.arrayBuffer()), r = await fillForm(b, f.name, { title: 'x', site: 'x', date: 'x', author: 'x', day: 'x', night: 'x', total: 'x', orders: 'x', work: 'x', special: 'x' }); if (!r.found.length) return void ($('jMsg').textContent = '채울 칸을 못 찾았어요. 양식의 빈칸에 {{지시사항}}, {{업무내용}}, {{특이사항}}처럼 적어서 다시 올려 주세요.'); await shelf('readwrite', s => s.put(b, f.name)); await drawForms(f.name); $('jMsg').textContent = `양식을 올렸어요. 채울 수 있는 칸: ${r.found.join(', ')}${r.missing.length ? ` · 양식에 없는 칸: ${r.missing.join(', ')}` : ''}`; } catch { $('jMsg').textContent = '이 파일을 열 수 없어요. 워드(.docx)나 엑셀(.xlsx) 파일인지 확인해 주세요.'; }
};
drawForms();
$('jForm').onsubmit = async e => {
  e.preventDefault(); document.activeElement?.blur(); const j = journal(), v = id => $(id).value.trim(); if (!v('jTitle')) { $('jMsg').textContent = '업무명을 적어 주세요.'; return $('jTitle').focus(); } if (!v('jDate')) return void ($('jMsg').textContent = '날짜를 골라 주세요.');
  const kind = $('jKind').value; let ext = 'docx', note = '', file; const shots = j.shots.map(s => ({ ...s, bytes: Uint8Array.from(atob(s.still.split(',')[1]), c => c.charCodeAt(0)) }));
  if (kind) { try { const n = id => v(id) && `${v(id)}명`, r = await fillForm(await shelf('readonly', s => s.get(kind)), kind, { title: v('jTitle'), site: siteOf($('jPlace').value).name, date: v('jDate'), author: v('jAuthor'), day: n('jDay'), night: n('jNight'), total: v('jDay') || v('jNight') ? `${Number(v('jDay') || 0) + Number(v('jNight') || 0)}명` : '', orders: v('jOrders'), work: v('jWork'), special: v('jSpecial') }, shots); file = r.bytes; ext = r.kind; note = `${r.missing.length ? ` · 양식에 칸이 없어 못 넣은 것: ${r.missing.join(', ')}` : ''}${ext === 'xlsx' && shots.length ? ' · 엑셀에는 사진이 안 들어가요' : ''}`; } catch { return void ($('jMsg').textContent = '이 양식을 채우지 못했어요. 다시 올리거나 기본 양식을 골라 주세요.'); } }
  else file = docx({ title: v('jTitle'), site: siteOf($('jPlace').value).name, date: v('jDate'), author: v('jAuthor'), day: v('jDay'), night: v('jNight'), orders: v('jOrders'), work: v('jWork'), special: v('jSpecial'), shots });
  const url = URL.createObjectURL(new Blob([file], { type: `application/vnd.openxmlformats-officedocument.${ext === 'xlsx' ? 'spreadsheetml.sheet' : 'wordprocessingml.document'}` })), name = `업무일지_${v('jDate')}_${v('jTitle').replace(/[\\/:*?"<>|\s]+/g, '_')}.${ext}`; h('a', { href: url, download: name }).click(); setTimeout(() => URL.revokeObjectURL(url), 60000); $('jMsg').textContent = `저장했어요: ${name}${note}`;
};
function go(view) { if (view === 'journal' && role === 'worker') return; /* 일지는 총괄만 본다 */ if (view === 'journal') { if (document.body.dataset.view !== 'journal') $('jPlace').value = site.id; $('jMsg').textContent = ''; journal(); } document.body.dataset.view = view; for (const b of document.querySelectorAll('[data-go]')) b.setAttribute('aria-pressed', b.dataset.go === view); requestAnimationFrame(() => { T.map.resize(); M.map.resize(); if (view === 'worker' && !joining) focusMe(); if (view === 'worker' && joining) M.center(siteOf($('jSite').value), 15.6); if (view === 'tower' && site.kind === 'indoor') T.center(site); }); }
document.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => { if (role === 'owner' && b.dataset.go === 'worker') { crewOpen = document.body.dataset.view === 'tower' ? !crewOpen : true; if (document.body.dataset.view !== 'tower') go('tower'); if (crewOpen && small()) openPanel(false); return render(); } crewOpen = false; go(b.dataset.go); }; });
document.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { const same = tab === b.dataset.tab; tab = b.dataset.tab; openPanel(small() ? !(same && panelOpen) : true); render(); }; });
/** 위쪽 행사장 이름을 누르면 바로 이름을 고치거나 다른 행사장으로 옮긴다 */
function openSites(on) { $('siteCard').hidden = !on; $('siteName').setAttribute('aria-expanded', on); if (!on) return; crewOpen = false; closeFind(); $('siteText').value = site.name; $('siteFind').value = ''; $('siteErr').textContent = ''; pickSites = null; render(); }
// 여러 행사장 함께 보기: 고른 행사장을 한 지도에 올린다. 멀리서 보면 행사장 이름과 인원, 가까이서 보면 근무자가 보인다
let many = new Set(), coLink = null; const manySites = () => S.sites.filter(x => many.has(x.id)), tally = x => { const w = S.workers.filter(p => p.site === x.id && !['waiting', 'refused', 'blocked', 'left'].includes(p.status)), on = w.filter(awakeNow).length; return { on, off: w.length - on, hot: S.log.filter(m => m.urgent && !m.resolved && board.find(m.worker)?.site === x.id).length, ask: board.waiting().filter(p => p.site === x.id).length }; }, tallyText = t => `켜짐 ${t.on}명 · 꺼짐 ${t.off}명${t.ask ? ` · 허가 기다림 ${t.ask}명` : ''}${t.hot ? ` · 긴급 ${t.hot}건` : ''}`;
/** 전체 관리: 모든 행사장에서 들어온 말을 한곳에서. 말을 누르면 그 행사장 지도로 간다 */
const spotOf = x => { if (x.center) return x.center; const p = S.posts.filter(q => q.site === x.id && q.lat != null), l = p.length ? p : S.workers.filter(w => w.site === x.id && w.pos).map(w => w.pos); return l.length ? { lat: l.reduce((n, q) => n + q.lat, 0) / l.length, lng: l.reduce((n, q) => n + q.lng, 0) / l.length } : null; };
const said = () => S.log.filter(m => m.from === 'worker' && board.find(m.worker)), alive = m => m.open || m.urgent && !m.resolved || now - m.at < 6e5;
function hubList() { const last = new Map(); for (const m of said()) { if (!alive(m)) continue; const id = board.find(m.worker).site, was = last.get(id); if (!was || !(was.urgent && !was.resolved) || m.urgent && !m.resolved) last.set(id, m); } return S.sites.map(x => ({ x, spot: spotOf(x), m: last.get(x.id) ?? null, t: tally(x) })).filter(v => v.spot); }
function seeWhole() {
  whole = true; many.clear(); placing = selected = bossWay = null; stackOn = crewOpen = false; openSites(false); closeFind(); closePin(); render(); const list = hubList(); if (!list.length) return; const b = new maplibregl.LngLatBounds(); list.forEach(v => b.extend(ll(v.spot)));
  T.map.jumpTo({ pitch: 0, bearing: 0 }); T.map.fitBounds(b, { padding: { top: 110, bottom: 30, left: 60, right: 60 }, maxZoom: 14, pitch: 0, bearing: 0, duration: 0 }); if (!live) chatter();
}
/** 말풍선을 누르면 그 행사장, 그 층, 그 사람에게 간다 */
function openSaid(m) {
  const w = board.find(m.worker), x = siteOf(w.site); peek = { id: m.id, worker: w.id, until: Date.now() + 20000 }; if (layered(x)) viewing.set(x.id, board.floorOf(w.id)); many.clear(); setSite(x); selected = w.id; tab = 'talk'; if (small()) openPanel(false); else openPanel(true);
  if (w.pos && x.kind !== 'indoor') T.map.jumpTo({ center: ll(w.pos), zoom: 17, pitch: tilt() }); duoDone(`${x.name} · ${w.name}: ${m.text}`, 9000); render();
}
function drawWhole() {
  if ($('scope').hidden !== (role === 'worker')) { $('scope').hidden = role === 'worker'; T.map.resize(); } // 줄이 생기면 지도 크기를 다시 잰다
  const flip = document.body.classList.contains('whole') !== whole; document.body.classList.toggle('whole', whole); $('scopeAll').setAttribute('aria-pressed', whole); $('scopeOne').setAttribute('aria-pressed', !whole); $('feed').hidden = !whole; if (flip) fitPanel();
  $('scopeOne').lastElementChild.textContent = many.size ? `${many.size}곳 함께` : site.name;
  const away = id => !inScope(id), n = whole ? 0 : S.log.filter(m => (m.open || m.urgent && !m.resolved) && away(board.find(m.worker)?.site)).length + board.waiting().filter(w => away(w.site)).length; $('scopeCount').hidden = !n; $('scopeCount').textContent = n; if (!whole) return;
  const list = said().slice(-60).reverse(), hot = m => m.urgent && !m.resolved; list.sort((a, b) => hot(b) - hot(a));
  setKids($('feed'), [h('div', { className: 'hubs' }, ...S.sites.map(x => { const t = tally(x); return h('button', { type: 'button', className: t.hot ? 'hot' : '', onclick: () => stepIn(x) }, h('b', { textContent: x.name }), h('small', { textContent: t.hot ? `긴급 ${t.hot}건` : `켜짐 ${t.on} · 꺼짐 ${t.off}` })); })),
    ...S.sites.filter(x => board.waiting(x.id).length).map(x => h('button', { type: 'button', className: 'said ask', onclick: () => { stepIn(x); tab = 'gate'; openPanel(true); render(); } }, h('b', { textContent: x.name }), h('span', { textContent: `허가 기다림 ${board.waiting(x.id).length}명` }))),
    ...list.map(m => { const w = board.find(m.worker); return h('button', { type: 'button', className: `said${hot(m) ? ' hot' : ''}`, onclick: () => openSaid(m) }, h('b', { textContent: `${siteOf(w.site).name} · ${w.name}` }), h('small', { textContent: agoText(m.at, now) }), h('span', { textContent: `${m.media ? '[사진] ' : ''}${m.text}` })); }), ...(list.length ? [] : [h('p', { className: 'empty', textContent: '아직 들어온 말이 없어요. 근무자가 말하면 행사장 이름, 근무자 이름과 함께 여기에 떠요.' })])]);
}
/** 지정 관리 중에 다른 행사장에서 난 긴급은 한 줄로만 알린다 */
function drawOff(m) {
  $('offUrgent').hidden = !m; if (!m) return; const w = board.find(m.worker);
  setKids($('offUrgent'), [h('b', { textContent: `다른 행사장 긴급 · ${siteOf(w.site).name} ${w.name}` }), ...(m.reply || quiet === m.id ? [] : [h('button', { type: 'button', textContent: '소리 끄기', onclick: () => { quiet = m.id; pressing = false; render(); } })]), h('button', { type: 'button', textContent: '가서 보기', onclick: () => { quiet = m.id; openSaid(m); } })]);
}
$('scopeAll').onclick = () => seeWhole(); $('scopeOne').onclick = () => { if (whole) { setSite(site); if (small()) openPanel(false); } else openSites($('siteCard').hidden); };
function seeMany(ids) { whole = false; many = new Set(ids.length > 1 ? ids : []); openSites(false); if (!many.size) return setSite(site); const list = manySites().filter(x => x.center); if (list.length) { const b = new maplibregl.LngLatBounds(); list.forEach(x => b.extend(ll(x.center))); T.map.fitBounds(b, { padding: { top: 250, bottom: 150, left: 90, right: 90 }, maxZoom: 15, duration: 0, pitch: 0 }); } if (small()) openPanel(false); render(); }
function drawMany() {
  for (const id of many) if (!S.sites.some(x => x.id === id)) many.delete(id); if (many.size < 2) many.clear(); $('manyCard').hidden = !many.size || !$('siteCard').hidden || !$('find').hidden; document.body.classList.toggle('multi', !!many.size);
  if (many.size) setKids($('manyCard'), [h('div', { className: 'head' }, h('b', { textContent: `행사장 ${many.size}곳` }), h('button', { type: 'button', textContent: '전체 보기', onclick: () => seeMany([...many]) }), h('button', { type: 'button', textContent: '한 곳만', onclick: () => seeMany([]) })), ...manySites().map(x => { const t = tally(x), b = h('button', { type: 'button', className: `one${t.hot ? ' hot' : ''}`, onclick: () => stepIn(x) }, h('b', { textContent: x.name }), h('small', { textContent: tallyText(t) })); b.setAttribute('aria-pressed', x === site); return b; })]);
  T.sites?.(manySites().filter(x => x.center).map(x => ({ x, ...tally(x) })));
}
/** 함께 보다가 한 행사장으로 가까이 간다. 실내 도면은 따로 열어야 한다 */
function stepIn(x) { if (whole) { many.clear(); setSite(x); if (small()) openPanel(false); return; } if (x.kind === 'indoor') { many.clear(); return setSite(x); } setSite(x); }
function drawSites() {
  if ($('siteCard').hidden) return; const pick = new Set(pickSites ?? many), want = $('siteFind').value.replace(/\s/g, '').toLowerCase(), hits = S.sites.filter(x => !want || x.name.replace(/\s/g, '').toLowerCase().includes(want)); $('siteFind').hidden = S.sites.length < 2;
  if (want) return void (setKids($('siteList'), hits.length ? hits.flatMap(siteReport) : [h('p', { className: 'empty', textContent: '그 이름의 행사장이 없어요.' })]), drawCo());
  setKids($('siteList'), S.sites.length > 1 ? [h('p', { className: 'lab', textContent: '이름을 누르면 그 행사장으로 가요. 네모를 누르면 함께 볼 행사장이 돼요.' }), ...S.sites.map(x => { const t = tally(x), c = h('button', { type: 'button', className: 'tick', textContent: pick.has(x.id) ? '✓' : '', onclick: () => { pick.has(x.id) ? pick.delete(x.id) : pick.add(x.id); pickSites = pick; pressing = false; drawSites(); } }); c.setAttribute('role', 'checkbox'); c.setAttribute('aria-checked', pick.has(x.id)); c.setAttribute('aria-label', `${x.name} 함께 보기`); return h('div', { className: `siteRow${x === site ? ' now' : ''}` }, c, h('button', { type: 'button', className: 'hit', onclick: () => { many.clear(); openSites(false); setSite(x); } }, h('b', { textContent: x.name }), h('small', { textContent: tallyText(t) }))); }),
    h('div', { className: 'pair' }, h('button', { type: 'button', className: 'plain', textContent: pick.size === S.sites.length ? '모두 풀기' : '모두 고르기', onclick: () => { pickSites = new Set(pick.size === S.sites.length ? [] : S.sites.map(x => x.id)); pressing = false; drawSites(); } }), h('button', { type: 'button', className: 'main', disabled: pick.size < 2, textContent: pick.size < 2 ? '두 곳부터 돼요' : `${pick.size}곳 함께 보기`, onclick: () => seeMany([...pick]) }))] : []);
  drawCo();
}
let pickSites = null;
/** 행사장 하나의 근무 사항: 인원, 누가 어디에서, 처리할 일 */
function siteReport(x) {
  const t = tally(x), crewAt = S.workers.filter(w => w.site === x.id && !['waiting', 'refused', 'blocked', 'left'].includes(w.status)).sort((a, b) => awakeNow(b) - awakeNow(a)), log = S.log.filter(m => m.from === 'worker' && board.find(m.worker)?.site === x.id), open = log.filter(m => m.open).length, last = log.at(-1);
  return [h('div', { className: 'report' }, h('b', { textContent: x.name }), h('small', { textContent: tallyText(t) }), ...crewAt.map(w => h('p', { className: awakeNow(w) ? 'up' : '' }, h('b', { textContent: w.name }), ` ${postName(w.post)}${layered(x) && w.pos ? ` · ${floorName(x, board.floorOf(w.id))}` : ''} · ${awakeNow(w) ? STATUS[w.status] : '꺼짐'}`)), ...(crewAt.length ? [] : [h('p', { textContent: '아직 근무자가 없어요' })]), ...(open ? [h('p', { textContent: `답을 기다리는 메시지 ${open}건` })] : []), ...(last ? [h('p', { textContent: `마지막 메시지 ${clock(last.at)} ${board.find(last.worker).name}: ${last.text}` })] : []), h('div', { className: 'pair' }, h('button', { type: 'button', className: 'main', textContent: '지도로 가기', onclick: () => { many.clear(); openSites(false); setSite(x); } }), h('button', { type: 'button', className: 'plain', textContent: '일지 보기', onclick: () => { openSites(false); setSite(x); go('journal'); } })))];
}
$('siteFind').oninput = () => drawSites();
$('newSite').onclick = () => { const on = $('newBox').hidden; $('newBox').hidden = !on; $('newSite').setAttribute('aria-expanded', on); $('newErr').textContent = ''; if (on) { $('newName').focus(); $('newBox').scrollIntoView({ block: 'nearest' }); } };
$('newFind').onclick = () => { const q = $('newName').value.trim(); if (q.length < 2) return void ($('newErr').textContent = '행사장 이름을 적어 주세요.'); openSites(false); $('newBox').hidden = true; $('newName').value = ''; $('find').hidden = false; $('findText').value = q; $('findForm').requestSubmit(); };
$('newHere').onclick = () => { const n = $('newName').value.trim(); if (!n) return void ($('newErr').textContent = '행사장 이름을 적어 주세요.'); const make = p => { const r = mayMake() ?? board.addSite({ name: n, kind: 'outdoor', center: { lat: p.lat, lng: p.lng } }); if (r.error) return void ($('newErr').textContent = r.error); $('newName').value = ''; $('newBox').hidden = true; openSites(false); setSite(r.site); tab = 'place'; openPanel(true); render(); duoDone(`“${n}”을(를) 등록했어요. 포지션을 넣어 주세요.`, 9000); }; if (boss?.pos) return make(boss.pos); $('newErr').textContent = '내 위치를 찾고 있어요'; navigator.geolocation.getCurrentPosition(g => make({ lat: g.coords.latitude, lng: g.coords.longitude }), () => { $('newErr').textContent = '내 위치를 못 찾았어요. [이름으로 찾아 만들기]를 눌러 주세요.'; }, { enableHighAccuracy: true, timeout: 15000 }); };
$('newMany').onclick = () => { openSites(false); $('newBox').hidden = true; $('find').hidden = false; $('manyVenue').hidden = false; $('manyLines').focus(); };
/** 행사장마다 총괄 여러 명. 1번 총괄만 넣고 뺄 수 있다 */
function drawCo() {
  $('coBox').hidden = !live?.coOf; if (!live?.coOf) return; const first = live.first(site.id), list = live.coOf(site.id), sure = $('coBox').dataset.sure ?? ''; if (coLink?.site === site.id && list.length !== coLink.had) coLink = null; /* 들어왔거나 빠졌다 */
  const row = (text, act) => h('div', { className: 'ask' }, h('span', {}, h('b', { textContent: text })), ...(act ? [act] : [])), twice = (key, label, warn, go) => h('button', { type: 'button', textContent: sure === key ? warn : label, onclick: () => { pressing = false; if (sure !== key) { $('coBox').dataset.sure = key; setTimeout(() => { if ($('coBox').dataset.sure === key) { $('coBox').dataset.sure = ''; drawCo(); } }, 6000); return drawCo(); } $('coBox').dataset.sure = ''; go().catch(e => { console.warn(e?.code ?? e); $('siteErr').textContent = '바꾸지 못했어요. 인터넷을 확인해 주세요.'; }); } });
  const kids = [h('p', { className: 'lab', textContent: '함께 맡는 총괄 · 모든 행사장을 같이 봐요' }), row(first ? '1번 총괄 (나)' : '1번 총괄'), ...list.map((x, i) => row(`${i + 2}번 총괄 ${x.name}${x.me ? ' (나)' : ''}`, first ? twice(x.uid, '빼기', '한 번 더 누르면 빠져요', () => live.dropCo(site.id, x.uid)) : x.me ? twice('me', '그만 맡기', '한 번 더 누르세요', () => live.leaveCo(site.id)) : null))];
  if (!first) kids.push(h('p', { className: 'hint', textContent: '모든 행사장을 보고 근무자를 초대할 수 있어요. 총괄을 넣고 빼는 것은 1번 총괄만 해요.' }));
  else if (coLink?.site === site.id) { const t = `${coLink.name}님, “${site.name}”을(를) 함께 맡아 주세요. 다른 행사장도 모두 볼 수 있어요. 아래를 누르고 구글로 로그인하면 돼요. 한 번만 쓸 수 있고 7일 동안 열려요.\n${coLink.url}`; kids.push(h('p', { className: 'hint', textContent: `${coLink.name}님에게 보낼 링크가 준비됐어요. 그 사람에게만 보내세요.` }), h('div', { className: 'pair' }, h('a', { className: 'main', href: `sms:?body=${encodeURIComponent(t)}`, textContent: '문자로 보내기' }), h('button', { type: 'button', className: 'plain', textContent: '카톡 등으로', onclick: () => shareText(t) }))); }
  if (first) { const i = h('input', { id: 'coWho', maxLength: 20, placeholder: '예: 이총괄' }); i.setAttribute('aria-label', '함께 맡을 총괄 이름'); const go = async () => { const n = i.value.trim(); if (!n) return void ($('siteErr').textContent = '총괄 이름을 적어 주세요.'); i.blur(); try { const url = await live.inviteCo(site, n); coLink = { site: site.id, name: n, url, had: list.length }; $('siteErr').textContent = ''; } catch (e) { console.warn(e?.code ?? e); $('siteErr').textContent = '만들지 못했어요. 관리자가 자물쇠 규칙을 새로 넣어야 해요.'; } pressing = false; $('coBox')._sig = ''; drawCo(); }; i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); go(); } }; kids.push(h('div', { className: 'nameRow' }, i, h('button', { type: 'button', className: 'reg', textContent: '총괄 등록', onclick: go }))); }
  setKids($('coBox'), kids);
}
$('siteName').onclick = () => openSites($('siteCard').hidden); $('siteShut').onclick = () => openSites(false);
$('siteEdit').onsubmit = e => { e.preventDefault(); const r = board.renameSite(site.id, $('siteText').value); if (r.error) return void ($('siteErr').textContent = r.error); document.activeElement?.blur(); openSites(false); duoDone(`행사장 이름을 “${site.name}”(으)로 바꿨어요`); render(); };
$('site').onchange = () => { $('site').blur(); setSite(siteOf($('site').value)); };
$('sKind').onchange = () => { $('sIndoor').hidden = $('sKind').value !== 'indoor'; };
// ---- 근무자 파일로 올리기: 서류에서 포지션·이름·전화번호를 찾아, 확인한 뒤 한꺼번에 등록한다 ----
const same2 = (a, b) => a.replace(/\s/g, '').toLowerCase() === b.replace(/\s/g, '').toLowerCase(), clearSpots = (x, n) => { // 자리를 모르는 새 포지션은 가운데에 겹치지 않게 모아 둔다
  const c = spotOf(x) ?? (() => { const q = T.map.getCenter(); return { lat: q.lat, lng: q.lng }; })(), gap = x.kind === 'indoor' ? Math.min(x.wide, x.tall) / 12 : 14; return Array.from({ length: n }, (_, i) => { const ring = Math.sqrt(i + .5), a = i * 2.4; return metres(c, Math.cos(a) * ring * gap, Math.sin(a) * ring * gap); }); };
$('crewPick').onchange = () => { const f = $('crewPick').files[0]; $('crewPick').value = ''; if (f) readCrew(f); };
/* 노트북에서는 파일을 끌어다 놓아도 된다 */ for (const n of ['dragover', 'drop']) $('tower').addEventListener(n, e => { if (![...(e.dataTransfer?.types ?? [])].includes('Files')) return; e.preventDefault(); if (n === 'drop' && e.dataTransfer.files[0]) readCrew(e.dataTransfer.files[0]); });
async function readCrew(f) {
  const no = text => duoDone(text, 15000);
  if (f.size > 1e7) return no('파일이 너무 커요. 10MB보다 작은 파일을 올려 주세요.');
  let list; try { list = crewRows(await tablesOf(new Uint8Array(await f.arrayBuffer())), herePosts(site.id).map(p => p.name)); } catch (e) { console.warn(e?.message); return no(/^image\//.test(f.type) ? '사진 속 글자는 아직 읽을 수 없어요. 엑셀이나 워드 파일로 올려 주세요.' : '이 파일은 읽을 수 없어요. 엑셀(.xlsx), 워드(.docx), 한글(.hwp, .hwpx), CSV로 올려 주세요. 옛날 엑셀(.xls)과 PDF, 암호가 걸린 파일은 다른 이름으로 저장해서 올려 주세요.'); }
  if (!list.length) return no('이 파일에서 근무자를 찾지 못했어요. 맨 윗줄에 “포지션, 이름, 전화번호”가 있는지 확인해 주세요.'); showCrewFile(f.name, list);
}
function showCrewFile(file, list) {
  const at = site, have = (n, t) => S.workers.some(w => w.site === at.id && !['left', 'refused'].includes(w.status) && w.name === n && (!t || w.phone === t)) || S.roster.some(e => e.site === at.id && !e.used && e.name === n && (!t || e.phone === t));
  const field = (value, label, max) => { const i = h('input', { value, maxLength: max }); i.setAttribute('aria-label', label); if (label === '전화번호') { i.type = 'tel'; i.inputMode = 'tel'; } i.oninput = check; return i; };
  const rows = list.map(p => { const on = h('input', { type: 'checkbox', checked: true, onchange: check }), post = field(p.post, '포지션', 20), name = field(p.name, '이름', 20), phone = field(p.phone, '전화번호', 20), note = h('small'), el = h('div', { className: 'fileRow' }, on, h('div', {}, h('div', { className: 'three' }, post, name, phone), note)); on.setAttribute('aria-label', `${p.name} 등록하기`); return { on, post, name, phone, note, el, src: p, first: true }; });
  const go = h('button', { type: 'button', className: 'main' }), msg = h('p', { className: 'err', role: 'alert' }), box = $('crewFile');
  function check() {
    const posts = herePosts(at.id); let ready = 0, fresh = new Set();
    for (const w of rows) { const post = w.post.value.trim(), name = w.name.value.trim(), tel = w.phone.value.trim(), twice = have(name, telOf(tel)); if (w.first) { w.first = false; if (twice) w.on.checked = false; }
      w.bad = !name ? '이름을 적어 주세요' : tel && !telOf(tel) ? '전화번호를 확인해 주세요' : ''; const known = !post || posts.some(p => same2(p.name, post)); if (w.on.checked && !w.bad) { ready++; if (!known) fresh.add(post.replace(/\s/g, '').toLowerCase()); }
      const t = w.bad || [twice ? '이미 등록된 사람이에요' : '', !post ? '포지션은 나중에 정해요' : known ? '' : '새 포지션', tel ? '' : '번호가 없어서 문자는 못 보내요'].filter(Boolean).join(' · '); if (w.note.textContent !== t) w.note.textContent = t; w.el.classList.toggle('bad', !!w.bad && w.on.checked); w.el.classList.toggle('off', !w.on.checked); }
    go.textContent = `${ready}명 등록하기${live ? ' · 문자 보내기' : ''}${fresh.size ? ` · 새 포지션 ${fresh.size}개` : ''}`; go.disabled = !ready;
  }
  go.onclick = () => {
    const wrong = rows.filter(w => w.on.checked && w.bad); if (wrong.length) { msg.textContent = `빨간 줄 ${wrong.length}개를 고치거나 네모를 꺼 주세요.`; return wrong[0].el.scrollIntoView({ block: 'center' }); }
    const take = rows.filter(w => w.on.checked), made = new Map(), names = [...new Map(take.filter(w => w.post.value.trim()).map(w => [w.post.value.trim().replace(/\s/g, '').toLowerCase(), w.post.value.trim()])).values()].filter(n => !herePosts(at.id).some(p => same2(p.name, n))), spots = clearSpots(at, names.length), lost = [], fresh2 = []; let n = 0;
    names.forEach((name, i) => { const q = board.addPost(at.id, { name, ...spots[i], ...(layered(at) && { f: seeF(at) }) }); if (q.post) { made.set(name, q.post); const chip = (at.names ?? []).find(c => same2(c, name)); if (chip) board.dropName(at.id, chip); } });
    for (const w of take) { const blank = !w.post.value.trim(), post = blank ? { id: live ? 'self' : herePosts(at.id)[0]?.id } : herePosts(at.id).find(p => same2(p.name, w.post.value.trim())), info = { name: w.name.value.trim(), phone: telOf(w.phone.value), post: post?.id, site: at.id }, q = post?.id ? live ? board.enroll(info) : board.add(info) : { error: '포지션을 못 만들었어요.' }; if (q.error) lost.push(`${info.name}: ${q.error}`); else { n++; if (q.entry?.phone) fresh2.push(q.entry.id); } }
    // 교대자·근무시간 칸이 있으면 교대표까지
    const postAt = v => herePosts(at.id).find(p => same2(p.name, v)), byRelief = new Map(); for (const w of take) if (w.src.relief) { const p = postAt(w.post.value.trim()); if (!p) continue; for (const r of w.src.relief.split(/\s*[,/·]\s*/).filter(Boolean)) { const g = byRelief.get(r) ?? { posts: [], people: [] }; if (!g.posts.includes(p.id)) { g.posts.push(p.id); g.people.push(w.name.value.trim()); } byRelief.set(r, g); if (!have(r, '')) { const info = { name: r, phone: '', post: p.id }, q = live ? board.enroll(info) : board.add(info); if (!q.error) n++; } } }
    const timed = take.filter(w => w.src.from && postAt(w.post.value.trim())), relief = [...byRelief]; if (timed.length > 1) { S.shifts = [...(S.shifts ?? []).filter(g => g.site !== at.id || !g.rows), { id: `t${Date.now().toString(36)}`, site: at.id, rows: timed.map(w => ({ post: postAt(w.post.value.trim()).id, name: w.name.value.trim(), from: w.src.from, to: w.src.to })) }]; }
    S.rev++; shut(); $('fPost').replaceChildren(...herePosts(at.id).map(p => new Option(p.name, p.id))); if (relief.length && !timed.length) { fillShift({ posts: relief[0][1].posts, people: [...relief[0][1].people, relief[0][0]] }); tab = 'place'; openPanel(true); render(); $('shiftBox').scrollIntoView(); return duoDone(`${n}명을 등록했어요. 서류의 교대자로 교대표를 채워 두었어요. 근무 시간을 보고 [교대 시작]을 누르세요.${relief.length > 1 ? ` 다른 교대자 ${relief.slice(1).map(x => x[0]).join(', ')}은(는) [+ 교대표 만들기]로 넣어 주세요.` : ''}`, 20000); } tab = live ? 'gate' : 'people'; openPanel(true); render(); if (live) $('roster').scrollIntoView(); if (fresh2.length) openSend(fresh2); duoDone(`${n}명을 등록했어요.${made.size ? ` 새 포지션 ${made.size}개는 가운데에 모아 두었으니 [행사장] 칸에서 자리를 옮겨 주세요.` : ''}${lost.length ? ` 못 한 것 ${lost.length}명 (${lost[0]})` : ''}`, 20000);
  };
  const shut = () => { box.hidden = true; box.replaceChildren(); }, all = h('button', { type: 'button', className: 'plain', textContent: '모두 끄기', onclick: () => { const on = rows.some(w => w.on.checked); rows.forEach(w => { w.on.checked = !on; }); all.textContent = on ? '모두 켜기' : '모두 끄기'; check(); } });
  box.replaceChildren(h('div', { className: 'fileHead' }, h('b', { textContent: `서류에서 ${list.length}명을 찾았어요` }), h('p', { className: 'hint', textContent: `${file} → ${at.name}. 맞는지 보고, 틀린 곳은 눌러서 고치세요. 파일은 이 휴대폰 밖으로 나가지 않아요.` }), all), h('div', { className: 'fileRows' }, ...rows.map(w => w.el)), h('div', { className: 'fileFoot' }, h('p', { className: 'hint', textContent: '본인에게 먼저 알리고 등록해 주세요. 근무자는 링크를 열 때 개인정보 동의를 직접 체크해요.' }), msg, h('div', { className: 'pair' }, h('button', { type: 'button', className: 'plain', textContent: '취소', onclick: shut }), go)));
  check(); box.hidden = false; box.querySelector('.fileRows').scrollTop = 0;
}
$('crewUp').onclick = () => $('crewPick').click(); $('crewBlank').onclick = () => { const a = h('a', { download: '근무자_양식.csv', href: URL.createObjectURL(new Blob(['\ufeff포지션,이름,전화번호\r\n정문,홍길동,010-0000-0000\r\n'], { type: 'text/csv' })) }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
// ---- 행사장 도면 파일: 지금 행사장에 도면을 깔거나 바꾼다. 도로 지도로 언제든 되돌릴 수 있다 ----
let planDraft = null; const wasAt = new Map(); // 도면을 깔기 전 포지션 자리
const openPic = async f => { try { return await createImageBitmap(f); } catch { const u = URL.createObjectURL(f), i = new Image(); try { i.src = u; await i.decode(); return i; } finally { setTimeout(() => URL.revokeObjectURL(u), 3000); } } };
function drawPlanBox() {
  const ind = site.kind === 'indoor', url = planDraft?.site === site.id ? planDraft.plan.url : ind ? planOf(site, seeF(site))?.url : null, sig = `${site.id}/${ind}/${url?.length}/${seeF(site)}/${!!site.plan}/${!!site.lay}`; if ($('planBox').dataset.sig === sig) return; $('planBox').dataset.sig = sig; const draft = planDraft?.site === site.id;
  $('planNow').textContent = draft ? '지도와 하나로 보려면 [지도 위에 겹쳐 하나로 보기]를, 도면만 크게 보려면 가로 길이를 적고 [도면만 보기로 바꾸기]를 누르세요.' : site.lay && !ind ? '도면이 지도 위에 겹쳐져 있어요.' : ind ? `지금 ${layered(site) ? `${floorName(site, seeF(site))} ` : ''}도면이 깔려 있어요. 새 파일을 올리면 바뀌어요.` : '지금은 도로 지도로 보고 있어요. 도면을 올리면 이 행사장이 도면으로 바뀌어요.';
  $('planPic').hidden = !url; if (url) $('planPic').src = url; $('planSize').hidden = !draft || ind && seeF(site) !== (site.f0 ?? 1); $('planGo').hidden = $('planNo').hidden = !draft; $('planOver').hidden = !draft && !site.plan || !!site.lay && !draft && !ind || ind && layered(site); $('planFix').hidden = draft || ind || !site.lay; $('planRoad').hidden = draft || !ind && !site.plan; $('planRoad').textContent = ind ? '도로 지도로 되돌리기' : '올려 둔 도면으로 보기'; if (draft && !$('planWide').value) $('planWide').value = Math.round(site.wide || 100);
}
$('planFile').onchange = async () => {
  const f = $('planFile').files[0]; $('planFile').value = ''; if (!f) return; $('planErr').textContent = ''; if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') return void ($('planErr').textContent = 'PDF는 아직 바로 못 올려요. 도면을 화면에 띄워 캡처한 사진이나 JPG·PNG로 올려 주세요.'); if (f.size > 3e7) return void ($('planErr').textContent = '파일이 너무 커요. 30MB보다 작은 파일을 올려 주세요.');
  let i; try { i = await openPic(f); } catch { return void ($('planErr').textContent = '이 파일은 열 수 없어요. JPG나 PNG 도면을 올려 주세요.'); }
  const f1 = site.kind === 'indoor' && seeF(site) !== (site.f0 ?? 1), plan = f1 ? planFrom((c, w, hh) => { const k = Math.min(w / i.width, hh / i.height); c.drawImage(i, (w - i.width * k) / 2, (hh - i.height * k) / 2, i.width * k, i.height * k); }, 1300, Math.round(1300 * site.tall / site.wide)) : planFrom((c, w, hh) => c.drawImage(i, 0, 0, w, hh), i.width, i.height);
  planDraft = { site: site.id, f: f1 ? seeF(site) : null, plan }; $('planWide').value = ''; drawPlanBox();
};
$('planOver').onclick = () => { const d = planDraft?.site === site.id ? planDraft : null; if (d) { site.plan = d.plan; site.lay = null; planDraft = null; $('planErr').textContent = ''; } startLay(); }; $('planFix').onclick = startLay;
$('planNo').onclick = () => { planDraft = null; $('planErr').textContent = ''; drawPlanBox(); };
$('planGo').onclick = () => {
  const d = planDraft, x = site; if (d?.site !== x.id) return; const wide = Number($('planWide').value);
  if (d.f) { const v = x.floors.find(y => y.f === d.f); if (v) v.plan = d.plan; } else {
    if (!(wide >= 5 && wide <= 2000)) return void ($('planErr').textContent = '가로 길이를 5~2000미터로 적어 주세요.'); const list = herePosts(x.id).filter(p => p.lat != null), mid = k => (Math.min(...list.map(p => p[k])) + Math.max(...list.map(p => p[k]))) / 2, c = x.kind === 'indoor' ? x.center : list.length ? { lat: mid('lat'), lng: mid('lng') } : x.center ?? (() => { const q = T.map.getCenter(); return { lat: q.lat, lng: q.lng }; })(), tall = wide * d.plan.ratio, next = { center: c, wide, tall };
    if (list.some(p => !inPlan(next, p))) {
      if ($('planGo').dataset.sure !== x.id) { $('planGo').dataset.sure = x.id; setTimeout(() => { $('planGo').dataset.sure = ''; }, 12000); return void ($('planErr').textContent = `포지션이 도면보다 넓게 퍼져 있어요. 한 번 더 누르면 포지션 ${list.length}개를 도면 안으로 모아 넣어요. 지금 자리로 돌아가려면 앱을 닫기 전에 [도로 지도로 되돌리기]를 누르세요.`); }
      $('planGo').dataset.sure = ''; wasAt.set(x.id, new Map(list.map(p => [p.id, { lat: p.lat, lng: p.lng }]))); const xs = list.map(p => p.lng), ys = list.map(p => p.lat), [l, r2, b, t] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], u = (v, a, z) => z - a < 1e-9 ? 0 : (v - a) / (z - a) - .5; for (const p of list) Object.assign(p, metres(c, u(p.lng, l, r2) * wide * .7, u(p.lat, b, t) * tall * .7)); } // 도면 밖에 있던 포지션은 모양을 지키며 도면 안으로 옮긴다
    Object.assign(x, next, { kind: 'indoor', plan: d.plan, fit: null });
  }
  planDraft = null; $('planErr').textContent = ''; S.rev++; if (small()) openPanel(false); setSite(x); duoDone(`“${x.name}”에 도면을 넣었어요. 포지션 자리가 맞는지 보고, 틀리면 [행사장] 칸에서 옮겨 주세요.`, 14000);
};
$('planRoad').onclick = () => { const back = site.kind === 'indoor' && wasAt.get(site.id); if (back) { for (const p of herePosts(site.id)) if (back.has(p.id)) Object.assign(p, back.get(p.id)); wasAt.delete(site.id); } site.kind = site.kind === 'indoor' ? 'outdoor' : 'indoor'; S.rev++; if (small()) openPanel(false); setSite(site); duoDone(site.kind === 'indoor' ? '도면으로 바꿨어요.' : '도로 지도로 바꿨어요. 도면은 그대로 있어서 언제든 다시 볼 수 있어요.', 9000); };
$('planOpen').onclick = () => { openSites(false); tab = 'place'; openPanel(true); render(); $('planBox').scrollIntoView(); };
$('siteForm').onsubmit = async e => {
  e.preventDefault(); const name = $('sName').value, c = planAt ?? T.map.getCenter(), center = { lat: c.lat, lng: c.lng }, indoor = $('sKind').value === 'indoor', file = $('sFile').files[0], wide = Number($('sWide').value); $('sError').textContent = ''; let r;
  if (indoor && !file) return void ($('sError').textContent = '그린 지도 사진을 골라 주세요.'); if (indoor && !(wide >= 5 && wide <= 2000)) return void ($('sError').textContent = '가로 길이를 5~2000미터로 적어 주세요.');
  if (indoor && name.trim()) { let img; try { img = await createImageBitmap(file); } catch { return void ($('sError').textContent = '이 사진은 열 수 없어요. JPG나 PNG로 골라 주세요.'); } r = addIndoor(name, center, wide, planFrom((x, w, h) => x.drawImage(img, 0, 0, w, h), img.width, img.height)); } else r = board.addSite({ name, kind: 'outdoor', center });
  if (r.error) return void ($('sError').textContent = r.error); e.target.reset(); planAt = null; $('sIndoor').hidden = true; setSite(r.site); $('spotForm').scrollIntoView();
};
/** 총괄의 지금 위치: 이 휴대폰 화면에만 보이고 어디에도 보내지 않는다. 앱을 열면 여기서 시작한다 */
let boss = null;
function bossHere() {
  const zoom = 17, near = () => { const p = herePosts(site.id).filter(q => q.lat != null); return !p.length || p.some(q => distance(q, boss.pos) < 3000); }; $('jump').hidden = false; if (site.kind === 'indoor') T.center(site); else T.center(site, zoom);
  if (!herePosts(site.id).length) { tab = 'place'; openPanel(true); render(); }
  $('toMe').onclick = () => { if (boss) T.map.easeTo({ center: ll(boss.pos), zoom, pitch: tilt() }); else duoDone('내 위치를 아직 못 찾았어요. 위치 허용을 확인해 주세요.'); };
  navigator.geolocation?.watchPosition(g => {
    const pos = { lat: g.coords.latitude, lng: g.coords.longitude }, first = !boss;
    if (first) { const el = h('div', { className: 'boss' }, h('span', { textContent: live?.master ? '관리자 K2' : '나 (총괄)' })); boss = { pos, marker: new maplibregl.Marker({ element: el }).setLngLat(ll(pos)).addTo(T.map) }; } boss.pos = pos; boss.marker.setLngLat(ll(pos)); if (!first) return;
    // 처음에 견본으로 넣었던 행사장을 손대지 않았으면 비우고 내 위치에서 새로 시작한다
    const p = herePosts(site.id), sample = site.name === '이천 도자기 축제 행사장' && p.length === POSTS.length && POSTS.every(q => p.some(x => x.name === q.name && Math.abs(x.lat - q.lat) < 1e-6 && Math.abs(x.lng - q.lng) < 1e-6)) && !here().length && !S.roster.some(e => e.site === site.id);
    if (sample) { S.posts = S.posts.filter(x => x.site !== site.id); site.name = '내 행사장'; S.rev++; tab = 'place'; }
    if (site.kind !== 'indoor' && !herePosts(site.id).length) { site.center = pos; S.rev++; } T.map.jumpTo({ center: ll(pos), zoom, pitch: tilt() }); if (!near()) duoDone(`지금 내 위치예요. “${site.name}”은(는) 다른 곳에 있어요. 아래 [행사장]에서 누르면 볼 수 있어요.`, 12000); render();
  }, e => { if (!boss) duoDone(e.code === 1 ? '위치 허용이 꺼져 있어서 내 위치에서 시작하지 못했어요. 주소창의 자물쇠에서 허용해 주세요.' : '내 위치를 찾고 있어요'); }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
}
const isNew = () => live && /^(내|.+) 행사장$/.test(site.name) && (site.name === '내 행사장' || site.name === `${live.org?.name} 행사장`);
$('uGo').onclick = () => { const r = board.renameSite(site.id, $('uName').value); $('nError').textContent = r.error ?? ''; if (r.error) return duoDone(r.error); $('uName').value = ''; document.activeElement?.blur(); duoDone(`“${site.name}”(으)로 정했어요. 이제 포지션을 넣어 주세요.`); render(); };
$('spotMe').onclick = () => { const name = $('pName').value.trim(), who = $('pWho').value.trim(); if (!name) return void ($('pError').textContent = '포지션 이름을 적어 주세요.'); const put = p => { if (site.kind === 'indoor' && !inPlan(site, p)) return void ($('pError').textContent = '실내 지도에서는 지도를 눌러 넣어 주세요.'); const e = putPost(name, who, p); $('pError').textContent = e ?? ''; if (!e) { duoDone(`지금 서 있는 곳에 “${name}”을(를) 넣었어요`); document.activeElement?.blur(); } render(); }; if (boss) return put(boss.pos); $('pError').textContent = '내 위치를 찾고 있어요'; navigator.geolocation.getCurrentPosition(g => put({ lat: g.coords.latitude, lng: g.coords.longitude }), () => { $('pError').textContent = '내 위치를 못 찾았어요. 지도에서 눌러 주세요.'; }, { enableHighAccuracy: true, timeout: 15000 }); };
$('dropAll').onclick = () => { const b = $('dropAll'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '한 번 더 누르면 포지션이 모두 지워져요'; return setTimeout(() => { delete b.dataset.sure; b.textContent = '포지션 모두 지우고 새로 넣기'; }, 7000); } delete b.dataset.sure; b.textContent = '포지션 모두 지우고 새로 넣기'; const kept = herePosts(site.id).map(p => board.dropPost(p.id).error).filter(Boolean); $('nError').textContent = kept.length ? `${kept.length}개는 못 지웠어요. ${kept[0]}` : '모두 지웠어요. 새로 넣어 주세요.'; $('fPost').replaceChildren(...herePosts(site.id).map(p => new Option(p.name, p.id))); render(); };
/** 포지션 하나를 넣고, 근무자 이름을 적었으면 함께 등록한다 */
// ---- 포지션을 누르면: 지금 근무자, 초대한 사람, 시작 시간. [수정]으로 다른 사람으로 바꾼다 ----
let postOpen = null, postSwap = null; const cameToday = (w, p = board.post(w.post)) => { const hm = startOf(siteOf(w.site), p), t = Date.now(), m = S.log.findLast(x => x.worker === w.id && x.kind === '도착' && cameFor(hm, t, x.at)); return m?.at ?? (siteOf(w.site).kind !== 'indoor' && isNear(w.pos, p) ? w.seen ?? t : null); };
let carAdd = false; /** 포지션 칸: 들어올 차량 */
function carKids(p, again) {
  const list = (S.cars ?? []).filter(c => c.post === p.id), wait = list.filter(c => !c.in), done = list.length - wait.length, i = h('input', { placeholder: '예: 12가 3456, 34나 7890', maxLength: 400 }); i.setAttribute('aria-label', '들어올 차량 번호');
  return [...(list.length ? [h('p', { className: 'lab', textContent: `들어올 차량 ${wait.length}대${done ? ` · 들어온 차 ${done}대` : ''}` }), h('div', { className: 'chips' }, ...wait.map(c => h('button', { type: 'button', className: 'chip', ariaLabel: `${c.plate} 들어온 것으로 지우기`, textContent: `${c.label ? `${c.label} ` : ''}${c.plate} ✕`, onclick: () => { markCar(c.id, Date.now()); again(); } })))] : []), ...(carAdd ? [h('div', { className: 'nameRow' }, i, h('button', { type: 'button', className: 'reg', textContent: '올리기', onclick: () => { const v = platesIn(i.value); if (!v.length) return void (i.placeholder = '번호 네 자리를 꼭 넣어 주세요'); i.blur(); carAdd = false; duoDone(addCars(v, [p], /vip/i.test(p.name) ? 'VIP' : ''), 9000); again(); } }))] : [h('button', { type: 'button', className: 'plain', textContent: '+ 들어올 차량', onclick: () => { carAdd = true; again(); } })])];
}
function openPost(p) { carAdd = false; if (!p) return; postOpen = p.id; postSwap = null; closePin(); $('postCard')._sig = ''; if (small()) openPanel(false); render(); }
function drawPost() {
  const p = postOpen && board.post(postOpen), box = $('postCard'); box.hidden = !p || whole || !!placing || p.site !== site.id; if (box.hidden) { if (!placing) postOpen = null; return; } if (box.contains(document.activeElement) && ['INPUT', 'SELECT'].includes(document.activeElement.tagName)) return;
  const o = onPost(p), shut = () => { postOpen = postSwap = null; render(); }, again = () => { pressing = false; box._sig = ''; render(); }, line = (x, soon) => h('div', { className: 'who' }, h('span', {}, h('b', { textContent: x.name }), h('small', { textContent: soon ? '초대함 · 아직 안 들어왔어요' : cameToday(x, p) ? `도착 ${clock(cameToday(x, p))}` : awakeNow(x) ? `${STATUS[x.status]} · 아직 도착 전` : '앱이 꺼져 있어요' })), h('button', { type: 'button', textContent: '수정', onclick: () => { postSwap = postSwap === x.id ? null : x.id; again(); } }), ...(x.phone ? [h('a', { href: soon && live ? `sms:${x.phone}?body=${encodeURIComponent(cardText(x))}` : `tel:${x.phone}`, textContent: soon ? '문자' : '전화' })] : []));
  const old = postSwap && postSwap !== 'new' ? board.find(postSwap) ?? S.roster.find(e => e.id === postSwap) : null, form = [];
  if (postSwap) {
    const pick = h('select', {}, new Option('있는 근무자 고르기', ''), ...here().filter(w => w.post !== p.id && !['waiting', 'refused', 'blocked', 'left'].includes(w.status)).map(w => new Option(`${w.name} (${postName(w.post)})`, w.id))), name = h('input', { placeholder: '새 근무자 이름', maxLength: 20 }), phone = h('input', { type: 'tel', inputMode: 'tel', placeholder: '전화번호', maxLength: 16 }), out = h('input', { type: 'checkbox', checked: true }), msg = h('p', { className: 'err', role: 'alert' }); pick.setAttribute('aria-label', '있는 근무자 고르기'); name.setAttribute('aria-label', '새 근무자 이름'); phone.setAttribute('aria-label', '새 근무자 전화번호');
    form.push(h('div', { className: 'swap' }, h('p', { className: 'lab', textContent: old ? `${old.name}님 대신 넣을 사람` : '이 포지션에 넣을 사람' }), pick, h('div', { className: 'nameRow' }, name, phone), ...(old ? [h('label', { className: 'tickRow' }, out, h('span', { textContent: `${old.name}님은 이 포지션에서 빼기` }))] : []), msg, h('button', { type: 'button', className: 'main', textContent: old ? '이 사람으로 바꾸기' : '넣기', onclick: () => {
      const w = pick.value && board.find(pick.value), n = name.value.trim(), t = Date.now(); if (!w && !n) return void (msg.textContent = '근무자를 고르거나 새 이름을 적어 주세요.'); let sms = null;
      if (!w) { const q = live ? board.enroll({ name: n, phone: phone.value, post: p.id }) : board.add({ name: n, phone: phone.value, post: p.id }); if (q.error) return void (msg.textContent = q.error); sms = q.entry; } else board.assign(w.id, p.id, t);
      if (old && out.checked) { if (S.roster.includes(old)) S.roster = S.roster.filter(e => e !== old); else board.assign(old.id, 'self', t); } S.rev++; postSwap = null; document.activeElement?.blur(); duoDone(`${p.name}에 ${w?.name ?? n}님을 넣었어요.${sms?.phone ? ' [문자]를 눌러 초대해 주세요.' : ''}`, 9000); again();
    } })));
  }
  const time = h('input', { type: 'time', value: p.start || '' }); time.setAttribute('aria-label', `${p.name} 근무 시작 시간`); time.onchange = () => { board.setStart(p.site, p.id, time.value); time.blur(); again(); };
  setKids(box, [h('div', { className: 'head' }, h('b', { textContent: p.name }), h('button', { type: 'button', ariaLabel: '닫기', textContent: '✕', onclick: shut })), ...(o.empty ? [h('p', { textContent: '지금 근무자가 없어요.' })] : [...o.crewAt.map(w => line(w, false)), ...o.soon.map(e => line(e, true))]), ...form, ...(postSwap ? [] : [h('button', { type: 'button', className: 'plain', textContent: '+ 근무자 넣기', onclick: () => { postSwap = 'new'; again(); } })]),
    ...carKids(p, again), h('label', { className: 'timeRow' }, h('span', { textContent: `근무 시작${p.start ? '' : site.start ? ` (전체 ${timeText(site.start)})` : ''}` }), time), h('div', { className: 'pair' }, h('button', { type: 'button', className: 'plain', textContent: '자리 옮기기', onclick: () => { placing = { name: p.name, move: p.id }; postOpen = null; render(); } }), h('button', { type: 'button', className: 'plain', textContent: '이름 고치기', onclick: () => { postOpen = null; tab = 'place'; openPanel(true); render(); [...$('nameList').querySelectorAll('input')].find(i => i.value === p.name)?.scrollIntoView({ block: 'center' }); } }))]);
}
/** [행사장] 칸 맨 위: 등록한 행사장이 쭉 나오고, 누르면 그곳으로 간다 */
function drawSiteRows() {
  setKids($('siteRows'), S.sites.map(x => { const t = tally(x), b = h('button', { type: 'button', className: `go${x === site ? ' now' : ''}`, onclick: () => { many.clear(); setSite(x); if (small()) openPanel(false); duoDone(`${x.name}(으)로 왔어요`); } }, h('b', { textContent: x.name }), h('small', { textContent: `${x === site ? '지금 보는 곳 · ' : ''}${x.start ? `${timeText(x.start)} 시작 · ` : ''}${tallyText(t)}` })); return b; }));
  const box = $('dutyRows'), list = herePosts(site.id); if ($('dutyBox').contains(document.activeElement) && document.activeElement.tagName !== 'BUTTON') return; $('dutyAll').value = site.start || ''; $('faqText').value = site.faq || '';
  setKids(box, list.map(p => { const i = h('input', { type: 'time' }); i.setAttribute('value', p.start || ''); i.onchange = () => { board.setStart(p.site, p.id, i.value); i.blur(); render(); }; i.setAttribute('aria-label', `${p.name} 시작 시간`); return h('label', { className: 'timeRow' }, h('span', { textContent: p.name }), i); }));
}
$('dutyAll').onchange = () => { board.setStart(site.id, null, $('dutyAll').value); $('dutyAll').blur(); duoDone(site.start ? `${site.name} 근무 시작을 ${timeText(site.start)}로 정했어요. 5분 전까지 안 온 사람을 알려 드려요.` : '근무 시작 시간을 지웠어요.', 9000); render(); };
$('faqSave').onclick = () => { site.faq = $('faqText').value.trim().slice(0, 4000); S.rev++; document.activeElement?.blur(); duoDone('물어보기에 넣었어요. 근무자가 물으면 이 답이 나와요.'); render(); };
/** 내보내기: 근무를 끝내고 지도에서 뺀다. 기록은 남고, 다시 들어오려면 허락받아야 한다 */
let outSure = null; const outButton = w => h('button', { type: 'button', className: 'out', textContent: outSure === w.id ? `한 번 더 누르면 ${w.name}님을 내보내요` : '내보내기', onclick: () => { pressing = false; if (outSure !== w.id) { outSure = w.id; setTimeout(() => { if (outSure === w.id) { outSure = null; render(); } }, 6000); return render(); } outSure = selected = calling = null; walks.delete(w.id); rescue.delete(w.id); if (w === me) stopGuide(); board.checkout(w.id); S.rev++; duoDone(`${w.name}님을 내보냈어요. 보낸 메시지와 기록은 남아 있어요.`, 9000); render(); } });
// ---- 이름을 누르면: 그 사람 자리로 가서 그 사람만 보이고 바로 말한다 ----
function openTalk(w, listenNow = true) {
  if (!w) return; if (w.site !== site.id || whole) setSite(siteOf(w.site), true); dropRec(); talkMode = talkHear = null; talkTo = selected = w.id; talkHot = board.emergency()?.id ?? null; crewOpen = false; postOpen = null; $('talkCard')._sig = ''; $('talkCard').replaceChildren(); pressing = false; if (small()) openPanel(false); if (document.body.dataset.view !== 'tower') go('tower'); const spot = w.pos ?? board.post(w.post);
  document.body.classList.add('talking'); render(); fitPanel(); if (site.kind === 'indoor') { if (layered(site)) viewing.set(site.id, board.floorOf(w.id)); } else if (spot?.lat != null) T.map.easeTo({ center: ll(spot), zoom: Math.max(T.map.getZoom(), 17), offset: [0, 0] }); if (listenNow && awakeNow(w)) $('talkCard').querySelector('.mic')?.click();
}
let talkHot = null; function shutTalk() { talkTo = null; talkHear = null; dropRec(); $('talkCard').replaceChildren(); $('talkCard')._sig = ''; selected = null; }
function drawTalk() {
  const alarm = board.emergency(); if (talkTo && alarm && alarm.id !== talkHot && !alarm.reply) shutTalk(); // 새 긴급이 오면 말하던 칸을 닫아 긴급 글씨를 가리지 않는다
  const w = talkTo && board.find(talkTo); $('talkCard').hidden = !w || whole; document.body.classList.toggle('talking', !!w && !whole); $('talkCard').classList.toggle('hush', talkHear !== null && !!w?.pos); if (!w) { talkTo = null; return; } const up = ['placed', 'moving'].includes(w.status), hot = board.urgentsOf(w.id).at(-1);
  const sent = (text, clip) => { if (up) callWorker(w, text, clip); else board.leave(w.id, text, Date.now()); duoDone(`${w.name}님에게만 ${up ? '보냈어요' : '남겼어요. 앱을 열면 보여요'}: “${text}”`, 4000); $('talkCard')._sig = ''; render(); }, mic = h('button', { type: 'button', className: 'mic', textContent: '말하기', ariaLabel: `${w.name}님에게 말하기` }), mode = v => () => { pressing = false; dropRec(); talkHear = null; talkMode = talkMode === v ? null : v; $('talkCard')._sig = ''; render(); if (talkMode === 'text') $('talkCard').querySelector('input')?.focus(); };
  mic.onclick = () => { if (!mic.classList.contains('on')) { talkHear = ''; talkMode = null; } speakIn(mic, t => { talkHear = t; render(); }, (t, clip) => { talkHear = null; mic.textContent = '말하기'; if (t === null) { talkMode = null; return mode('text')(); } if (t.trim()) sent(t, clip); else render(); }); if (mic.classList.contains('on')) mic.textContent = w.pos ? '듣는 중' : `${w.name}님에게 말하세요`; render(); };
  const text = h('input', { maxLength: 200, placeholder: `${w.name}님에게 보낼 말` }); text.setAttribute('aria-label', `${w.name}님에게 보낼 말`);
  setKids($('talkCard'), [h('div', { className: 'line' }, mic, ...(hot ? [h('button', { type: 'button', className: 'solve', textContent: '해결됨', onclick: () => solve(hot) })] : []), h('button', { type: 'button', textContent: '글', ariaLabel: '글로 보내기', onclick: mode('text') }), h('button', { type: 'button', textContent: '⋯', ariaLabel: '더 보기', onclick: mode('more') }), h('button', { type: 'button', textContent: '✕', ariaLabel: '닫고 모두 보기', onclick: () => { shutTalk(); render(); } })),
    ...(talkMode === 'text' ? [h('form', { className: 'speak', onsubmit: e => { e.preventDefault(); const v = text.value.trim(); text.value = ''; text.blur(); if (v) { talkMode = null; sent(v); } } }, text, h('button', { textContent: '보내기' }))] : []),
    ...(talkMode === 'more' ? [h('small', { textContent: `${postName(w.post)} · ${awakeNow(w) ? STATUS[w.status] : '앱이 꺼져 있어요'}${cameToday(w) ? ` · 도착 ${clock(cameToday(w))}` : ''}` }), h('div', { className: 'acts' }, h('button', { type: 'button', textContent: '오간 말', onclick: () => openDiary(w.id) }), h('button', { type: 'button', textContent: '정보·지시', onclick: () => { shutTalk(); selected = w.id; tab = 'people'; openPanel(true); render(); document.querySelector('.person.open')?.scrollIntoView({ block: 'nearest' }); } }), ...(w.phone ? [h('a', { href: `tel:${w.phone}`, textContent: '전화' })] : []), outButton(w))] : [])]);
}
// ---- 도면을 지도 위에 겹쳐 하나로 ----
/** 도면의 흰 바탕을 비운다. 선과 색만 지도 위에 남는다 */
const clearing = new Map(); function clearPlan(plan) {
  const had = clearing.get(plan.url); if (had) return had.url; const one = { url: '' }; if (clearing.size > 8) clearing.clear(); clearing.set(plan.url, one); const i = new Image();
  i.onload = () => { const c = Object.assign(document.createElement('canvas'), { width: i.naturalWidth, height: i.naturalHeight }), x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), p = d.data; for (let k = 0; k < p.length; k += 4) { const low = Math.min(p[k], p[k + 1], p[k + 2]); if (low > 200) p[k + 3] = low > 238 ? 0 : Math.round((238 - low) / 38 * 255); } x.putImageData(d, 0, 0); one.url = c.toDataURL('image/png'); render(); }; i.src = plan.url; return '';
}
const layRatio = x => x.plan?.ratio ?? .75, layCorners = x => { const { lat, lng, wide, turn } = x.lay, w = wide / 2, t = wide * layRatio(x) / 2, a = turn * Math.PI / 180, c = Math.cos(a), n = Math.sin(a); return [[-w, t], [w, t], [w, -t], [-w, -t]].map(([u, v]) => ll(metres({ lat, lng }, u * c - v * n, u * n + v * c))); };
function overlay(map, x) {
  const on = x.kind !== 'indoor' && x.lay && x.plan?.ratio && x.id !== '*', url = on ? clearPlan(x.plan) : '', key = url ? `${x.id}/${url.length}` : '', has = map.getSource('over'); if (map._over !== key) { if (has) { map.removeLayer('over'); map.removeSource('over'); } map._over = key; map._lay = ''; if (key) { map.addSource('over', { type: 'image', url, coordinates: layCorners(x) }); map.addLayer({ id: 'over', type: 'raster', source: 'over', paint: { 'raster-fade-duration': 0, 'raster-opacity': x.lay.op ?? .85 } }, 'trail'); } }
  if (!key) return; const sig = JSON.stringify(x.lay); if (map._lay === sig) return; map._lay = sig; map.getSource('over').setCoordinates(layCorners(x)); map.setPaintProperty('over', 'raster-opacity', x.lay.op ?? .85);
}
/** 도면의 두 점(from)이 지도의 두 점(to)에 오도록 옮기고 돌리고 키운다 */
function layMatch(lay, from, to) {
  const o = from[0], k = 111195 * Math.cos(o.lat * Math.PI / 180), xy = p => [(p.lng - o.lng) * k, (p.lat - o.lat) * 111195], [a, b, c, d] = [from[0], from[1], to[0], to[1]].map(xy), u = [b[0] - a[0], b[1] - a[1]], v = [d[0] - c[0], d[1] - c[1]], n = u[0] ** 2 + u[1] ** 2; if (n < 9 || v[0] ** 2 + v[1] ** 2 < 9) return null;
  const re = (v[0] * u[0] + v[1] * u[1]) / n, im = (v[1] * u[0] - v[0] * u[1]) / n, m = xy(lay), q = [m[0] - a[0], m[1] - a[1]], big = Math.hypot(re, im); return { ...lay, ...metres(o, c[0] + re * q[0] - im * q[1], c[1] + re * q[1] + im * q[0]), wide: Math.min(5000, Math.max(5, lay.wide * big)), turn: ((lay.turn + Math.atan2(im, re) * 180 / Math.PI) % 360 + 360) % 360 };
}
const LAY_SAY = ['도면 그림에서 첫 번째 자리(예: 정문)를 누르세요', '이제 지도에서 진짜 그 자리를 누르세요', '도면 그림에서 멀리 떨어진 두 번째 자리를 누르세요', '마지막으로 지도에서 진짜 그 자리를 누르세요'];
function startLay() { const x = site, all = herePosts(x.id).filter(p => p.lat != null), mid = k => (Math.min(...all.map(p => p[k])) + Math.max(...all.map(p => p[k]))) / 2, q = T.map.getCenter(), c = all.length ? { lat: mid('lat'), lng: mid('lng') } : { lat: q.lat, lng: q.lng }; x.lay ??= { ...c, wide: Math.max(60, ...all.map(p => distance(c, p) * 2.4)), turn: 0, op: .85 }; S.rev++; laying = { spots: null }; if (small()) openPanel(false); if (x.kind === 'indoor') { x.kind = 'outdoor'; setSite(x); laying = { spots: null }; } T.map.easeTo({ center: ll(x.lay), zoom: Math.min(18.5, Math.log2(innerWidth * .8 * 78271.5 * Math.cos(x.lay.lat * Math.PI / 180) / x.lay.wide)), pitch: 0, bearing: 0 }); render(); }
function layTap(p) { const g = laying.spots; g.push(p); if (g.length === 4) { const next = layMatch(site.lay, [g[0], g[2]], [g[1], g[3]]); laying.spots = null; if (!next) laying.note = '두 자리가 너무 가까워요. 더 멀리 떨어진 두 곳으로 다시 해 주세요.'; else { site.lay = next; S.rev++; laying.note = '맞췄어요. 맞는지 보고 [다 됐어요]를 누르세요.'; } } render(); }
function drawLay() {
  if (laying && (!site.lay || site.kind === 'indoor' || whole)) laying = null; $('layCard').hidden = !laying; document.body.classList.toggle('laying', !!laying); if (!laying) return; const L = site.lay, set = f => () => { f(L); S.rev++; pressing = false; laying.note = ''; render(); }, b = (textContent, f) => h('button', { type: 'button', textContent, onclick: set(f) });
  setKids($('layCard'), laying.spots ? [h('b', { textContent: `${laying.spots.length + 1}/4 · ${LAY_SAY[laying.spots.length]}` }), h('button', { type: 'button', className: 'plain', textContent: '그만두기', onclick: () => { laying.spots = null; render(); } })] : [h('b', { textContent: '도면을 지도에 맞추기' }), h('p', { className: 'hint', textContent: laying.note || '두 곳을 눌러 맞추는 것이 가장 쉬워요.' }), h('button', { type: 'button', className: 'main', textContent: '두 곳 눌러 맞추기', onclick: () => { laying.spots = []; laying.note = ''; render(); } }),
    h('div', { className: 'six' }, b('작게', l => { l.wide *= .93; }), b('크게', l => { l.wide *= 1.07; }), b('↺ 돌리기', l => { l.turn = (l.turn + 5) % 360; }), b('↻ 돌리기', l => { l.turn = (l.turn + 355) % 360; }), b('연하게', l => { l.op = Math.max(.25, (l.op ?? .85) - .15); }), b('진하게', l => { l.op = Math.min(1, (l.op ?? .85) + .15); }), b('가운데로', l => { const c = T.map.getCenter(); l.lat = c.lat; l.lng = c.lng; }), h('button', { type: 'button', textContent: '도면 빼기', onclick: () => { site.lay = null; laying = null; S.rev++; duoDone('지도에서 도면을 뺐어요. 올린 도면은 남아 있어요.'); render(); } })), h('button', { type: 'button', className: 'main', textContent: '다 됐어요', onclick: () => { laying = null; duoDone('도면과 지도를 하나로 합쳤어요. 근무자 지도에도 똑같이 보여요.'); render(); } })]);
}
// ---- 금일 전파사항 ----
function addBrief(text) {
  if (side() === 'worker') { board.signal(me.id, '전파', text.trim().slice(0, 180), Date.now()); fade(me); told('금일 전파사항에 올렸어요. 상황실 앱이 켜져 있으면 바로 모두에게 떠요'); $('todayList')._sig = ''; return render(); }
  const n = board.brief(site.id, `상황실 전파사항: ${text.trim()}`, Date.now()); if (!n) return; if (!live) board.readers(n).all.filter(w => w !== me && w.consent).forEach((w, i) => later(4000 + i * 600, () => { if (w !== me) board.readNotice(n.id, w.id, Date.now()); })); $('todayList')._sig = ''; render(); }
function openToday() { $('todayBox').replaceChildren(speakBox(side() === 'worker' ? '전달할 말' : '예: 오늘 VIP는 후문으로 들어옵니다', addBrief, 'today')); $('todayList')._sig = ''; if (!$('today').open) $('today').showModal(); drawToday(); }
const todaySite = () => side() === 'worker' ? me.site : site.id; let todayTold = '';
function drawToday() {
  const w = side() === 'worker', list = board.briefs(todaySite(), Date.now()), t = Date.now(); if (w) { const on = !!me.consent && ['placed', 'moving'].includes(me.status), fresh = on ? list.filter(n => !n.read[me.id]) : [], key = `${me.id}/${fresh.map(n => n.id).join()}`; if (fresh.length && todayTold !== key && !board.emergency(me.id) && !me.call?.spot && !document.querySelector('dialog[open]') && document.body.dataset.view === 'worker') { todayTold = key; openToday(); ring(); if (hears('worker')) setTimeout(() => speakOut(`금일 전파사항입니다. ${fresh.map(n => n.text).join('. ')}`), 900); } }
  if (!$('today').open) return; const unread = w ? list.filter(n => !n.read[me.id]) : [];
  setKids($('todayList'), [...(list.length ? list.map((n, i) => { const { all, left } = board.readers(n); return h('div', { className: 'todayOne' }, h('p', { textContent: `${i + 1}. ${n.text}` }), ...(w ? [] : [h('small', { textContent: !all.length ? '아직 근무자가 없어요' : left.length ? `숙지 ${all.length - left.length}/${all.length}명 · 아직: ${left.slice(0, 6).map(x => x.name).join(', ')}${left.length > 6 ? ` 외 ${left.length - 6}명` : ''}` : `${all.length}명 모두 숙지했어요` }), h('button', { type: 'button', textContent: '지우기', onclick: () => { board.dropNotice(n.id); pressing = false; $('todayList')._sig = ''; render(); } })])); }) : [h('p', { className: 'hint', textContent: '아직 없어요. 말하거나 적으면 모든 근무자 화면에 떠요.' })]), ...(unread.length ? [h('button', { type: 'button', className: 'main', textContent: '모두 숙지했어요', onclick: () => { for (const n of unread) board.readNotice(n.id, me.id, Date.now()); stopVoice(); $('today').close(); told('숙지했다고 상황실에 알렸어요'); render(); } })] : [])]);
}
$('todayShut').onclick = () => { dropRec(); $('today').close(); }; $('todayOpen').onclick = () => { openMore(false); openToday(); };
$('jump').hidden = false; $('toToday').onclick = () => openToday(); if (!live) { $('toMe').hidden = true; }
// ---- 교대표 ----
let shiftForm = null; const shiftNames = () => [...new Set([...here().filter(w => !['waiting', 'refused', 'blocked', 'left'].includes(w.status)).map(w => w.name), ...S.roster.filter(e => e.site === site.id && !e.used).map(e => e.name), ...(shiftForm?.people ?? [])])], shiftsHere = (id = site.id) => (S.shifts ?? []).filter(g => g.site === id), hourText = m => `${m >= 60 ? `${Math.floor(m / 60)}시간` : ''}${m % 60 || m < 60 ? `${m >= 60 ? ' ' : ''}${Math.round(m % 60)}분` : ''}`;
function fillShift(v = {}) { shiftForm = { site: site.id, posts: v.posts ?? [], people: v.people ?? [], work: v.work ?? 60, rest: v.rest ?? null, mode: v.mode ?? 'push', from: '' }; $('shiftBox')._sig = ''; }
function startShift(f) {
  const b = beat(f); if (b.error) return b; const from = f.from ? startAt(f.from, Date.now()) : Date.now(), busyIds = new Set(f.posts), names = new Set(f.people.map(n => n.replace(/\s/g, ''))); S.shifts = (S.shifts ?? []).filter(g => g.site !== f.site || !(g.posts ?? g.rows.map(r => r.post)).some(p => busyIds.has(p)) && !(g.people ?? g.rows.map(r => r.name)).some(n => names.has(n.replace(/\s/g, ''))));
  const g = { id: `t${Date.now().toString(36)}`, site: f.site, posts: [...f.posts], people: [...f.people], work: f.work, mode: f.mode, from }; S.shifts.push(g); S.rev++; return { g, ...b };
}
const shiftRows = g => table(g, Date.now(), 8).map(r => h('p', { className: 'turn' }, h('b', { textContent: clock(r.at) }), ` ${r.moves.map(m => `${postName(m.post)} ${m.name}`).join(' · ')}${r.rest.length ? ` · 쉼 ${r.rest.join(', ')}` : ''}`));
function drawShifts() {
  if (shiftForm && shiftForm.site !== site.id) shiftForm = null; const f = shiftForm, again = () => { pressing = false; $('shiftBox')._sig = ''; render(); }, list = shiftsHere(), pick = (key, value, text) => { const n = f[key].indexOf(value), b = h('button', { type: 'button', className: 'chip', textContent: n >= 0 ? `${n + 1}. ${text}` : text, onclick: () => { f[key] = n >= 0 ? f[key].filter(v => v !== value) : [...f[key], value]; again(); } }); b.setAttribute('aria-pressed', n >= 0); return b; }, kids = [h('h3', { textContent: '교대표' })];
  for (const g of list) kids.push(h('div', { className: 'shiftOne' }, ...(g.rows ? [h('small', { textContent: '파일에서 읽은 근무 시간표' })] : [h('small', { textContent: `${hourText(g.work)} 근무 · ${hourText(beat(g).rest)} 휴식 · ${g.mode === 'swap' ? '한 자리씩' : '밀어내기'}${g.from > Date.now() ? ` · ${clock(g.from)}에 시작` : ''}` })]), ...shiftRows(g), h('button', { type: 'button', className: 'plain', textContent: '이 교대표 끝내기', onclick: () => { S.shifts = S.shifts.filter(x => x.id !== g.id); S.rev++; again(); } })));
  if (!f) { if (!list.length) kids.push(h('p', { className: 'hint', textContent: '포지션 두 곳에 세 명이 돌아가며 서는 차례를 저절로 계산해요. 5분 전에 알려 주고, 시간이 되면 지도의 포지션도 바뀌어요.' })); kids.push(h('button', { type: 'button', className: 'plain', textContent: '+ 교대표 만들기', onclick: () => { fillShift(); again(); } })); return setKids($('shiftBox'), kids); }
  const b = beat(f), work = h('input', { type: 'number', inputMode: 'numeric', min: 1, max: 1440, onchange: e => { f.work = Number(e.target.value); f.rest = null; e.target.blur(); again(); } }), from = h('input', { type: 'time', onchange: e => { f.from = e.target.value; e.target.blur(); again(); } }), mode = h('select', { onchange: e => { f.mode = e.target.value; e.target.blur(); again(); } }, new Option('밀어내기 (모두 다음 자리로)', 'push', f.mode === 'push', f.mode === 'push'), new Option('한 자리씩 (자리는 그대로)', 'swap', f.mode === 'swap', f.mode === 'swap')); work.setAttribute('value', f.work); work.setAttribute('aria-label', '한 번에 근무하는 시간(분)'); from.setAttribute('value', f.from); from.setAttribute('aria-label', '교대 시작 시간'); mode.setAttribute('aria-label', '교대 방식');
  kids.push(h('div', { className: 'shiftOne form' }, h('p', { className: 'lab', textContent: '① 돌아가며 설 포지션 (첫 자리부터 차례로)' }), h('div', { className: 'chips' }, ...herePosts(site.id).map(p => pick('posts', p.id, p.name))), h('p', { className: 'lab', textContent: '② 사람 (첫 자리에 설 사람부터, 쉬는 사람은 뒤에)' }), h('div', { className: 'chips' }, ...shiftNames().map(n => pick('people', n, n))), h('label', { className: 'timeRow' }, h('span', { textContent: '③ 한 번에 근무 (분)' }), work), h('label', { className: 'timeRow' }, h('span', { textContent: `④ 시작${f.from ? '' : ' (비우면 지금부터)'}` }), from), mode,
    h('p', { className: 'hint', role: 'status', textContent: b.error ?? `${hourText(f.work)} 근무하고 ${hourText(b.rest)} 쉬어요. ${hourText(b.step)}마다 바뀌어요.${f.rest && Math.abs(f.rest - b.rest) > 1 ? ` 포지션 ${f.posts.length}곳에 ${f.people.length}명이면 말한 ${hourText(f.rest)} 대신 이렇게 돼요.` : ''}` }), h('div', { className: 'pair' }, h('button', { type: 'button', className: 'plain', textContent: '취소', onclick: () => { shiftForm = null; again(); } }), h('button', { type: 'button', className: 'main', textContent: '교대 시작', onclick: () => { const r = startShift(f); if (r.error) { duoDone(r.error); return again(); } shiftForm = null; duoDone(`교대표를 시작했어요. ${hourText(r.step)}마다 바뀌어요.`, 9000); again(); } }))));
  setKids($('shiftBox'), kids);
}
/** 교대 시간이 되면 지도의 포지션도 바꾼다(1번 총괄의 앱이 맡는다) */
const shiftAt = new Map(); function shiftTick() {
  const t = Date.now(); for (const g of S.shifts ?? []) {
    if (live && live.turn(g.site)) continue; if (g.rows) continue; if (t < g.from) { shiftAt.set(g.id, -1); continue; } const k = stepOf(g, t), was = shiftAt.get(g.id); if (was === k) continue; shiftAt.set(g.id, k); if (was === undefined && !live) continue;
    const s = slots(g, k), names = []; s.at.forEach((n, i) => { const w = S.workers.find(x => x.site === g.site && x.name.replace(/\s/g, '') === g.people[n].replace(/\s/g, '') && ['placed', 'moving'].includes(x.status)); if (w && w.post !== g.posts[i] && board.post(g.posts[i])) { board.assign(w.id, g.posts[i], t); if (w.status === 'moving') w.status = 'placed'; } names.push(`${postName(g.posts[i])} ${g.people[n]}`); }); if (was !== undefined && k > 0 && inScope(g.site)) { chime(); duoDone(`교대 시간이에요. ${names.join(', ')}`, 12000); if (hears('owner')) speakOut(`교대 시간입니다. ${names.join(', ')}`); }
  }
}
/** 근무자 화면: 내 다음 교대 한 줄, 5분 전에 소리로 */
const turnTold = new Set(); function drawMyTurn(on) {
  const t = Date.now(), g = on ? (S.shifts ?? []).find(x => (x.site ?? me.site) === me.site && turnOf(x, me.name, t)) : null, v = g && turnOf(g, me.name, t); $('turnMe').hidden = !v; if (!v) return; const text = v.post === null ? `쉬는 차례 · ${clock(v.at)}에 ${postName(v.to)}(으)로${v.who ? ` (${v.who}님과 교대)` : ''}` : `${postName(v.post)} · ${v.by ? `${clock(v.at)}에 ${v.by}님이 교대하러 와요` : `${clock(v.at)}에 끝나요`}`; if ($('turnMe').textContent !== text) $('turnMe').textContent = text;
  const k = `${g.id}/${me.id}/${v.at}`; if (v.at - t < 3e5 && v.at - t > 2e4 && !turnTold.has(k)) { turnTold.add(k); ring(); setTimeout(() => speakOut(`교대 ${Math.max(1, Math.round((v.at - t) / 6e4))}분 전입니다. ${v.post === null ? `${postName(v.to)} 자리로 교대하러 가 주세요.` : v.by ? `${v.by}님이 교대하러 옵니다.` : '곧 근무가 끝납니다.'}`), 900); }
}
// ---- 도착과 지각: 시작 5분 전까지 포지션 30미터 안에 없으면 상황실과 근무자에게 알린다 ----
const etaText = (far, trail) => { const v = speedOf(trail, Date.now()); return v || far < 3000 ? ` · 약 ${minutes(far, v)}분` : ''; }; // 멀리 있고 속도를 모르면 시간을 어림하지 않는다
const lateTold = new Set(); let lateShut = ''; try { for (const k of JSON.parse(localStorage.getItem('onj-late') ?? '[]')) lateTold.add(k); } catch { /* 다시 알려도 괜찮다 */ }
function lateList(t = Date.now()) { return S.sites.flatMap(x => { const one = (y, p, came) => { const hm = startOf(x, p); return p && lateNow(hm, t, came) ? [{ x, y, p, hm, key: `${x.id}/${y.id}/${startAt(hm, t)}` }] : []; }; return [...S.workers.filter(w => w.site === x.id && !['waiting', 'refused', 'blocked', 'left'].includes(w.status)).flatMap(w => one(w, board.post(w.post), cameToday(w))), ...S.roster.filter(e => e.site === x.id && !e.used).flatMap(e => one(e, board.post(e.post), null))]; }); }
function lateTick() {
  const t = Date.now(), all = lateList(t), fresh = all.filter(l => !lateTold.has(l.key)); for (const l of fresh) { lateTold.add(l.key); const w = board.find(l.y.id); if (w && !(live && live.turn(l.x.id)) && !awakeNow(w) && w.status !== 'waiting') board.leave(w.id, `근무 시작 ${timeText(l.hm)} 5분 전입니다. ${l.p.name}에 아직 도착하지 않았습니다.`, t); }
  if (fresh.length) { try { localStorage.setItem('onj-late', JSON.stringify([...lateTold].slice(-300))); } catch { /* 못 적으면 한 번 더 알린다 */ } lateShut = ''; const tell = fresh.slice(0, 3).map(l => `${whole || l.x !== site ? `${l.x.name} ` : ''}${l.p.name}에 ${l.y.name}님`).join(', '); ring(); setTimeout(() => speakOut(`${tell}${fresh.length > 3 ? ` 외 ${fresh.length - 3}명이` : '이'} 아직 도착하지 않았습니다.`), 900); }
  const show = all.filter(l => inScope(l.x.id)), sig = show.map(l => l.key).join(); $('lateCard').hidden = !show.length || lateShut === sig; if ($('lateCard').hidden) return;
  setKids($('lateCard'), [h('div', { className: 'head' }, h('b', { textContent: `아직 도착하지 않은 근무자 ${show.length}명` }), h('button', { type: 'button', ariaLabel: '닫기', textContent: '✕', onclick: () => { lateShut = sig; pressing = false; render(); } })), ...show.slice(0, 30).map(l => { const far = l.y.pos && l.p.lat != null ? distance(l.y.pos, l.p) : null, text = `${l.y.name}님, ${l.x.name} ${l.p.name} 근무 시작(${timeText(l.hm)}) 5분 전입니다. 아직 도착하지 않았습니다. 도착 시간을 알려 주세요.`; return h('div', { className: 'who' }, h('span', {}, h('b', { textContent: `${l.p.name} · ${l.y.name}` }), h('small', { textContent: `${whole ? `${l.x.name} · ` : ''}${timeText(l.hm)} 시작 · ${far !== null ? `${distanceText(far)} 떨어져 있어요${etaText(far, l.y.trail)}` : '지금 위치를 몰라요'}` })), ...(l.y.phone ? [h('a', { href: `sms:${l.y.phone}?body=${encodeURIComponent(text)}`, textContent: '문자' }), h('a', { href: `tel:${l.y.phone}`, textContent: '전화' })] : [])); })]);
}
// ---- 부탁 전하기, 가고 있는 사람 알리기 (상황실 앱이 맡는다) ----
const overs = new Map(), over = m => { let v = overs.get(m.id); if (v === undefined) overs.set(m.id, v = solvedText(m.text)); return v; }; // 같은 말을 매번 다시 읽지 않는다
const radioed = new Set(), relayed = new Set(), tookBy = new Map(), handled = new Set(); let helpAt = 0;
let toldTo = null; /* 연습 화면: 상황실을 보고 있을 때 새로 들어온 말 */ function demoNews() { const l = S.log.length; if (toldTo !== null && l > toldTo && document.body.dataset.view === 'tower') hearNew(S.log.slice(toldTo).filter(m => m.from === 'worker')); toldTo = l; }
function relayTick() { if (!live) demoNews();
  const t = Date.now(), mine = id => !live || !live.turn(id);
  for (const m of S.log) { if (m.from !== 'worker') continue; const w = board.find(m.worker); if (!w) continue;
    if ((m.kind === '해제' || !m.urgent && over(m)) && !handled.has(m.id) && (mine(w.site) || t - m.at > 4000)) { handled.add(m.id); const own = S.log.some(x => x.urgent && !x.resolved && x.worker === m.worker && x.at <= m.at); for (const u of S.log.filter(x => x.urgent && !x.resolved && x.at <= m.at && (m.ref ? x.id === m.ref : own ? x.worker === m.worker : w.call?.for === x.id))) solve(u); } // 1번 총괄의 앱이 꺼져 있으면 다른 총괄이 푼다
    if (t - m.at > 6e5 || !mine(w.site)) continue;
    if (!radioed.has(m.id)) { radioed.add(m.id); if (t - m.at < 6e4 && !['도착', '갈게요', '해제', '차량', '차량취소', '전파', '일정', '일정취소', '포지션삭제'].includes(m.kind) && (m.radio || calledIn(m.text, S.workers.filter(x => x !== w && x.site === w.site), herePosts(w.site)))) { if (m.voice) { const url = clipFrom(m); if (!url && t - m.at < 8000) { radioed.delete(m.id); continue; } if (url) giveClip(w.site, null, m.id, url); } const to = board.radio(m.id, t); if (!live && to.includes(me)) hearRadio(); } }
    if (!m.urgent && m.open && !relayed.has(m.id)) { relayed.add(m.id); const team = board.relay(m.id, t); if (!live) team.filter(x => x !== me).slice(0, 1).forEach(x => later(6000, () => { if (x.ask?.id === m.id && x !== me && w === me) { board.signal(x.id, '갈게요', '제가 갈게요', Date.now(), m.id); fade(x); } })); }
    if (handled.has(m.id)) continue;
    if (m.kind === '전파') { handled.add(m.id); if (!S.notices.some(n => n.at === m.at && n.id[0] === 'b')) { const n = board.brief(w.site, `${postName(w.post)} ${w.name} 전달사항: ${m.text}`, m.at); if (n) { n.read[w.id] = t; chime(); if (inScope(w.site)) duoDone(`금일 전파사항에 올라왔어요. ${n.text}`, 9000); } } }
    if (/^차량/.test(m.kind) && m.ref) { handled.add(m.id); markCar(m.ref, m.kind === '차량' ? m.at : null); if (m.kind === '차량' && t - m.at < 6e4 && inScope(w.site)) { const n = carsOf(w.site).filter(c => c.post === w.post && !c.in).length; duoDone(`${postName(w.post)}: ${m.text} · ${n ? `${n}대 남음` : '모두 들어왔어요'}`, 9000); if (role === 'owner') speakOut(`${postName(w.post)}. ${m.text}`); } }
    if (m.kind === '갈게요' && m.ref) { handled.add(m.id); const q = board.message(m.ref); if (!q) continue; if (q.open) { const to = board.find(q.worker), at = to?.pos ?? board.post(to?.post), far = w.pos && at?.lat != null ? distance(w.pos, at) : null; board.reply(q.id, `${w.name}님이 확인했어요. 지금 그쪽으로 가고 있어요${far !== null ? ` · 약 ${minutes(far)}분` : ''}`, t); tookBy.set(q.id, w.id); if (to === me) hearInbox(); } else if (tookBy.has(q.id) && tookBy.get(q.id) !== w.id) w.inbox = { text: '다른 분이 먼저 가기로 했어요. 그대로 계셔도 돼요.', at: t }; } }
  board.unask(); if (t - helpAt < 1000) return; helpAt = t;
  for (const u of S.log.filter(m => m.urgent && !m.resolved)) { const w = board.find(u.worker); if (!w || !mine(w.site)) continue; const team = S.workers.filter(x => x.call?.for === u.id && !x.call.over), spot = w.pos ?? board.post(w.post); if (!team.length) continue;
    const rows = team.map(x => { const q = rescue.get(x.id), far = x.pos && spot?.lat != null ? q?.line ? Math.max(distance(x.pos, spot), leftOn(q.line, x.pos)) : distance(x.pos, spot) : null, there = q?.there || far !== null && far < 15; return `${x.name}님${there ? '이 도착했어요' : x.call.heard ? `이 가고 있어요${far !== null ? ` · 약 ${minutes(far, speedOf(x.trail, t))}분` : ''}` : '에게 알렸어요'}`; }), text = rows.join('\n'); if (w.help?.text !== text && t - (w.help?.at ?? 0) > (live ? 8000 : 1500)) w.help = { id: u.id, text, at: t }; }
  for (const w of S.workers) if (w.help && S.log.find(m => m.id === w.help.id)?.resolved) w.help = null;
}
function putPost(name, who, p) {
  const { post, error } = board.addPost(site.id, { name, ...p }); if (error) return error; if (who) { if (live) { const r = board.enroll({ name: who, post: post.id }); if (r.error) duoDone(r.error); else duoDone(`${who}님도 등록했어요. 승인 칸에서 링크를 보내 주세요.`); } else { const { worker: w } = board.add({ name: who, phone: '', post: post.id }), t = Date.now(); board.consent(w.id, t); board.start(w.id); board.move(w.id, p, t); } }
  S.rev++; $('pName').value = $('pWho').value = ''; $('fPost').append(new Option(post.name, post.id)); return null;
}
/** 도면이나 지도를 콕 찍어 포지션을 넣고, 근무자까지 적으면 초대 문자를 바로 보낸다 */
let pinAt = null, pinMark = null; const closePin = () => { $('pinCard').hidden = true; pinMark?.remove(); pinMark = pinAt = null; };
$('pinAdd').onclick = () => { closePin(); $('invited').hidden = true; closeFind(); placing = placing?.pin ? null : { pin: true }; stackOn = false; if (small()) openPanel(false); render(); };
function openPin(p) { pinAt = p; pinMark?.remove(); pinMark = new maplibregl.Marker({ color: '#0b7a4b' }).setLngLat(ll(p)).addTo(T.map); for (const id of ['pinName', 'pinWho', 'pinPhone']) $(id).value = ''; $('pinErr').textContent = ''; const used = herePosts(site.id).map(q => q.name.replace(/\s/g, '')); $('pinNames').replaceChildren(...[...(site.names ?? []), 'A 게이트', 'B 게이트', '안내', '순찰', '매표소', '주차장'].filter(n => !used.includes(n.replace(/\s/g, ''))).slice(0, 8).map(n => h('button', { type: 'button', textContent: n, onclick: () => { $('pinName').value = n; } }))); $('pinCard').hidden = false; $('pinWho').parentElement.previousElementSibling.hidden = $('pinWho').parentElement.hidden = false; render(); }
$('pinNo').onclick = () => { closePin(); render(); };
$('pinCard').onsubmit = e => { e.preventDefault(); const name = $('pinName').value.trim(), who = $('pinWho').value.trim(), raw = $('pinPhone').value.trim(), phone = phoneText(raw); if (!name) return void ($('pinErr').textContent = '포지션 이름을 적어 주세요.'); if (raw && !phone) return void ($('pinErr').textContent = '전화번호를 010으로 시작하는 번호로 적어 주세요.'); const err = putPost(name, live ? '' : who, pinAt); if (err) return void ($('pinErr').textContent = err); document.activeElement?.blur(); const post = herePosts(site.id).find(p => p.name === name); closePin();
  if (live && who) { const r = board.enroll({ name: who, phone: raw, post: post.id }); if (r.error) duoDone(r.error, 9000); else { showCard(r.entry); } } else duoDone(`“${name}” 포지션을 넣었어요. [+ 포지션]을 누르면 또 넣을 수 있어요.`); render(); };
/** 도면을 실제 위치에 맞추기: 두 곳에 서서 도면의 그 자리를 누른다 */
$('fitGo').onclick = () => { $('fitMsg').textContent = '첫 번째 출입구에 서서, 도면에서 그 자리를 누르세요.'; placing = { fit: [] }; if (small()) openPanel(false); duoDone('첫 번째 출입구에 서서, 도면에서 그 자리를 누르세요.', 15000); render(); };
function fitTap(plan, got) { duoDone('지금 위치를 재고 있어요', 20000); navigator.geolocation.getCurrentPosition(g => { if (g.coords.accuracy > 60) { duoDone('위치가 정확하지 않아요. 하늘이 보이는 출입구에서 다시 눌러 주세요.', 12000); placing = { fit: got }; return render(); } const all = [...got, { real: { lat: g.coords.latitude, lng: g.coords.longitude }, plan: { lat: plan.lat, lng: plan.lng } }]; if (all.length < 2) { placing = { fit: all }; duoDone('됐어요. 이제 멀리 떨어진 다른 출입구로 가서, 도면에서 그 자리를 누르세요.', 60000); return render(); } const r = fitPlan(all); if (r.error) { placing = { fit: [all[0]] }; duoDone(r.error, 12000); return render(); } site.fit = all; S.rev++; $('fitMsg').textContent = '도면을 맞췄어요.'; duoDone('도면을 실제 위치에 맞췄어요. 이제 근무자가 움직이면 도면 위 점도 움직여요.', 12000); render(); }, () => { duoDone('내 위치를 못 찾았어요. 위치를 켜고 다시 눌러 주세요.', 12000); placing = { fit: got }; render(); }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 }); }
/** 뒤로 가기를 눌러도 바로 나가지 않는다. 열린 것이 있으면 그것부터 닫고, 없으면 나갈지 묻는다 */
let leaving = false; const hold = () => { if (!leaving) for (let i = history.state?.stay ?? 0; i < 3; i++) history.pushState({ stay: i + 1 }, ''); }; // 세 겹: 뒤로를 아주 빨리 여러 번 눌러도 나가지 않게
addEventListener('pointerdown', hold, true); addEventListener('keydown', hold, true);
function closeOne() { if (laying) { laying = null; return true; } if (talkTo) { shutTalk(); return true; } if (postOpen) { postOpen = postSwap = null; return true; } const d = document.querySelector('dialog[open]'); if (d) { d.close(); return true; } if (!$('pinCard').hidden) { closePin(); return true; } if (placing) { placing = null; return true; } if (stackOn) { stackOn = false; return true; } if (closeMenus()) return true; const home = role === 'worker' ? 'worker' : 'tower'; if (document.body.dataset.view !== home) { go(home); return true; } return false; }
// 웹에서 나가지는 않는다. 메인 지도에서 한 번 더 누르면 처음 화면으로 갈지 묻고, 근무자는 그 자리에 둔다
let quitTo = null; const HOME = location.pathname, askQuit = (to = HOME) => { quitTo = to; $('quit').showModal(); };
addEventListener('popstate', () => { if (leaving) return; hold(); if (closeOne()) return render(); if (role === 'worker') return told('근무를 끝내려면 오른쪽 위 [나가기]를 누르세요'); askQuit(); });
$('quitNo').onclick = () => $('quit').close(); $('quitYes').onclick = () => { leaving = true; $('quit').close(); location.href = quitTo; };
$('back').addEventListener('click', e => { e.preventDefault(); askQuit($('back').href); });
/** 지도를 두 번 누르면 단추를 모두 숨기고 지도만, 다시 두 번 누르면 되돌린다 */
let bare = false, tapped = { t: -1e4, x: 0, y: 0 };
function setBare(on) { bare = on; document.body.classList.toggle('bare', on); $('bareTip').hidden = !on; if (on) setTimeout(() => { $('bareTip').hidden = true; }, 3000); fitPanel(); requestAnimationFrame(() => { T.map.resize(); M.map.resize(); }); }
for (const { map } of [T, M]) {
  map.doubleClickZoom?.disable(); const c = map.getCanvasContainer?.(); if (!c) continue; let down = null;
  c.addEventListener('pointerdown', e => { down = e.isPrimary && !e.target.closest('.w, .boss') ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; }, true);
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { const d = down; down = null; if (k !== 'pointerup' || !d || e.timeStamp - d.t > 350 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 || placing || laying || fixing || choosing) return;
    const t = e.timeStamp, twice = t - tapped.t < 500 && Math.hypot(d.x - tapped.x, d.y - tapped.y) < 45; tapped = { t: twice ? -1e4 : t, x: d.x, y: d.y }; if (closeMenus()) return; if (twice) setBare(!bare); }, true);
}
/** 지도를 한 번 누르면 열려 있던 메뉴가 닫힌다. 닫은 것이 있으면 true */
function closeMenus() { if (talkTo && !busy($('talkCard'))) { shutTalk(); render(); return true; } if (!$('crewFile').hidden) { $('crewFile').hidden = true; return true; } const names = !$('siteCard').hidden; if (names) openSites(false); const open = ['more', 'shotMenu', 'mySpot'].filter(id => !$(id).hidden && $(id).offsetParent), panel = role !== 'worker' && small() && panelOpen && document.body.dataset.view === 'tower', find = !$('find').hidden, side = crewOpen; crewOpen = false; if (side) render(); if (open.includes('more')) openMore(false); for (const id of ['shotMenu', 'mySpot']) $(id).hidden = true; if (find) closeFind(); if (panel) openPanel(false); return !!(names || open.length || find || panel || side); }
// ---- 행사장 찾기 ----
let festivals = null; const loadFestivals = async () => festivals ??= await fetch('../data/festivals.json').then(r => r.json()).catch(() => []);
let foundPin = null, lastFind = 0, findRun = 0;
const closeFind = () => { $('find').hidden = true; foundPin?.remove(); foundPin = null; };
$('findOpen').onclick = () => { if (!$('find').hidden) return closeFind(); openSites(false); $('find').hidden = false; closePin(); $('findText').focus(); }; $('findClose').onclick = closeFind;
$('findSay').onclick = () => listen($('findSay'), t => { $('findText').value = t; }, t => { if (t === null) $('findMsg').textContent = '마이크를 쓸 수 없어요. 글로 적어 주세요.'; else if (t.trim()) { $('findText').value = t.trim(); $('findForm').requestSubmit(); } });
$('findForm').onsubmit = async e => {
  e.preventDefault(); const q = $('findText').value.trim(); if (q.length < 2) return void ($('findMsg').textContent = '두 글자 넘게 적어 주세요.'); const run = ++findRun; document.activeElement?.blur(); const { base, hall } = splitHall(q), known = findVenues(q).map(v => ({ ...v, where: { soccer: '축구장', baseball: '야구장', hall: '전시장', event: '행사장' }[v.kind] })); $('findMsg').textContent = known.length ? '' : '찾고 있어요'; showFound(known, q, hall); const party = hall ? [] : findFestivals(await loadFestivals(), base).map(x => ({ ...x, kind: 'event', festival: true, where: `${x.place} · ${x.area}${x.month ? ` · ${x.month}월` : ''}` })); if (run !== findRun) return; if (party.length) { $('findMsg').textContent = ''; showFound([...known, ...party], q, hall); }
  const wait = lastFind + 1100 - Date.now(); lastFind = Date.now() + Math.max(0, wait); if (wait > 0) await new Promise(f => setTimeout(f, wait));
  const ask = async t => { const r = await fetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q: t, format: 'jsonv2', limit: 6, 'accept-language': 'ko' })}`, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error(r.status); return (await r.json()).map(x => ({ name: x.name || x.display_name.split(',')[0], lat: +x.lat, lng: +x.lon, where: x.display_name.split(', ').slice(1, 5).reverse().join(' '), kind: guessKind(x.name ?? '', x.type) })); };
  try { let more = await ask(base); if (!more.length && !known.length && !party.length) { const short = base.replace(/\s*(축제|행사|박람회|페스티벌|콘서트|전시회|마라톤|대회)장?\s*$/, '').trim(); if (short && short !== base) { await new Promise(f => setTimeout(f, 1100)); lastFind = Date.now(); more = await ask(short); } } if (run !== findRun) return; const all = [...known, ...party, ...more.filter(m => !known.some(k => distance(k, m) < 250))]; $('findMsg').textContent = all.length ? '' : '못 찾았어요. 장소나 동네 이름으로 다시 찾아 주세요. 예: 여주 신륵사'; showFound(all, q, hall); } catch (x) { console.warn(x); if (run === findRun && !known.length && !party.length) $('findMsg').textContent = '지금은 찾을 수 없어요. 인터넷을 확인하고 잠시 뒤 다시 해 주세요.'; }
};
function showFound(list, q, hall) { $('findList').replaceChildren(...list.map(v => h('button', { className: 'hit', type: 'button', onclick: () => pickFound(v, q, hall) }, h('b', { textContent: v.name }), h('small', { textContent: v.where })))); }
const geocode = async t => { const wait = lastFind + 1100 - Date.now(); lastFind = Date.now() + Math.max(0, wait); if (wait > 0) await new Promise(f => setTimeout(f, wait)); const r = await fetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q: t, format: 'jsonv2', limit: 1, countrycodes: 'kr', 'accept-language': 'ko' })}`, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error(r.status); const [x] = await r.json(); return x && { lat: +x.lat, lng: +x.lon }; };
/** 축제 장소의 자리를 찾는다. 장소를 못 찾으면 그 동네로 */
async function locate(v) { if (v.lat != null) return v; const ask = placeQueries(v); for (const [i, q] of ask.entries()) { const p = await geocode(q); if (p) return { ...v, ...p, rough: i > 1 }; } return null; }
/** 행사장 하나를 만든다. plans가 있으면 층마다 도면을 넣고 출입구와 하역장을 포지션으로 넣는다 */
function createVenue(name, v, { plans = null, sample = null } = {}) {
  let n = name, i = 2; while (S.sites.some(x => x.name === n)) n = `${name} ${i++}`;
  if (sample) { const P = PLANS[sample], r = addIndoor(n, v, P.wide, planFrom((x, w, hh) => drawPlan(sample, x, w, hh), 1300, Math.round(1300 * P.tall / P.wide))); if (!r.error) for (const [t, x, y] of P.posts) board.addPost(r.site.id, { name: t, ...metres(r.site.center, x, y) }); return r; }
  if (!plans) return mayMake() ?? board.addSite({ name: n, kind: 'outdoor', center: { lat: v.lat, lng: v.lng } });
  const paper = p => planFrom((x, w, hh) => drawHall(p, x, w, hh), 1600, Math.round(1600 * p.tall / p.wide)), r = addIndoor(n, v, plans[0].wide, paper(plans[0])); if (r.error) return r; const x = r.site; if (plans[0].f !== 1) Object.assign(x, { f0: plans[0].f, fname: `${plans[0].f}층` }); for (const p of plans.slice(1)) board.addFloor(x.id, `${p.f}층`, paper(p), p.f);
  for (const p of plans) { const f = plans.length > 1 ? p.f : undefined, spots = hallPosts(p); for (const q of spots.length ? spots : p.list.map(y => ({ name: `${y.name} 가운데`, x: y.x, y: y.y - y.tall / 4 }))) board.addPost(x.id, { name: q.name, f, ...metres(x.center, q.x, q.y) }); } return r;
}
/** 고른 곳으로 지도를 옮기고, 어떻게 만들지 묻는다 */
async function pickFound(v, q, hall) {
  const run = ++findRun; // 늦게 온 검색 결과가 고른 화면을 덮지 않게
  if (v.lat == null) { $('findMsg').textContent = `“${v.place}” 자리를 찾고 있어요`; let got = null; try { got = await locate(v); } catch (e) { console.warn(e); } if (run !== findRun) return; if (!got) return void ($('findMsg').textContent = '이 장소를 지도에서 못 찾았어요. 장소 이름으로 다시 찾아 주세요.'); v = got; }
  foundPin?.remove(); foundPin = new maplibregl.Marker({ color: '#b42318' }).setLngLat(ll(v)).addTo(T.map); if (site.kind === 'indoor') setSite(S.sites.find(x => x.kind !== 'indoor') ?? site); T.map.jumpTo({ center: ll(v), zoom: 16.5, pitch: tilt() });
  const H = hallsOf(v.name); const asked = hall; hall = H ? hallsIn(v.name, hall) : ''; const label = hallLabel(hall), missed = asked.split('+').filter(x => x && !hall.split('+').includes(x)), name = `${v.name}${hall ? ` ${label}` : ''}`, done = t => { openPanel(true); render(); duoDone(t, 12000); }, go = (opt, text) => { const r = createVenue(name, v, opt); if (r.error) return void ($('findMsg').textContent = r.error); closeFind(); setSite(r.site); tab = 'place'; done(text); };
  const kind = v.kind in PLANS ? v.kind : null, opts = v.festival ? [] : kind ? [kind] : Object.keys(PLANS);
  $('findMsg').textContent = v.rough ? '정확한 자리를 못 찾아 그 동네를 보여 드려요. 만든 뒤 포지션 자리를 고쳐 주세요.' : H && missed.length ? `${missed.join(', ')}은 이 전시장에 없어서 뺐어요.` : ''; $('findList').replaceChildren(h('div', { className: 'chosen' }, h('b', { textContent: name }), h('small', { textContent: v.where }), h('button', { className: 'main', type: 'button', textContent: '이 지도 위에 행사장 만들기', onclick: () => go({}, `“${name}”을(를) 만들었어요. 포지션을 넣어 주세요.`) }),
    ...(H ? hallButtons(v, q, hall, H, go) : opts.map(k => h('button', { className: 'plain', type: 'button', textContent: `${PLANS[k].label} 기본 그림으로 만들기`, onclick: () => go({ sample: k }, '앱이 그린 보기 그림이에요. 실제와 다르니 포지션 이름과 자리를 고쳐서 쓰세요.') }))),
    h('a', { className: 'plain', target: '_blank', rel: 'noopener', href: H?.link ?? `https://search.naver.com/search.naver?query=${encodeURIComponent(`${name} ${v.kind === 'event' ? '약도 행사장 안내도' : '도면'}`)}`, textContent: H ? '공식 홈페이지 도면 보기' : v.kind === 'event' ? '행사장 약도 찾아보기' : '공식 도면 찾아보기' }), h('button', { className: 'plain', type: 'button', textContent: '받은 도면 사진 올리기', onclick: () => { closeFind(); T.map.jumpTo({ center: ll(v) }); tab = 'place'; openPanel(true); render(); $('sName').value = name; $('sKind').value = 'indoor'; $('sIndoor').hidden = false; planAt = { lat: v.lat, lng: v.lng }; $('siteForm').scrollIntoView(); } }), h('small', { textContent: '공식 도면은 그 시설의 것이에요. 받은 뒤 써도 되는지 확인하고 올려 주세요.' })));
}
/** 홀별 크기를 아는 전시장: 홀을 여러 개 누르면 이어진 도면이 된다 */
function hallButtons(v, q, hall, H, go) {
  const now = hall ? hall.split('+') : [], plans = hallPlans(v.name, hall), names = H.halls.map(x => x.name).sort((a, b) => a.localeCompare(b, 'ko', { numeric: true })), whole = now.map(k => H.halls.find(x => x.name === k || x.parts.some(p => `${p.name}홀` === k))?.name);
  const pick = n => { const b = h('button', { type: 'button', textContent: n || '전체', onclick: () => { const next = !n ? [] : whole.includes(n) ? whole.filter(x => x !== n) : [...whole, n]; pickFound(v, q, names.filter(x => next.includes(x)).join('+')); } }); b.setAttribute('aria-pressed', n ? whole.includes(n) : !hall); return b; };
  const size = plans?.map(p => `${plans.length > 1 ? `${p.f}층 ` : ''}${Math.round(p.size[0])} × ${Math.round(p.size[1])} m`).join(', '), apart = plans?.some(p => p.apart), text = H.doors ? `출입구${plans?.[0].dockTop ? '가' : '와 하역장이'} 들어간 도면이에요. 문 자리는 공식 도면에서 읽은 것이라 조금 다를 수 있어요.` : '홀의 실제 크기로 그린 도면이에요. 출입구와 하역장 자리는 확인하지 못했으니 직접 넣어 주세요.';
  return [h('p', { className: 'lab', textContent: '어느 홀인가요? 여러 개를 누르면 이어져요' }), h('div', { className: 'halls' }, ...(H.row ? [pick('')] : []), ...names.map(pick)), ...(plans ? [h('button', { className: 'main', type: 'button', textContent: `${hall ? hallLabel(hall) : '전시장 전체'} 도면으로 만들기 (${size})`, onclick: () => go({ plans }, `${text}${plans.length > 1 ? ' 층마다 도면이 따로 있고 [3D 층 보기]로 함께 볼 수 있어요.' : ''}`) })] : []), ...(apart ? [h('small', { textContent: '서로 떨어진 홀이라 사이 거리는 실제와 달라요.' })] : [])];
}
/** 여러 행사장을 한꺼번에: 한 줄에 하나 */
$('manyOpen').onclick = () => { $('manyVenue').hidden = !$('manyVenue').hidden; if (!$('manyVenue').hidden) $('manyLines').focus(); };
$('manyMake').onclick = async () => {
  const lines = [...new Set($('manyLines').value.split('\n').map(t => t.trim()).filter(t => t.length > 1))].slice(0, 30), b = $('manyMake'), lost = []; if (!lines.length) return void ($('findMsg').textContent = '한 줄에 한 곳씩 적어 주세요.'); document.activeElement?.blur(); b.disabled = true; const made = [], list = await loadFestivals();
  for (const [i, t] of lines.entries()) { $('findMsg').textContent = `${i + 1}/${lines.length} ${t} 찾는 중`; const { base, hall } = splitHall(t); let v = findVenues(t)[0]; try { if (!v) { const p = findFestivals(list, base)[0]; v = p ? await locate({ ...p, kind: 'event', festival: true }) : null; } if (!v) { const p = await geocode(base); v = p && { name: base, ...p, kind: 'event' }; } } catch (e) { console.warn(e); v = null; } if (!v) { lost.push(t); continue; }
    const ok = hallsOf(v.name) && hallsIn(v.name, hall), r = createVenue(`${v.name}${ok ? ` ${hallLabel(ok)}` : ''}`, v, ok ? { plans: hallPlans(v.name, ok) } : {}); r.error ? lost.push(`${t}: ${r.error}`) : made.push(r.site); render(); }
  b.disabled = false; $('manyLines').value = lost.map(t => t.split(':')[0]).join('\n'); $('findMsg').textContent = `${made.length}곳을 등록했어요${lost.length ? ` · 못 찾은 곳 ${lost.length}곳은 아래에 남겼어요` : ''}`; if (made.length > 1 && !lost.length) seeMany(made.map(x => x.id)); else if (made.length) setSite(made[0]);
};
let planAt = null;
/** 자주 쓰는 포지션 이름: 다음 게이트를 이어서 권한다 */
function drawGates() { const used = herePosts(site.id).map(p => p.name.replace(/\s/g, '')), mine = (site.names ?? []).filter(n => !used.includes(n.replace(/\s/g, ''))), next = [...'ABCDEFGHIJKLMNOP'].filter(c => !used.includes(`${c}게이트`)).slice(0, 2).map(c => `${c} 게이트`), rest = ['정문', '후문', '매표소', '안내소', '주차장', '무대', '하역장'].filter(n => !used.includes(n)).slice(0, 5); const pick = n => { const b = h('button', { type: 'button', textContent: n, onclick: () => { $('pName').value = n; pressing = false; drawGates(); } }); b.setAttribute('aria-pressed', $('pName').value === n); return b; }; setKids($('gates'), [...mine.map(n => h('span', { className: 'own' }, pick(n), h('button', { type: 'button', className: 'off', textContent: '✕', ariaLabel: `${n} 이름 빼기`, onclick: () => { board.dropName(site.id, n); render(); } }))), ...[...next, ...rest].filter(n => !mine.includes(n)).map(pick)]); }
$('pReg').onclick = () => { const r = board.keepNames(site.id, $('pName').value); $('pError').textContent = r.error ?? ''; if (r.added) { $('pName').value = ''; duoDone(`이름 줄에 올렸어요: ${r.added.join(', ')}`); $('pName').focus(); } pressing = false; drawGates(); render(); };
$('pName').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('pReg').click(); } };
$('siteHere').onclick = () => {
  const b = $('siteHere'), say = t => { $('nError').textContent = t; b.textContent = '이 근무지를 내가 있는 곳으로 옮기기'; b.disabled = false; duoDone(t, 9000); }; b.disabled = true; b.textContent = '내 위치를 찾고 있어요';
  navigator.geolocation.getCurrentPosition(p => {
    const x = site, c = { lat: p.coords.latitude, lng: p.coords.longitude }, o = x.center ?? at(0, 10), k = Math.cos(o.lat * Math.PI / 180) / Math.cos(c.lat * Math.PI / 180);
    for (const q of [...herePosts(x.id), ...S.places.filter(q => q.site === x.id && !q.by)]) if (q.lat != null) Object.assign(q, { lat: c.lat + q.lat - o.lat, lng: c.lng + (q.lng - o.lng) * k }); // 포지션끼리의 거리는 그대로
    x.center = c; S.rev++; T.center(x, innerWidth < 1000 ? 15.3 : 16); say('근무지를 내가 있는 곳으로 옮겼어요. 아래에서 이름을 고칠 수 있어요.'); render();
  }, e => say(e.code === 1 ? '위치 허용이 꺼져 있어요. 주소창의 자물쇠에서 위치를 허용해 주세요.' : '내 위치를 못 찾았어요. 잠시 뒤 다시 눌러 주세요.'), { enableHighAccuracy: true, timeout: 20000 });
};
$('spotForm').onsubmit = e => { e.preventDefault(); const name = $('pName').value.trim(), dup = herePosts(site.id).some(p => p.name.replace(/\s/g, '') === name.replace(/\s/g, '')); $('pError').textContent = !name ? '포지션 이름을 적어 주세요.' : dup ? '같은 이름의 포지션이 있어요.' : ''; if (!name || dup) return; document.activeElement?.blur(); placing = { name, who: $('pWho').value.trim() }; openPanel(false); render(); };
/** 실내 행사장에 층 더하기 */
function drawFloorBox() { const on = site.kind === 'indoor'; $('floorBox').hidden = !on; if (!on) return; const all = board.floorsOf(site.id); setKids($('floorList'), all.map(v => h('div', { className: 'fixname' }, h('span', { textContent: v.name }), ...(v.f === (site.f0 ?? 1) ? [] : [h('button', { type: 'button', textContent: '지우기', onclick: () => { const r = board.dropFloor(site.id, v.f); $('floorErr').textContent = r.error ?? `${v.name}을 지웠어요`; render(); } })])))); if (!$('floorName').value && document.activeElement !== $('floorName')) $('floorName').value = `${Math.max(...all.map(v => v.f)) + 1}층`; }
function putFloor(plan) { const r = board.addFloor(site.id, $('floorName').value, plan); $('floorErr').textContent = r.error ?? ''; if (r.error) return; $('floorName').value = ''; viewing.set(site.id, r.floor.f); duoDone(`${r.floor.name}을 넣었어요. 지도 왼쪽에서 층을 고르고 [3D 층 보기]로 한꺼번에 볼 수 있어요.`, 9000); render(); }
$('floorSame').onclick = () => { const v = planOf(site, seeF(site)); putFloor({ ...v }); };
$('floorFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const i = await createImageBitmap(f); putFloor(planFrom((c, w, hh) => { const k = Math.min(w / i.width, hh / i.height); c.drawImage(i, (w - i.width * k) / 2, (hh - i.height * k) / 2, i.width * k, i.height * k); }, 1300, Math.round(1300 * site.tall / site.wide))); } catch { $('floorErr').textContent = '이 그림은 열 수 없어요. 사진으로 찍어 올려 주세요.'; } };
/** 근무지·포지션 이름 고치기, 자리 옮기기, 넣은 장소 지우기 */
function drawNames(force = false) {
  const sig = `${site.id}/${S.rev}/${herePosts(site.id).length}`; if (!force && $('nameList').dataset.sig === sig) return; $('nameList').dataset.sig = sig;
  const line = (label, value, save, move, drop) => { const i = h('input', { value, maxLength: 40 }), b = h('button', { type: 'button', textContent: '바꾸기', onclick: () => { const r = save(i.value); $('nError').textContent = r.error ?? '바꿨어요. 지도에도 바로 나와요.'; if (r.error) return i.focus(); i.blur(); $('fPost').replaceChildren(...herePosts(site.id).map(p => new Option(p.name, p.id))); render(); } }); i.setAttribute('aria-label', label); i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); b.click(); } }; const row = h('div', { className: 'fixname' }, i, b); if (move) row.append(h('button', { type: 'button', textContent: '옮기기', onclick: move }), h('button', { type: 'button', textContent: '지우기', onclick: drop })); return row; };
  $('nameList').replaceChildren(h('p', { className: 'lab', textContent: '근무지 이름' }), line('근무지 이름', site.name, v => board.renameSite(site.id, v)), h('p', { className: 'lab', textContent: '포지션 이름' }), ...herePosts(site.id).map(p => line(`${p.name} 이름`, p.name, v => board.renamePost(p.id, v), () => { placing = { name: p.name, move: p.id }; openPanel(false); render(); }, () => { const r = board.dropPost(p.id); $('nError').textContent = r.error ?? `“${p.name}”을(를) 지웠어요`; $('fPost').replaceChildren(...herePosts(site.id).map(q => new Option(q.name, q.id))); render(); })));
  $('placeList').replaceChildren(...S.places.filter(x => x.site === site.id).map(x => h('div', { className: 'fixname' }, h('span', { textContent: x.by ? `${x.name} · ${board.find(x.by)?.name ?? '근무자'}님이 넣음` : x.name }), h('button', { type: 'button', textContent: '지우기', onclick: () => { board.dropPlace(x.id); render(); } }))));
}
$('nameForm').onsubmit = e => e.preventDefault();
$('xReg').onclick = () => { const name = $('xName').value.trim(); if (!name) return void ($('xError').textContent = '장소 이름을 적어 주세요.'); const put = p => { const { error } = board.addPlace(site.id, name, p); $('xError').textContent = error ?? ''; if (!error) { $('xName').value = ''; if (!names) { names = true; T.look(); M.look(); } duoDone(`지금 내가 있는 곳에 “${name}” 이름을 넣었어요`); document.activeElement?.blur(); } render(); }; if (site.kind === 'indoor') return void ($('xError').textContent = '실내 지도에서는 자리를 눌러 넣어 주세요.'); if (boss) return put(boss.pos); $('xError').textContent = '내 위치를 찾고 있어요'; navigator.geolocation.getCurrentPosition(g => put({ lat: g.coords.latitude, lng: g.coords.longitude }), () => { $('xError').textContent = '내 위치를 못 찾았어요. 지도에서 눌러 주세요.'; }, { enableHighAccuracy: true, timeout: 15000 }); };
$('placeForm').onsubmit = e => { e.preventDefault(); const name = $('xName').value.trim(); $('xError').textContent = name ? '' : '장소 이름을 적어 주세요.'; if (!name) return; document.activeElement?.blur(); placing = { name, place: true }; openPanel(false); if (!names) { names = true; T.look(); M.look(); } render(); };
$('placing').onclick = () => { placing = null; render(); };
T.map.on('click', e => {
  if (laying) { if (laying.spots) layTap({ lat: e.lngLat.lat, lng: e.lngLat.lng }); return; }
  if (!placing) { const near = [e.point.x, e.point.y], hit = whole || document.body.classList.contains('bare') ? null : T.map.queryRenderedFeatures([[near[0] - 14, near[1] - 14], [near[0] + 14, near[1] + 14]], { layers: ['spots', 'posts'] })[0]; if (hit) openPost(board.post(hit.properties.id)); return; } if (placing.pin || placing.fit) { const q = { lat: e.lngLat.lat, lng: e.lngLat.lng, ...(layered(site) && { f: seeF(site) }) }; if (site.kind === 'indoor' && !inPlan(site, q)) return void duoDone('도면 안쪽을 눌러 주세요'); const fit = placing.fit; placing = null; return fit ? fitTap(q, fit) : openPin(q); } const p = { lat: e.lngLat.lat, lng: e.lngLat.lng, ...(layered(site) && { f: seeF(site) }) }; if (site.kind === 'indoor' && !inPlan(site, p)) return;
  if (small()) openPanel(true); // 이어서 다음 것을 넣을 수 있게
  if (placing.move) { board.movePost(placing.move, p); placing = null; return render(); }
  if (placing.place) { board.addPlace(site.id, placing.name, p); placing = null; $('xName').value = ''; return render(); }
  const e2 = putPost(placing.name, placing.who, p); placing = null; $('pError').textContent = e2 ?? ''; render();
});
$('fPost').append(...herePosts(site.id).map(p => new Option(p.name, p.id)));
$('back').hidden = LIVE || !(document.referrer.startsWith(location.origin) && !document.referrer.includes('/staff'));
/** 미리 등록한 근무자 목록과 전용 링크 */
const cardText = e => `${e.name}님, ${siteOf(e.site).name} ON-지기예요. ${e.name}님만 쓰는 링크이니 다른 사람에게 보내지 마세요.\n${live.link(siteOf(e.site), e)}`;
// ---- 등록한 사람들에게 문자 이어 보내기 ----
const onPhone = () => matchMedia('(pointer:coarse)').matches; let sendIds = [], sendGo = null;
const notSent = () => S.roster.filter(e => e.site === site.id && !e.used && e.phone && !e.sent), sendList = () => sendIds.map(id => S.roster.find(e => e.id === id)).filter(Boolean);
function openSend(ids = null) { sendIds = ids ?? S.roster.filter(e => e.site === site.id && !e.used && e.phone).map(e => e.id); drawSend(); if (!$('sendBox').open) $('sendBox').showModal(); }
function markSent(x, on = true) { const e = S.roster.find(y => y.id === x.id); if (!e) return; e.sent = on ? Date.now() : null; S.rev++; render(); drawSend(); }
const groupText = x => `${x.name} ON-지기예요. 아래를 누르고 이름과 전화번호를 적으면 들어올 수 있어요.\n${live.link(x)}`;
function drawSend() {
  if (!live) return; const list = sendList(), wait = list.filter(e => !e.used && !e.sent), next = wait[0], x = site; $('sendHead').textContent = `보낼 사람 ${list.length}명 · 보냄 ${list.length - wait.length}명`; $('sendBar').max = Math.max(1, list.length); $('sendBar').value = list.length - wait.length;
  const main = next ? onPhone() ? h('a', { className: 'main sendNext', href: `sms:${next.phone}?body=${encodeURIComponent(cardText(next))}`, onclick: () => { sendGo = next.id; } }, h('b', { textContent: `${next.name}님에게 문자 보내기` }), h('small', { textContent: `${list.length - wait.length + 1}번째 / ${list.length}명 · 문자 앱에서 보내기를 누르고 돌아오세요` })) : h('p', { className: 'hint', textContent: '노트북에서는 문자를 보낼 수 없어요. 휴대폰에서 같은 구글 계정으로 ON-지기를 열면 “아직 문자를 안 보낸 사람”이 떠요. 거기서 이어서 보내세요. 카톡 PC로 보낼 때는 아래 [복사]를 쓰세요.' }) : h('p', { className: 'done', textContent: '모두 보냈어요!' });
  const nums = [...new Set(wait.map(e => e.phone))], packs = []; for (let i = 0; i < nums.length; i += 20) packs.push(nums.slice(i, i + 20));
  const group = onPhone() && wait.length > 1 ? h('details', {}, h('summary', { textContent: '한 번에 모두 보내기 (단체 문자)' }), h('p', { className: 'hint', textContent: '모두에게 같은 주소가 가요. 받은 사람이 이름과 전화번호를 적으면, 명단과 맞는 사람을 총괄이 한 번에 허가해요. 문자 앱의 “그룹 대화”가 켜져 있으면 서로 번호가 보일 수 있으니 꺼 주세요. 단체 문자는 요금제에 따라 돈이 들 수 있어요.' }), ...packs.map((p, i) => h('a', { className: 'plain groupSms', href: `sms:${p.join(',')}?body=${encodeURIComponent(groupText(x))}`, textContent: `${packs.length > 1 ? `${i + 1}묶음 ` : ''}${p.length}명에게 한 번에 보내기`, onclick: () => { const ids = wait.filter(e => p.includes(e.phone)).map(e => e.id); setTimeout(() => { for (const e of S.roster) if (ids.includes(e.id)) e.sent = Date.now(); S.rev++; render(); drawSend(); }, 1500); } }))) : '';
  setKids($('sendMain'), [main, group]); setKids($('sendRows'), list.map(e => h('div', { className: `sendRow${e.used ? ' in' : e.sent ? ' ok' : e === next ? ' now' : ''}` }, h('span', {}, h('b', { textContent: e.name }), h('small', { textContent: `${e.phone} · ${e.used ? '들어왔어요' : e.sent ? `${clock(e.sent)} 보냄` : '아직 안 보냄'}` })), ...(e.used ? [] : [onPhone() ? h('a', { href: `sms:${e.phone}?body=${encodeURIComponent(cardText(e))}`, textContent: e.sent ? '다시' : '문자', onclick: () => { sendGo = e.id; } }) : h('button', { type: 'button', textContent: '복사', onclick: async ev => { try { await navigator.clipboard.writeText(cardText(e)); ev.target.textContent = '복사함'; } catch { ev.target.textContent = '못 했어요'; } } }), h('button', { type: 'button', textContent: e.sent ? '안 보냄' : '보냄', onclick: () => markSent(e, !e.sent) })]))));
}
/* 문자 앱에 다녀오면 보낸 것으로 적고 다음 사람을 띄운다. 안 보냈으면 [안 보냄]을 누른다 */ document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible' || !sendGo) return; const e = S.roster.find(x => x.id === sendGo); sendGo = null; if (e) markSent(e); });
$('sendShut').onclick = () => $('sendBox').close();
/** 공용 링크로 신청한 사람 가운데 이름과 전화번호가 명단과 맞는 사람 */
const listed = () => board.waiting().filter(w => w.site === site.id).map(w => [w, S.roster.find(e => e.site === site.id && !e.used && e.phone && e.phone === w.phone && e.name.replace(/\s/g, '') === w.name.replace(/\s/g, ''))]).filter(x => x[1]);
const allowListed = () => { const l = listed(); for (const [w, e] of l) { Object.assign(w, { post: e.post, name: e.name }); e.used = w.id; board.approve(w.id); } S.rev++; duoDone(`명단과 맞는 ${l.length}명을 허가했어요.`); render(); };
function drawRoster() {
  const left = notSent().length, fit = listed().length; setKids($('sendAsk'), [...(fit ? [h('button', { type: 'button', className: 'main', textContent: `명단과 이름·번호가 맞는 ${fit}명 한 번에 허가`, onclick: allowListed })] : []), ...(left ? [h('button', { type: 'button', className: 'main', textContent: `아직 문자를 안 보낸 사람 ${left}명 · 이어서 보내기`, onclick: () => openSend() })] : [])]);
  const list = S.roster.filter(e => e.site === site.id).sort((a, b) => !!a.used - !!b.used || a.name.localeCompare(b.name)), wait = list.filter(e => !e.used).length;
  setKids($('roster'), list.length ? [h('h3', { textContent: `등록한 근무자 ${list.length}명 · 아직 안 들어온 사람 ${wait}명` }), ...list.map(e => h('div', { className: 'ask tall' }, h('span', {}, h('b', { textContent: e.name }), h('small', { textContent: `${postName(e.post)}${e.phone ? ` · ${e.phone}` : ''} · ${e.used ? '들어왔어요' : e.sent ? `${clock(e.sent)}에 문자 보냄` : '링크를 보내 주세요'}` })), ...(e.used ? [] : [h('a', { className: 'yes', href: `sms:${e.phone}?body=${encodeURIComponent(cardText(e))}`, textContent: '문자로 링크 보내기', onclick: () => { sendGo = e.id; } }), h('button', { type: 'button', textContent: '공유', onclick: async () => { try { if (navigator.share) await navigator.share({ text: cardText(e) }); else { await navigator.clipboard.writeText(cardText(e)); $('fError').textContent = '보낼 글을 복사했어요'; } } catch { /* 보내기를 그만둔 것 */ } } })]), h('button', { type: 'button', textContent: '지우기', onclick: () => { S.roster = S.roster.filter(x => x !== e); render(); } })))] : []);
}
$('wipePeople').onclick = async () => {
  const b = $('wipePeople'), calm = () => { b.dataset.sure = ''; b.textContent = '행사 끝 · 등록된 사람 모두 내보내기'; };
  if (b.dataset.sure !== site.id) { b.dataset.sure = site.id; b.textContent = `한 번 더 누르면 “${site.name}”에 등록된 사람이 모두 나가고 전화번호가 지워져요. 오간 말과 사진은 남아요`; return setTimeout(calm, 9000); }
  calm(); selected = calling = null; try { const ids = S.workers.filter(w => w.site === site.id).map(w => w.id); board.retireAll(site.id); render(); await Promise.all(ids.map(id => live.cutOff(site.id, id))); duoDone('등록된 사람을 모두 내보내고 전화번호를 지웠어요. 오간 말, 사진, 포지션은 그대로 있어요.', 9000); } catch (e) { console.warn(e?.code ?? e); duoDone('다 지우지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.', 9000); } render();
};
$('recheck').onclick = () => { site.recheck = !site.recheck; duoDone(site.recheck ? '나갔다 들어오면 다시 허락받아야 해요' : '나갔다 들어와도 허락 없이 들어와요'); render(); };
/** 등록하자마자 그 사람 링크를 크게 보여 준다. 여기서 바로 보낸다 */
let cardFor = null;
function showCard(e, again = false) {
  cardFor = e.id;
  const t = cardText(e), url = live.link(siteOf(e.site), e), note = h('p', { className: 'hint', role: 'status', textContent: `${e.name}님만 쓰는 링크예요. 누르고 동의하면 허락 없이 바로 들어와요.` }), copy = async () => { try { await navigator.clipboard.writeText(t); note.textContent = '복사했어요. 문자나 카톡에 붙여 넣으세요.'; } catch { note.textContent = '복사하지 못했어요. 아래 주소를 길게 눌러 복사하세요.'; } }, shut = () => { $('invited').hidden = true; };
  $('invited').replaceChildren(h('b', { textContent: `${e.name}님을 “${postName(e.post)}”에 등록했어요` }), note, h('code', { textContent: url }), h('div', { className: 'pair' }, h('a', { className: 'main', href: `sms:${e.phone ?? ''}?body=${encodeURIComponent(t)}`, textContent: '문자로 보내기' }), h('button', { type: 'button', className: 'main kakao', textContent: '카톡 등으로', onclick: async () => { try { if (navigator.share) await navigator.share({ text: t }); else await copy(); } catch { /* 보내기를 그만둔 것 */ } } })), h('div', { className: 'pair' }, h('button', { type: 'button', className: 'plain', textContent: '링크 복사', onclick: copy }), ...(again ? [h('button', { type: 'button', className: 'plain', textContent: '한 명 더 등록', onclick: () => { shut(); tab = 'gate'; openPanel(true); render(); $('add').scrollIntoView(); $('fName').focus(); } })] : []), h('button', { type: 'button', className: 'plain', textContent: '닫기', onclick: shut })));
  $('invited').hidden = false; if (small()) openPanel(false); $('invited').scrollTop = 0;
}
$('manyGo').onclick = () => { const rows = parseCrew($('many').value, herePosts(site.id), $('fPost').value), bad = []; let n = 0; for (const r of rows) { const x = board.enroll(r); if (x.entry) n++; else bad.push(x.error); } $('fError').textContent = rows.length ? `${n}명을 등록했어요${bad.length ? ` · 못 한 것 ${bad.length}명: ${bad[0]}` : ''}` : '한 줄에 한 명씩 적어 주세요.'; if (n && !bad.length) $('many').value = ''; document.activeElement?.blur(); render(); };
$('add').onsubmit = e => { e.preventDefault(); if (live) { const r = board.enroll({ name: $('fName').value, phone: $('fPhone').value, post: $('fPost').value || 'self', site: site.id }); $('fError').textContent = r.error ?? ''; document.activeElement?.blur(); if (r.entry) { $('fName').value = $('fPhone').value = ''; showCard(r.entry, true); } else { const old = S.roster.find(x => x.site === site.id && !x.used && x.name === $('fName').value.trim() && x.phone === (phoneText($('fPhone').value) || '')); if (old) { $('fError').textContent = ''; showCard(old, true); } else $('fError').scrollIntoView({ block: 'center' }); } return render(); } const r = board.add({ name: $('fName').value, phone: $('fPhone').value, post: $('fPost').value }); $('fError').textContent = r.error ?? ''; if (r.worker) { showInvite(r.worker); $('fName').value = $('fPhone').value = ''; } render(); };

if (live) {
  live.oncast = () => { catchClips(); const list = live.casts().filter(c => board.find(c.id)), fresh = list.find(c => !heardOf.cast.has(`${c.id}/${c.at}`)); for (const c of list) heardOf.cast.add(`${c.id}/${c.at}`); drawCast(); if (fresh && inScope(board.find(fresh.id).site)) { chime(); setTimeout(() => speakOut(`${board.find(fresh.id).name}님이 실시간 영상을 켰어요.`), 700); } };
  live.onchange = () => { if (!S.sites.includes(site)) site = S.sites[0] ?? site; if (role === 'worker') { const was = me.status; me = board.find(live.uid) ?? me; if (was !== me.status && me.status === 'invited') focusMe(); } render(); };
  for (const id of ['jDemo', 'addDemo']) $(id).hidden = true; for (const id of ['addHint', 'manyBox']) $(id).hidden = false; $('addTitle').textContent = '근무자 직접 등록하기';
  if (role === 'worker' && live.card) { const n = live.card.name || '근무자'; $('jName').value = live.card.name; $('joinTitle').textContent = `${n}님, 안녕하세요`; $('joinText').textContent = `총괄 팀장이 ${n}님을 근무자로 등록했어요. 아래를 누르면 시작할 수 있어요.`; for (const id of ['jSiteBox', 'jNameBox', 'jPhoneBox', 'jPostBox']) $(id).dataset.off = 1; $('join').querySelector('button').textContent = '들어가기'; } for (const id of ['jPhoneBox', 'linkBox', 'eraseBox', 'cLive']) $(id).hidden = false; $('jName').placeholder = '이름'; $('again').textContent = '다시 근무하러 들어가기'; for (const e of document.querySelectorAll('.keepText')) e.textContent = '구글 Firebase의 싱가포르 서버에 두어요. 위치는 쉬거나 나갈 때, 메시지·사진은 총괄이 정한 보관 기간(처음 30일, 길게는 2년)이 지난 뒤, 이름과 전화번호는 총괄이 행사를 끝내고 지울 때 지워져요. 업무 일지에 옮긴 내용은 일지와 함께 보관해요'; $('cKeep').textContent = '위치는 쉬거나 나갈 때, 메시지·사진·지시는 업무 기록이라 행사가 끝나고 보관 기간(처음 30일, 길게는 2년)이 지난 뒤. 나가거나 총괄이 나를 지워도 그때까지 남아요. 먼저 지우고 싶으면 총괄에게 말하세요, 이름과 전화번호는 총괄이 근무지를 지울 때. 업무 일지에 옮긴 내용은 일지와 함께 보관';
  if (role === 'owner') { const L = $('linkBox'), note = h('p', { className: 'hint', textContent: '이 링크를 받은 사람은 신청만 할 수 있어요. 회원님이 허락해야 들어와요.' }); L.append(h('h3', { textContent: '근무자 초대하기' }), note, h('button', { className: 'main', type: 'button', textContent: '초대 링크 보내기', onclick: async () => { const url = live.link(site), text = `${site.name} ON-지기입니다. 링크를 열고 이름을 적어 신청해 주세요.`; try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text}\n${url}`); note.textContent = `복사했어요: ${url}`; } } catch (e) { if (e.name !== 'AbortError') note.textContent = url; } } }), h('button', { className: 'plain', type: 'button', textContent: '총괄 로그아웃', onclick: live.logout }));
    $('erase').onclick = async () => { if ($('erase').dataset.sure !== site.id) { $('erase').dataset.sure = site.id; $('erase').textContent = `“${site.name}”의 근무자, 메시지, 사진, 저장한 일지가 모두 지워져요. 한 번 더 누르면 지워요`; return setTimeout(() => { $('erase').dataset.sure = ''; $('erase').textContent = '이 근무지와 모든 기록 지우기'; }, 8000); } const id = site.id; if (S.sites.length === 1) board.addSite({ name: '새 근무지', kind: 'outdoor', center: site.center }); setSite(S.sites.find(x => x.id !== id)); live.push(); await live.erase(id); }; }
  if (role === 'owner' && !live.master && live.canMake) { $('finish').hidden = false; $('finish').onclick = async () => { const f = $('finish'); if (!f.dataset.sure) { f.dataset.sure = 1; f.textContent = '일지를 먼저 내려받으세요. 저장한 일지도 지워져요. 한 번 더 누르면 근무자, 기록, 사진이 모두 지워지고 되돌릴 수 없어요'; return setTimeout(() => { delete f.dataset.sure; f.textContent = '사용 끝내기 · 모든 자료 지우고 나가기'; }, 9000); } f.disabled = true; try { await live.finish(); } catch (e) { console.warn(e?.code ?? e); f.disabled = false; f.textContent = '지우지 못했어요. 인터넷을 확인하고 새로고침해 주세요'; } }; }
  if (role === 'worker') { try { seeAll = !!localStorage.getItem(`onj-all-${me.site}`); } catch { /* 꺼진 채로 시작 */ } }
  if (role === 'worker' && board.find(me.id)?.status === 'done') $('again').click(); // 나갔던 사람이 링크를 열면 바로 동의 화면부터
  if (role === 'owner') bossHere(); else if (me.post) focusMe(); // 저장된 근무지에서 시작한다
  if (joining) fillJoin();
  setInterval(() => { if (role === 'worker' && me.pos) guideTick(Date.now()); planTick(Date.now()); render(); }, 1000);
}
// ---- 가짜 움직임: 야외는 걷는 속도의 10배, 안내를 따라갈 때는 말이 들리게 천천히 ----
if (!live) setInterval(() => { planTick(Date.now());
  const t = Date.now();
  for (const w of S.workers) {
    if (!w.pos) continue; const indoor = siteOf(w.site).kind === 'indoor';
    if (w === me) guideTick(t);
    else if (w.status === 'moving' && w.order) { const to = board.post(w.order.to); if (!walks.has(w.id)) walks.set(w.id, indoor ? indoorWay(siteOf(w.site), w.pos, to).line.slice(1) : [to]); const q = walks.get(w.id); board.move(w.id, step(w.pos, q, indoor ? 2.5 : 7), t); if (!q.length) { walks.delete(w.id); board.arrive(w.id); board.say(w.id, '도착했습니다', t); fade(w); } }
    else if (rescue.has(w.id)) { const q = rescue.get(w.id); if (q.to === 'go' && (q.there || !q.way || !w.call?.done)) board.move(w.id, w.pos, t); else { board.move(w.id, step(w.pos, q.way, indoor ? 2 : 5), t); if (!q.way.length) { if (q.to === 'back') rescue.delete(w.id); else { q.there = true; board.say(w.id, '현장에 도착했습니다', t); fade(w); } } } }
    else { walks.delete(w.id); const p = board.post(w.post) ?? w.pos, a = t / 9000 + w.name.charCodeAt(0), k = indoor ? .25 : 1; board.move(w.id, { lat: p.lat + 5e-5 * k * Math.sin(a), lng: p.lng + 9e-5 * k * Math.cos(a * 1.3) }, t); }
  }
  render();
}, 500);
$('drill').hidden = LIVE; $('drill').onclick = () => { if (board.emergency()) return duoDone('지금 긴급이 울리고 있어요. [해결됨]을 누른 뒤 다시 해 보세요.'); if (site.id !== S.sites[0].id) setSite(S.sites[0]); const w = crew[2]; if (!w.pos) return; board.say(w.id, '상황 발생! 지금 도와주세요', Date.now(), true); if (small()) openPanel(false); T.map.easeTo({ center: ll(w.pos), zoom: 16.4, offset: small() ? [0, -90] : [0, 0] }); render(); };
// 연습: 전체 관리를 처음 열면 다른 도시의 근무자들이 차례로 말한다
let chatted = false; function chatter() { if (chatted) return; chatted = true; [['서준', '정문에 줄이 길어요. 한 명 더 보내 주세요'], ['아라', '안내 책자가 다 떨어졌어요'], ['지호', '정문 준비 끝났습니다']].forEach(([n, text], i) => later(900 + i * 1800, () => { board.say(S.workers.find(w => w.name === n)?.id, text, Date.now()); chime(); })); }
if (!live) for (const e of document.querySelectorAll('.keepText')) e.textContent = '연습 화면이라 어디에도 저장하지 않아요. 진짜로 쓸 때는 보관하는 곳과 지우는 때가 여기에 나와요';
if (!live) later(3500, () => { board.say(crew[1].id, '나 지금 화장실 가고 싶은데 교대 좀 누가 올 수 있나요?', Date.now()); chime(); });
T.map.on('load', render); M.map.on('load', render); render();
