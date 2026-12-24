import { distance, distanceText, walkText } from './lib/geo.js';
import { CATEGORIES, nearby, venueNear } from './lib/places.js';
import { parseRoute, createGuide, createScout, roundMeters, command, naverUrl, TASTES } from './lib/nav.js';
import { headingFrom, directionName, smooth } from './lib/heading.js';
import { createWatcher, alertText } from './lib/alerts.js';
import { helpText } from './lib/help.js';
import { placeName, shouldLookup } from './lib/name.js';
import { t, lang, setLang, pickLang, LANGS, VOICE } from './lib/i18n.js';

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const SATELLITE = {
  type: 'raster', tileSize: 256, maxzoom: 14,
  tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg'],
  attribution: '<a href="https://cloudless.eox.at" target="_blank" rel="noopener">EOxCloudless</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2024)',
};
const named = {}; // 이름을 적는 지도 층 → 길처럼 한 줄인지
const empty = { type: 'FeatureCollection', features: [] };
let trip = null, map, me, here = null, lastName = null, following = true, flying = false, picked = null, spinning = true, watchId = null, heading = null, solid = false, headingUp = false, watcher = null, awake = null, place = null, korean = null;

/** 고른 언어를 크게, 다른 하나를 작게 적는다(한국어는 영문, 그 밖에는 한글). 길 이름은 한 줄로 이어 적는다 */
function bothNames(oneLine) {
  const ko = ['coalesce', ['get', 'name:ko'], ['get', 'name'], ''], en = ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name:latin'], ''];
  const main = lang() === 'ko' ? ko : ['coalesce', ['get', `name:${lang()}`], ['get', 'name:en'], ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name'], ''], sub = lang() === 'ko' ? en : ko;
  return ['case', ['any', ['==', sub, ''], ['==', sub, main]], ['format', main, {}], ['format', main, {}, oneLine ? '  ' : '\n', {}, sub, { 'font-scale': .8 }]];
}
/** 두 나라말 이름을 쓰고, 멀리서는 위성사진이 보이다가 가까이 가면 지도로 바뀌게 한다 */
function koreanStyle(style) {
  for (const l of style.layers)
    if (l.layout?.['text-field'] && JSON.stringify(l.layout['text-field']).includes('name'))
      { named[l.id] = String(l.layout['symbol-placement'] ?? '').startsWith('line'); l.layout['text-field'] = bothNames(named[l.id]); }
  for (const l of style.layers) {
    if (l.id === 'building') delete l.maxzoom; // 위에서 볼 때 쓰는 납작한 건물
    if (l.type === 'fill-extrusion') { // 높을수록 유리 건물처럼 푸르게
      l.layout = { ...l.layout, visibility: 'none' };
      Object.assign(l.paint, { 'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 5], 0, '#f2e8d8', 15, '#e8d3b2', 40, '#c9d3dc', 90, '#8fb3d3', 180, '#4d83b8'], 'fill-extrusion-opacity': .96, 'fill-extrusion-vertical-gradient': true });
    }
  }
  style.light = { anchor: 'map', position: [1.3, 225, 40], color: '#fff6e6', intensity: .42 };
  style.projection = { type: 'globe' };
  style.sources.satellite = SATELLITE;
  style.sources.accuracy = { type: 'geojson', data: empty };
  style.sources.spots = { type: 'geojson', data: empty };
  style.sources.route = { type: 'geojson', data: empty };
  style.sources.picked = { type: 'geojson', data: empty };
  const at = style.layers.findIndex(l => l.type === 'fill-extrusion' || l.type === 'symbol');
  style.layers.splice(at, 0,
    { id: 'satellite', type: 'raster', source: 'satellite', maxzoom: 15.5, paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 13.2, 1, 15.2, 0], 'raster-fade-duration': 150 } },
    { id: 'accuracy', type: 'fill', source: 'accuracy', paint: { 'fill-color': '#1d6bff', 'fill-opacity': .14 } });
  style.layers.push(
    { id: 'route-edge', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 13 } },
    { id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#1d6bff', 'line-width': 8 } },
    { id: 'spots', type: 'circle', source: 'spots', minzoom: 11, paint: { 'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 11, 4, 17, 60], 'circle-color': '#d92d20', 'circle-opacity': .22, 'circle-stroke-color': '#d92d20', 'circle-stroke-width': 2, 'circle-pitch-alignment': 'map' } },
    { id: 'picked', type: 'circle', source: 'picked', paint: { 'circle-radius': 9, 'circle-color': ['get', 'color'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } },
    { id: 'picked-name', type: 'symbol', source: 'picked', layout: { 'text-field': ['get', 'name'], 'text-size': 14, 'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-font': ['Noto Sans Regular'], 'text-max-width': 9 }, paint: { 'text-color': '#131722', 'text-halo-color': '#fff', 'text-halo-width': 2 } });
  return style;
}

function circle({ lat, lng }, radius) {
  const ring = [], k = radius / 111320;
  for (let i = 0; i <= 48; i++) { const a = i / 24 * Math.PI; ring.push([lng + k * Math.cos(a) / Math.cos(lat * Math.PI / 180), lat + k * Math.sin(a)]); }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } };
}

function say(text) { $('problem').textContent = text; $('problem').hidden = !text; }

async function openMap() {
  const res = await fetch(STYLE, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`style ${res.status}`);
  map = new maplibregl.Map({ container: 'map', style: koreanStyle(await res.json()), center: [127.5, 24], zoom: innerWidth < 600 ? 1.1 : 1.9, attributionControl: false, localIdeographFontFamily: '"Apple SD Gothic Neo","Noto Sans KR",sans-serif', maxPitch: 70 });
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'top-left');
  map.setPadding({ top: 0, left: 0, right: 0, bottom: innerHeight * .36 });
  map.on('dragstart', () => { following = false; headingUp = false; });
  map.on('rotatestart', e => { if (e.originalEvent) headingUp = false; });
  map.on('rotate', drawCompass);
  map.on('click', () => { if (flying) { map.stop(); arrive(false); } });
  await new Promise(done => map.once('load', done));
  document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'); // 출처는 ⓘ를 누르면 펼쳐진다
  if (!calm) requestAnimationFrame(spin);
}
let before = 0;
function spin(now) {
  if (!spinning) return;
  if (before) { const c = map.getCenter(); map.jumpTo({ center: [c.lng + Math.min(60, now - before) * .003, c.lat] }); }
  before = now; requestAnimationFrame(spin);
}

const camera = () => ({ center: [here.lng, here.lat], zoom: here.accuracy > 1000 ? 12.5 : 16.3, pitch: solid ? 62 : 0, bearing: headingUp && heading !== null ? heading : solid ? map.getBearing() : 0, padding: { top: 0, left: 0, right: 0, bottom: Math.min($('sheet').offsetHeight, innerHeight * .6) } });
function arrive(animate = !calm) {
  spinning = false; following = true;
  document.body.classList.remove('intro');
  $('sheet').hidden = $('tools').hidden = false;
  if (!animate) { flying = false; map.jumpTo(camera()); return; }
  flying = true;
  map.flyTo({ ...camera(), duration: 5000, curve: 1.5, essential: true });
  map.once('moveend', () => { flying = false; });
}

function onPosition({ coords }) {
  const first = !here;
  here = { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy };
  say('');
  me ??= new maplibregl.Marker({ element: Object.assign(document.createElement('div'), { className: 'me' }), rotationAlignment: 'map', pitchAlignment: 'map' });
  me.setLngLat([here.lng, here.lat]).addTo(map);
  map.getSource('accuracy').setData(circle(here, Math.min(here.accuracy, 5000)));
  showVenue(); lookUpName(); checkSpots({ ...here, speed: coords.speed });
  if (trip) return follow();
  if (first) arrive();
  else if (following && !flying && !picked && $('plan').hidden) map.easeTo({ center: [here.lng, here.lat], duration: calm ? 0 : 600 });
}

function onProblem(error) {
  if (here) return; // 이미 위치를 아는 동안 잠깐 끊긴 것은 넘어간다
  navigator.geolocation.clearWatch(watchId);
  $('go').disabled = false; $('go').textContent = t('retry');
  say(t(error.code === 1 ? 'denied' : 'notFound'));
}

async function lookUpName() {
  if (!shouldLookup(lastName, here, Date.now())) return;
  lastName = { ...here, at: Date.now() };
  const spot = lastName, l = lang(), ask = { ko: 'ko', en: 'en', ja: 'ja,en', zh: 'zh-Hans,zh,en' };
  let name = null, other = null;
  try { name = placeName(await askName(spot, ask[l]), l); } catch { /* 아래에서 안내한다 */ }
  if (spot !== lastName) return;
  place = name; korean = l === 'ko' ? name : null;
  $('area').textContent = name ? name.area : t('me');
  $('near').textContent = here.accuracy > 1000 ? t('rough') : name ? name.near : t('noName');
  $('english').textContent = '';
  if (!name) return;
  await new Promise(r => setTimeout(r, 1500)); // 무료 서비스 약속: 1초에 한 번까지만
  if (spot !== lastName) return;
  try { const o = l === 'ko' ? 'en' : 'ko'; other = placeName(await askName(spot, o), o); } catch { return; /* 둘째 언어는 없어도 된다 */ }
  if (spot !== lastName || !other) return;
  if (l !== 'ko') korean = other;
  if (other.area !== name.area) $('english').textContent = other.area;
}
async function askName({ lat, lng }, language) {
  const q = new URLSearchParams({ format: 'jsonv2', lat, lon: lng, zoom: 18, 'accept-language': language });
  const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${q}`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`name ${res.status}`);
  return res.json();
}

// ---- 방향 ----
function drawCompass() {
  const up = map.getBearing();
  $('dial').style.transform = `rotate(${-up}deg)`;
  $('dial').style.setProperty('--up', `${up}deg`);
}
let said = '';
function onTurn(event) {
  const next = headingFrom(event, screen.orientation?.angle ?? 0);
  if (next === null || !me) return;
  heading = smooth(heading, next);
  me.setRotation(heading); me.getElement().classList.add('facing');
  $('needle').hidden = false; $('needle').style.transform = `rotate(${heading}deg)`;
  const d = directionName(heading);
  if (d !== said) { said = d; $('facing').textContent = t('facing', { dir: d }) + (lang() === 'ko' ? ` · ${t('facing', { dir: directionName(heading, 'en') }, 'en')}` : ''); }
  if (headingUp && !flying && !picked) map.setBearing(heading);
}
function startCompass() {
  const listen = () => { addEventListener('deviceorientationabsolute', onTurn); addEventListener('deviceorientation', onTurn); };
  const ask = window.DeviceOrientationEvent?.requestPermission; // 아이폰은 허락을 받아야 한다
  if (ask) ask.call(DeviceOrientationEvent).then(a => { if (a === 'granted') listen(); }).catch(() => {}); else listen();
}
function setSolid(on) {
  solid = on; $('tilt').setAttribute('aria-pressed', on);
  if (map.getLayer('building-3d')) map.setLayoutProperty('building-3d', 'visibility', on && !picked ? 'visible' : 'none');
}

function showVenue() {
  const v = venueNear(here);
  $('venue').hidden = !v;
  if (v) { $('venue').href = v.site; $('venue').textContent = t('venue', { name: lang() === 'ko' ? `${v.name} ${v.en}` : v.en }); }
}

function choose(id) {
  picked = picked === id ? null : id;
  for (const b of $('chips').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.id === picked);
  $('list').hidden = $('close').hidden = !picked;
  $('list').replaceChildren();
  map.getSource('picked').setData(empty);
  setSolid(solid);
  if (picked) showPlaces();
}
const note = text => { const li = document.createElement('li'); li.append(Object.assign(document.createElement('span'), { className: 'note', textContent: text })); return li; };

function placeRow(p) {
  const li = document.createElement('li'), b = document.createElement('button'), a = document.createElement('button');
  b.className = 'place';
  b.append(Object.assign(document.createElement('b'), { textContent: p.label }), ...(p.sub ? [Object.assign(document.createElement('span'), { textContent: p.sub, className: 'en' })] : []), Object.assign(document.createElement('span'), { textContent: `${distanceText(p.meters)} · ${walkText(p.meters)}` }));
  b.onclick = () => { following = false; map.easeTo({ center: [p.lng, p.lat], zoom: 17, duration: calm ? 0 : 700 }); };
  Object.assign(a, { className: 'goto', textContent: t('route'), onclick: () => openPlan(p) });
  a.setAttribute('aria-label', `${p.label}, ${t('route')}`);
  li.append(b, a); return li;
}

async function showPlaces() {
  const wanted = picked, cat = CATEGORIES.find(c => c.id === wanted);
  $('list').replaceChildren(note(t('searching')));
  map.stop(); flying = false; map.jumpTo({ ...camera(), pitch: 0, bearing: 0, zoom: 15 });
  // 화면을 옮긴 직후에는 아직 새 지도 조각을 청하기 전이라, 다 그려질 때까지 기다린다
  map.triggerRepaint();
  await Promise.race([new Promise(r => map.once('idle', r)), new Promise(r => setTimeout(r, 12000))]);
  if (picked !== wanted) return;
  const places = nearby(map.querySourceFeatures('openmaptiles', { sourceLayer: 'poi' }), here, wanted);
  map.getSource('picked').setData({ type: 'FeatureCollection', features: places.map(p => ({ type: 'Feature', properties: { name: p.sub ? `${p.label}\n${p.sub}` : p.label, color: cat.color }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } })) });
  $('list').replaceChildren(...places.map(placeRow), note(t(places.length ? 'listNote' : 'nothing')));
}

{ const a = Object.assign(document.createElement('a'), { href: 'staff/' }); a.dataset.id = 'staff'; $('chips').append(a); }
for (const c of CATEGORIES) {
  const b = Object.assign(document.createElement('button'), { onclick: () => choose(c.id) });
  b.dataset.id = c.id; b.style.setProperty('--c', c.color); b.setAttribute('aria-pressed', false);
  $('chips').append(b);
}
$('close').onclick = () => { if (picked) return choose(picked); $('list').hidden = $('close').hidden = true; $('list').replaceChildren(); $('findText').value = ''; };
$('recenter').onclick = () => { if (picked) choose(picked); arrive(!calm && map.getZoom() < 10); if (!flying) map.easeTo({ ...camera(), duration: calm ? 0 : 700 }); };

// ---- 언어 ----
function applyLanguage() {
  document.documentElement.lang = lang(); document.title = t('title');
  for (const e of document.querySelectorAll('[data-t]')) if (!(e.id === 'area' && here)) e.textContent = t(e.dataset.t);
  for (const e of document.querySelectorAll('[data-a]')) e.setAttribute('aria-label', t(e.dataset.a));
  t('letters').split('|').forEach((c, i) => { $('dial').querySelector('i.' + 'nesw'[i]).firstChild.data = c; });
  for (const b of $('chips').children) { const small = lang() === 'ko' ? [Object.assign(document.createElement('small'), { textContent: t(b.dataset.id, {}, 'en') })] : []; b.replaceChildren(t(b.dataset.id), ...small); }
  if (map?.isStyleLoaded() || here) for (const [id, line] of Object.entries(named)) if (map.getLayer(id)) map.setLayoutProperty(id, 'text-field', bothNames(line));
  $('findText').placeholder = t('searchHint'); $('findMic').setAttribute('aria-label', t('speakTo')); $('findText').setAttribute('aria-label', t('searchHint'));
  if (!here) return;
  said = ''; $('facing').textContent = ''; lastName = null; lookUpName(); showVenue();
  if (watcher) $('watching').textContent = t('watching', { mode: t(watcher.mode === 'drive' ? 'modeDrive' : 'modeWalk') }); else $('watching').textContent = '';
  if (picked) showPlaces();
}
for (const [id, name] of Object.entries(LANGS)) $('lang').append(new Option(name, id));
let savedLang = null; try { savedLang = localStorage.getItem('lang'); } catch { /* 저장이 막혀 있어도 된다 */ }
setLang(pickLang(savedLang, navigator.language)); $('lang').value = lang();
$('lang').onchange = () => { setLang($('lang').value); try { localStorage.setItem('lang', lang()); } catch { /* 이번에만 바뀐다 */ } applyLanguage(); };
applyLanguage();

let ready = openMap();
ready.catch(() => { ready = null; });
// ---- 사고 많은 곳 알림 ----
/** 새 안내가 먼저다. 권하는 말(wait)은 앞말이 끝난 뒤에 한다 */
function speak(text, wait = false) {
  if (!window.speechSynthesis) return;
  if (!wait) speechSynthesis.cancel();
  speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(text), { lang: VOICE[lang()] }));
}
let hide;
function checkSpots(at) {
  if (!watcher) return;
  const [hit] = watcher.move(at, Date.now());
  $('watching').textContent = t('watching', { mode: t(watcher.mode === 'drive' ? 'modeDrive' : 'modeWalk') });
  if (!hit) return;
  const t = alertText(hit);
  $('alertTitle').textContent = t.title; $('alertDetail').textContent = t.detail; $('alert').hidden = false;
  navigator.vibrate?.([300, 120, 300]);
  speak(t.speech);
  clearTimeout(hide); hide = setTimeout(() => { $('alert').hidden = true; }, 12000);
}
/** 화면이 꺼지면 웹앱은 멈추므로, 알림을 켠 동안에는 화면을 켜 둔다 */
async function stayAwake() { try { awake = await navigator.wakeLock?.request('screen'); } catch { awake = null; } }
document.addEventListener('visibilitychange', () => { if ((watcher || trip) && document.visibilityState === 'visible') stayAwake(); });
$('bell').onclick = async () => {
  if (watcher) {
    watcher = null; awake?.release(); awake = null; $('alert').hidden = true; $('watching').textContent = '';
    $('bell').setAttribute('aria-pressed', false); map.getSource('spots').setData(empty); return;
  }
  speak(t('alertOn')); // 버튼을 누른 순간에 한 번 말해야 나중에도 소리가 난다
  $('watching').textContent = t('loadingData');
  try {
    const res = await fetch('data/accidents.json');
    if (!res.ok) throw new Error(`data ${res.status}`);
    const spots = await res.json();
    watcher = createWatcher(spots);
    map.getSource('spots').setData({ type: 'FeatureCollection', features: spots.map(s => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [s.lng, s.lat] } })) });
    $('bell').setAttribute('aria-pressed', true); stayAwake(); checkSpots({ ...here, speed: null });
    $('watching').textContent += `. ${t('keepOn')}`;
  } catch { speak(t('noData')); $('watching').textContent = t('noData'); }
};
// ---- 목적지 찾기와 음성 길 안내 ----
let target = null, scout = null, offered = null, lastCue = '', asked = 0;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 이번에만 쓴다 */ } } };
let likes = store.get('likes', ['art', 'history', 'nature']);
const farWords = m => { const n = roundMeters(m); return n >= 1000 ? t('kilometers', { n: (n / 1000).toFixed(1) }) : t('meters', { n }); };
const turnWords = k => t(`go${k[0].toUpperCase()}${k.slice(1)}`);
const line = points => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: points.map(p => [p.lng, p.lat]) } });

function listen(button, done) {
  const Rec = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (!Rec) return done(null);
  const rec = new Rec(); let text = '', failed = false; rec.lang = VOICE[lang()];
  window.speechSynthesis?.cancel(); button.classList.add('on');
  rec.onresult = e => { text = e.results[0][0].transcript; };
  rec.onerror = e => { failed = e.error === 'not-allowed' || e.error === 'service-not-allowed'; };
  rec.onend = () => { button.classList.remove('on'); done(failed ? null : text); };
  try { rec.start(); } catch { button.classList.remove('on'); done(null); }
}
$('findMic').onclick = () => listen($('findMic'), text => {
  if (text === null) { $('findText').placeholder = t('noMic'); return $('findText').focus(); }
  if (!text) return;
  $('findText').value = text.replace(/[.。]$/, '').replace(/(으로|로)?\s*(가자|가줘|가 줘|안내해\s*줘|찾아\s*줘)$/, '').trim(); search();
});
$('find').onsubmit = e => { e.preventDefault(); $('findText').blur(); search(); };
async function search() {
  const q = $('findText').value.trim();
  if (!q || Date.now() - asked < 1100) return;
  asked = Date.now(); if (picked) choose(picked);
  $('list').hidden = $('close').hidden = false; $('list').replaceChildren(note(t('searching')));
  try {
    const d = .35, u = new URLSearchParams({ q, format: 'jsonv2', limit: 8, countrycodes: 'kr', namedetails: 1, 'accept-language': 'ko', viewbox: [here.lng - d, here.lat + d, here.lng + d, here.lat - d].join() });
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${u}`, { signal: AbortSignal.timeout(9000) });
    if (!res.ok) throw new Error(`search ${res.status}`);
    const found = (await res.json()).filter(x => x.name || x.display_name).map(x => { const lat = +x.lat, lng = +x.lon, name = x.name || x.display_name.split(',')[0], n = x.namedetails ?? {}, label = lang() === 'ko' ? name : n[`name:${lang()}`] || n['name:en'] || name; return { name, label, sub: x.display_name.split(', ').slice(1, 4).reverse().join(' '), lat, lng, meters: distance(here, { lat, lng }) }; }).sort((a, b) => a.meters - b.meters);
    $('list').replaceChildren(...(found.length ? found.map(placeRow) : [note(t('noResult'))]));
  } catch { $('list').replaceChildren(note(t('searchFail'))); }
}

