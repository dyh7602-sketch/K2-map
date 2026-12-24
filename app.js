import { distanceText, walkText } from './lib/geo.js';
import { CATEGORIES, nearby, routeUrl, venueNear } from './lib/places.js';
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
let map, me, here = null, lastName = null, following = true, flying = false, picked = null, spinning = true, watchId = null, heading = null, solid = false, headingUp = false, watcher = null, awake = null, place = null, korean = null;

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
  style.sources.picked = { type: 'geojson', data: empty };
  const at = style.layers.findIndex(l => l.type === 'fill-extrusion' || l.type === 'symbol');
  style.layers.splice(at, 0,
    { id: 'satellite', type: 'raster', source: 'satellite', maxzoom: 15.5, paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 13.2, 1, 15.2, 0], 'raster-fade-duration': 150 } },
    { id: 'accuracy', type: 'fill', source: 'accuracy', paint: { 'fill-color': '#1d6bff', 'fill-opacity': .14 } });
  style.layers.push(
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
  if (first) arrive();
  else if (following && !flying && !picked) map.easeTo({ center: [here.lng, here.lat], duration: calm ? 0 : 600 });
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
  $('list').replaceChildren(...places.map(p => {
    const li = document.createElement('li'), b = document.createElement('button'), a = document.createElement('a');
    b.className = 'place';
    b.append(Object.assign(document.createElement('b'), { textContent: p.label }), ...(p.sub ? [Object.assign(document.createElement('span'), { textContent: p.sub, className: 'en' })] : []), Object.assign(document.createElement('span'), { textContent: `${distanceText(p.meters)} · ${walkText(p.meters)}` }));
    b.onclick = () => { following = false; map.easeTo({ center: [p.lng, p.lat], zoom: 17, duration: calm ? 0 : 700 }); };
    Object.assign(a, { href: routeUrl(p), target: '_blank', rel: 'noopener', textContent: t('route') });
    a.setAttribute('aria-label', t('routeLabel', { name: p.label }));
    li.append(b, a); return li;
  }), note(t(places.length ? 'listNote' : 'nothing')));
}

{ const a = Object.assign(document.createElement('a'), { href: 'staff/' }); a.dataset.id = 'staff'; $('chips').append(a); }
for (const c of CATEGORIES) {
  const b = Object.assign(document.createElement('button'), { onclick: () => choose(c.id) });
  b.dataset.id = c.id; b.style.setProperty('--c', c.color); b.setAttribute('aria-pressed', false);
  $('chips').append(b);
}
$('close').onclick = () => choose(picked);
$('recenter').onclick = () => { if (picked) choose(picked); arrive(!calm && map.getZoom() < 10); if (!flying) map.easeTo({ ...camera(), duration: calm ? 0 : 700 }); };

// ---- 언어 ----
function applyLanguage() {
  document.documentElement.lang = lang(); document.title = t('title');
  for (const e of document.querySelectorAll('[data-t]')) if (!(e.id === 'area' && here)) e.textContent = t(e.dataset.t);
  for (const e of document.querySelectorAll('[data-a]')) e.setAttribute('aria-label', t(e.dataset.a));
  t('letters').split('|').forEach((c, i) => { $('dial').querySelector('i.' + 'nesw'[i]).firstChild.data = c; });
  for (const b of $('chips').children) { const small = lang() === 'ko' ? [Object.assign(document.createElement('small'), { textContent: t(b.dataset.id, {}, 'en') })] : []; b.replaceChildren(t(b.dataset.id), ...small); }
  if (map?.isStyleLoaded() || here) for (const [id, line] of Object.entries(named)) if (map.getLayer(id)) map.setLayoutProperty(id, 'text-field', bothNames(line));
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
function speak(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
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
document.addEventListener('visibilitychange', () => { if (watcher && document.visibilityState === 'visible') stayAwake(); });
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
// ---- 긴급 도움 ---- 전화는 사람이 직접 눌러야만 걸린다
const placeNow = (p = place) => p ? [p.area, p.near].filter(Boolean).join(', ') : '';
$('sos').onclick = () => {
  $('helpPlace').textContent = placeNow() ? t('nowAt', { place: placeNow() }) + (korean && lang() !== 'ko' ? `\n${placeNow(korean)}` : '') : '';
  $('sent').textContent = ''; $('help').showModal();
};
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