async function openPlan(p) {
  target = p; $('plan').hidden = false; $('planName').textContent = p.label;
  $('planCar').href = naverUrl(p, 'drive', navigator.userAgent); $('planTransit').href = naverUrl(p, 'transit', navigator.userAgent);
  drawTastes(); $('planWalk').disabled = true; p.route = null;
  if (p.meters > 15000) { $('planInfo').textContent = `${distanceText(p.meters)} · ${t('tooFar')}`; return; }
  $('planInfo').textContent = t('routing');
  p.route = await findRoute(here, p);
  if (target !== p) return;
  $('planInfo').textContent = p.route ? `${distanceText(p.route.total)} · ${walkText(p.route.total)}` : t('noRoute');
  $('planWalk').disabled = !p.route;
  if (p.route) { showRoute(p.route); following = false; const b = new maplibregl.LngLatBounds(); p.route.points.forEach(q => b.extend([q.lng, q.lat])); map.setPadding({ top: 0, left: 0, right: 0, bottom: 0 }); map.fitBounds(b, { padding: { top: 70, left: 50, right: 110, bottom: Math.min($('plan').offsetHeight + 40, innerHeight * .66) }, bearing: 0, pitch: 0, duration: calm ? 0 : 800, maxZoom: 17 }); }
}
function drawTastes() {
  $('tastes').replaceChildren(...TASTES.map(x => { const b = Object.assign(document.createElement('button'), { textContent: t(x.id), onclick: () => { likes = likes.includes(x.id) ? likes.filter(i => i !== x.id) : [...likes, x.id]; store.set('likes', likes); b.setAttribute('aria-pressed', likes.includes(x.id)); } }); b.setAttribute('aria-pressed', likes.includes(x.id)); return b; }));
}
const showRoute = r => map.getSource('route').setData(r ? { type: 'FeatureCollection', features: [line(r.points)] } : empty);
let routedAt = 0;
/** 무료 길 계산 서비스(FOSSGIS). 1초에 한 번 넘게 부르지 않는다 */
async function findRoute(a, b) {
  const wait = routedAt + 1500 - Date.now(); routedAt = Date.now() + Math.max(0, wait);
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  try {
    const res = await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${a.lng.toFixed(6)},${a.lat.toFixed(6)};${b.lng.toFixed(6)},${b.lat.toFixed(6)}?overview=full&geometries=geojson&steps=true`, { signal: AbortSignal.timeout(12000) });
    return parseRoute(await res.json());
  } catch { return null; }
}
function closePlan() { $('plan').hidden = true; target = null; if (!trip) { showRoute(null); if (picked) showPlaces(); else arrive(false); } }
$('planClose').onclick = closePlan;

$('planWalk').onclick = () => {
  const p = target; $('plan').hidden = true; if (picked) choose(picked); $('list').hidden = $('close').hidden = true;
  scout = createScout(likes, store.get('tasteWeights', {})); document.body.classList.add('guiding'); $('guide').hidden = false; $('heard').textContent = '';
  speak(t('start', { name: p.label })); stayAwake(); startTrip(p, p.route, null); quietAlerts();
};
/** 사고 자료가 있으면 길 안내와 함께 켠다 */
async function quietAlerts() { if (!watcher) try { const res = await fetch('data/accidents.json'); if (res.ok) { watcher = createWatcher(await res.json()); } } catch { /* 자료가 없으면 길만 안내한다 */ } }
function startTrip(p, route, then) { trip = { p, route, then, guide: createGuide(route), busy: false }; showRoute(route); following = true; map.setPadding({ top: innerHeight * .3, left: 0, right: 0, bottom: 0 }); hideOffer(); follow(); }
function hideOffer() { offered = null; $('offer').hidden = true; }
const ANGLE = { left: -90, slightLeft: -45, right: 90, slightRight: 45, uturn: 180 };

function cueText(c) {
  if (c.type === 'arrive') return t('arrived', { name: trip.p.label });
  if (c.type === 'now') return t('nowTurn', { turn: turnWords(c.turn) });
  return c.turn ? t('inThen', { far: farWords(c.meters), turn: turnWords(c.turn) }) : t('straight', { far: farWords(c.meters) });
}
async function follow() {
  if (!trip || trip.busy) return;
  const s = trip.guide.move(here), here2 = trip;
  if (s.off) {
    trip.busy = true; speak(t('offRoute')); $('turnText').textContent = t('offRoute');
    await new Promise(r => setTimeout(r, 4000)); if (trip !== here2) return;
    const r = await findRoute(here, trip.p); if (trip !== here2) return;
    return r ? startTrip(trip.p, r, trip.then) : void (trip.busy = false);
  }
  $('turnFar').textContent = s.arrived ? '' : distanceText(s.to); $('turnText').textContent = s.arrived ? t('arrived', { name: trip.p.label }) : s.next ? turnWords(s.next.turn) + (s.next.road ? ` · ${s.next.road}` : '') : trip.p.label;
  $('arrow').style.transform = `rotate(${s.next && s.to < 200 ? ANGLE[s.next.turn] : 0}deg)`;
  $('leftFar').textContent = distanceText(s.left); $('leftTime').textContent = walkText(s.left);
  for (const c of s.cues) { lastCue = cueText(c); speak(lastCue); navigator.vibrate?.(c.type === 'now' ? [200] : 80); }
  if (following) map.easeTo({ center: [here.lng, here.lat], zoom: 17.4, bearing: s.bearing ?? map.getBearing(), pitch: solid ? 60 : 0, duration: calm ? 0 : 900 });
  if (s.arrived && !trip.ended) { trip.ended = true; trip.then ? askResume() : setTimeout(() => { if (trip === here2) stopTrip(false); }, 9000); return; }
  if (!offered && !s.cues.length && !(s.next && s.to < 45)) suggest();
}
function suggest() {
  if (trip.then || trip.ended || map.getZoom() < 14) return;
  const f = scout.find(map.querySourceFeatures('openmaptiles', { sourceLayer: 'poi' }), trip.guide, Date.now());
  if (!f || f.name === trip.p.name) return;
  const l = lang(), label = l === 'ko' ? f.name : f.names[`name:${l}`] || f.names['name:en'] || f.names['name:latin'] || f.name;
  offered = { ...f, label }; const text = t('offer', { far: farWords(f.meters), name: label, kind: t(f.taste) });
  ask(text, t('visit'), t('skip'), visit, () => { scout.skip(f.taste); store.set('tasteWeights', scout.weights); hideOffer(); });
  const mine = offered; setTimeout(() => { if (offered === mine) hideOffer(); }, 25000);
}
let onYes = null, onNo = null;
function ask(text, yes, no, a, b) { $('offerText').textContent = text; $('offerYes').textContent = yes; $('offerNo').textContent = no; onYes = a; onNo = b; $('offer').hidden = false; speak(text, true); }
$('offerYes').onclick = () => onYes?.(); $('offerNo').onclick = () => onNo?.();
async function visit() {
  const f = offered, main = trip; scout.visit(f.taste); store.set('tasteWeights', scout.weights); hideOffer();
  speak(t('visiting', { name: f.label })); main.busy = true;
  const r = await findRoute(here, f); if (trip !== main) return;
  main.busy = false; if (r) startTrip(f, r, main.p);
}
function askResume() {
  const next = trip.then; offered = { resume: true };
  ask(t('resume', { name: next.label }), t('cont'), t('stop'), async () => { hideOffer(); const old = trip, r = await findRoute(here, next); if (trip !== old) return; r ? startTrip(next, r, null) : speak(t('noRoute')); }, () => stopTrip());
}
function stopTrip(now = true) { trip = null; hideOffer(); if (now) window.speechSynthesis?.cancel(); document.body.classList.remove('guiding'); $('guide').hidden = true; showRoute(null); if (!watcher) { awake?.release(); awake = null; } arrive(false); }
$('stopBtn').onclick = () => stopTrip();
$('talkBtn').onclick = () => { $('heard').textContent = t('hearing'); listen($('talkBtn'), text => {
  if (text === null) { $('heard').textContent = t('noMic'); return; }
  $('heard').textContent = text ? `“${text}”` : ''; const c = command(text);
  if (c === 'stop') return stopTrip();
  if (c === 'left' && trip) { const left = trip.route.total - trip.guide.progress; return speak(t('leftNow', { far: farWords(left), time: walkText(left) })); }
  if (c === 'repeat') return speak(lastCue);
  if (offered && c === 'visit') return onYes(); if (offered && c === 'skip') return onNo();
  speak(t('unheard')); $('heard').textContent = t('unheard');
}); };

// ---- 긴급 도움 ---- 전화는 사람이 직접 눌러야만 걸린다
const placeNow = (p = place) => p ? [p.area, p.near].filter(Boolean).join(', ') : '';
$('sos').onclick = () => {
  $('helpPlace').textContent = placeNow() ? t('nowAt', { place: placeNow() }) + (korean && lang() !== 'ko' ? `\n${placeNow(korean)}` : '') : '';
  $('sent').textContent = ''; $('help').showModal();
};
$('sos2').onclick = () => $('sos').onclick();
$('helpClose').onclick = () => $('help').close();
$('send').onclick = async () => {
  const text = helpText(here, placeNow(), placeNow(korean));
  try {
    if (navigator.share) { await navigator.share({ text }); $('sent').textContent = ''; return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); $('sent').textContent = t('copied'); }
  catch { $('sent').textContent = text; }
};
$('tilt').onclick = () => {
  if (picked) choose(picked);
  setSolid(!solid); following = true;
  map.easeTo({ ...camera(), bearing: solid && !headingUp ? -20 : camera().bearing, duration: calm ? 0 : 900 });
};
$('compass').onclick = () => { // 북쪽이 위 ⇄ 내가 보는 쪽이 위
  headingUp = heading !== null && !headingUp && Math.abs(map.getBearing()) < 1;
  map.easeTo({ bearing: headingUp ? heading : 0, duration: calm ? 0 : 500 });
};
$('go').onclick = async () => {
  startCompass(); // 아이폰은 버튼을 누른 순간에만 허락을 물을 수 있다
  if (!navigator.geolocation) return say(t('noGeo'));
  $('go').disabled = true; $('go').textContent = t('finding'); say('');
  try { await (ready ??= openMap()); } catch {
    ready = null; // 다음에 누르면 처음부터 다시 불러온다
    $('go').disabled = false; $('go').textContent = t('retry');
    say(t('noMap')); return;
  }
  watchId = navigator.geolocation.watchPosition(onPosition, onProblem, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
};
