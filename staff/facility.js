// [행사 관련] → [시설물 설치]: 지도에 점을 찍어 휀스·라바콘을 놓을 선을 긋고 필요한 수를 센다 (사용자 말, 2027-01-01)
import { midOf, pathLen, metersIn, conesFor, fencesFor, lenText } from '../lib/facility.js';
const KIND = { fence: { name: '휀스', color: '#1d4ed8', ask: '휀스 가로 크기', hint: '예: 1.8', need: fencesFor }, cone: { name: '라바콘', color: '#ea580c', ask: '라바콘 간격', hint: '예: 3', need: conesFor } };
/** d: 지도와 앱에서 빌려 쓰는 것들. begin(): 상황실 지도를 내 위치로 · hold(on): 지도 누르기를 이 일에 쓴다 */
export function facilityTool(d) {
  const { map, h } = d, bar = h('div', { id: 'facBar', role: 'dialog', ariaLabel: '시설물 설치', hidden: true }); d.home.append(bar);
  /** 선 위의 글씨. 길게 누르면 크기·복사·옮기기 (사용자 말, 2027-01-01) */ const BIG = 15, SMALLEST = 9, LARGEST = 60, tagBar = h('div', { id: 'facTag', role: 'dialog', ariaLabel: '글씨 고치기', hidden: true }); d.home.append(tagBar); let tags = [], picked = null;
  const tagsOf = x => x.tags ?? [{ ...midOf(x.pts, x.ring), s: BIG }], setTags = (id, go) => { write(read().map(x => x.id === id ? { ...x, tags: go(tagsOf(x).map(t => ({ ...t }))) } : x)); paint(); };
  let now = null, step = '', pins = [], shown = '', zoomOff = false; const kept = {};
  const read = () => { try { return JSON.parse(d.pref(`fac-${d.site().id}`) ?? '[]').filter(x => KIND[x.kind] && Array.isArray(x.pts)); } catch { return []; } }, write = l => d.pref(`fac-${d.site().id}`, JSON.stringify(l.slice(-40)));
  const ll = p => [p.lng, p.lat], btn = (textContent, go, className = '') => h('button', { type: 'button', textContent, className, onclick: e => { e.stopPropagation(); go(); } });
  const count = x => KIND[x.kind].need(pathLen(x.pts, x.ring), x.size, x.ring), sizeText = x => x.kind === 'cone' ? `간격 ${x.size}m` : `가로 ${x.size}m`;
  /** 지도의 선. 찍는 중인 것과 만들어 둔 것 */
  function paint() {
    const list = [...read(), ...(now ? [now] : [])], sig = JSON.stringify([d.site().id, list, !!now]); if (shown === sig || !map.getLayer?.('drawFill')) return;
    if (!map.getSource('fac')) { map.addSource('fac', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }); map.addLayer({ id: 'facLine', type: 'line', source: 'fac', filter: ['==', ['get', 'dot'], 0], layout: { 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 2, 'line-dasharray': [2.5, 2.5] } }); map.addLayer({ id: 'facDot', type: 'circle', source: 'fac', filter: ['==', ['get', 'dot'], 1], paint: { 'circle-radius': 5, 'circle-color': '#fff', 'circle-stroke-color': ['get', 'color'], 'circle-stroke-width': 3 } }); }
    shown = sig; words(); const out = []; for (const x of list) { const color = KIND[x.kind].color, l = x.pts.map(ll); if (l.length > 1) out.push({ type: 'Feature', properties: { dot: 0, color }, geometry: { type: 'LineString', coordinates: x.ring ? [...l, l[0]] : l } }); for (const c of l) out.push({ type: 'Feature', properties: { dot: 1, color }, geometry: { type: 'Point', coordinates: c } }); }
    map.getSource('fac').setData({ type: 'FeatureCollection', features: out });
  }
  function words() {
    for (const m of tags) m.remove(); tags = []; if (now) { picked = null; } const l = now ? [] : read();
    for (const x of l) tagsOf(x).forEach((t, i) => {
      const on = picked?.id === x.id && picked.i === i, el = h('div', { className: `facWord ${x.kind}${on ? ' on' : ''}`, textContent: `${KIND[x.kind].name} 설치 구간`, title: '길게 누르면 크기를 바꾸고 복사할 수 있어요' }); el.style.fontSize = `${t.s}px`; let wait = 0, from = null; const stop = () => { clearTimeout(wait); wait = 0; }, pick = () => { stop(); picked = { id: x.id, i }; navigator.vibrate?.(15); again(); };
      el.onpointerdown = e => { e.stopPropagation(); if (picked?.id === x.id && picked.i === i) return; from = [e.clientX, e.clientY]; stop(); wait = setTimeout(pick, 500); }; el.onpointermove = e => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 9) stop(); }; el.onpointerup = el.onpointercancel = el.onpointerleave = stop; el.onclick = e => e.stopPropagation(); el.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); if (!picked || picked.id !== x.id || picked.i !== i) pick(); };
      const m = d.marker(el, on, 'bottom').setLngLat(ll(t)).addTo(map); m.on('dragend', () => { const q = m.getLngLat(); setTags(x.id, a => { Object.assign(a[i], { lat: q.lat, lng: q.lng }); return a; }); }); tags.push(m);
    });
    const x = picked && l.find(y => y.id === picked.id), t = x && tagsOf(x)[picked.i]; if (!t) picked = null; tagBar.hidden = !picked; if (!picked) return tagBar.replaceChildren();
    const at = picked, size = k => setTags(at.id, a => { a[at.i].s = Math.max(SMALLEST, Math.min(LARGEST, Math.round(a[at.i].s * k))); return a; }), less = btn('가 작게', () => size(1 / 1.2)), more = btn('가 크게', () => size(1.2)); less.disabled = t.s <= SMALLEST; more.disabled = t.s >= LARGEST; more.className = 'big';
    tagBar.replaceChildren(h('b', { textContent: '글씨를 끌면 옮겨져요' }), h('div', {}, less, more, btn('복사해서 붙이기', () => { const p = map.project(ll(t)), q = map.unproject([p.x + 24, p.y + 44]); picked = { id: at.id, i: tagsOf(x).length }; setTags(at.id, a => a.length >= 20 ? a : [...a, { lat: q.lat, lng: q.lng, s: t.s }]); }, 'main')), h('div', {}, btn('글씨 지우기', () => { picked = null; setTags(at.id, a => a.filter((_, n) => n !== at.i)); }), btn('완료', () => { picked = null; again(); }, 'main')));
  }
  const again = () => { shown = ''; paint(); };
  /** 찍는 동안의 점: 끌어서 옮길 수 있고, 처음 점을 누르면 한 바퀴로 이어진다 */
  function dots() {
    for (const m of pins) m.remove(); pins = []; if (!now || step !== 'tap') return;
    pins = now.pts.map((p, i) => { const el = h('div', { className: `facPin ${now.kind}` }, h('i', { textContent: i + 1 })), m = d.marker(el, true).setLngLat(ll(p)).addTo(map); el.onclick = e => { e.stopPropagation(); if (Date.now() - (m._moved ?? 0) < 400) return; if (!i && now.pts.length > 2) { now.ring = !now.ring; look(); } }; m.on('drag', () => { const q = m.getLngLat(); now.pts[i] = { lat: q.lat, lng: q.lng }; told(); paint(); }); m.on('dragend', () => { m._moved = Date.now(); }); return m; });
  }
  const told = () => { const t = bar.querySelector('.facSum'); if (t && now) t.textContent = now.pts.length < 2 ? `점 ${now.pts.length}개` : `점 ${now.pts.length}개 · ${lenText(pathLen(now.pts, now.ring))}${now.ring ? ' · 한 바퀴' : ''}`; };
  function look() {
    const K = now && KIND[now.kind]; bar.hidden = !now; bar.classList.toggle('sum', step === 'sum'); document.body.classList.toggle('moveLow', !!now); dots(); paint(); if (!now) return bar.replaceChildren();
    if (step === 'tap') { const undo = btn('한 점 지우기', () => { if (now.ring) now.ring = false; else now.pts.pop(); look(); }), done = btn('완료', finish, 'main'); undo.disabled = !now.pts.length; done.disabled = now.pts.length < 2; bar.replaceChildren(h('b', { textContent: `${K.name} 놓을 곳을 지도에서 차례로 누르세요` }), h('p', { className: 'facSum' }), h('div', {}, undo, btn('취소', () => { delete kept[now.kind]; close(); }), done)); return told(); }
    const len = pathLen(now.pts, now.ring), need = h('p', { className: 'facNeed', role: 'status' }), size = h('input', { type: 'text', inputMode: 'decimal', maxLength: 6, placeholder: K.hint, value: now.size ?? '', enterKeyHint: 'done' }); size.setAttribute('aria-label', `${K.ask}(미터)`);
    const sum = () => { now.size = metersIn(size.value); const n = count(now); need.textContent = n ? `필요한 ${K.name} ${n.toLocaleString('ko-KR')}개` : size.value.trim() ? '미터를 숫자로 적어 주세요 (0.1부터)' : `${K.ask}를 적으면 필요한 수가 나와요`; need.classList.toggle('on', !!n); }; size.oninput = sum; size.onkeydown = e => { if (e.key === 'Enter') size.blur(); };
    bar.replaceChildren(h('b', { textContent: `${K.name} 전체 거리 ${lenText(len)}` }), h('label', { className: 'facSize' }, h('span', { textContent: K.ask }), size, h('span', { textContent: '미터' })), need, h('div', {}, btn('점 더 찍기', () => { step = 'tap'; look(); }), btn('확인', keep, 'main'))); sum();
  }
  function finish() { if (now.pts.length < 2) return; now.size ??= metersIn(d.pref(`fac-size-${now.kind}`)); step = 'sum'; look(); }
  function keep() { if (now.size) d.pref(`fac-size-${now.kind}`, String(now.size)); write([...read(), { ...now, id: Date.now().toString(36) }]); delete kept[now.kind]; close(); d.back(); }
  function close() { now = null; step = ''; if (zoomOff) { map.doubleClickZoom?.enable(); zoomOff = false; } d.hold(false); look(); }
  const api = {
    get on() { return !!now; },
    start(kind) { if (now) close(); d.begin(); /* 다른 일을 하느라 멈췄던 점이 있으면 이어서 찍는다 */ now = kept[kind] ?? { kind, pts: [], ring: false }; kept[kind] = now; step = 'tap'; if (map.doubleClickZoom?.isEnabled()) { map.doubleClickZoom.disable(); zoomOff = true; } d.hold(true); look(); },
    tap(p) { if (!now || step !== 'tap') return; if (now.pts.length >= 300) return; now.ring = false; now.pts.push({ lat: p.lat, lng: p.lng }); look(); },
    /** 화면을 다시 그릴 때마다: 다른 일이 시작됐으면 비켜 준다 */
    tick(mine) { if (now && !mine) close(); paint(); },
    rows(box) { const l = read(), k = (kind, small) => h('button', { type: 'button', className: kind, onclick: () => api.start(kind) }, h('b', { textContent: KIND[kind].name }), h('small', { textContent: small }));
      d.kids(box, [h('h3', { textContent: '시설물 설치' }), h('p', { className: 'hint', textContent: '누르면 내가 있는 곳의 지도가 나와요. 놓을 곳을 점으로 찍으면 선으로 이어져요.' }), h('div', { className: 'facPick' }, k('fence', '가로 크기로 개수 계산'), k('cone', '간격으로 개수 계산')), ...l.map(x => h('div', { className: 'facRow' }, h('span', {}, h('b', { textContent: `${KIND[x.kind].name}${x.size ? ` ${count(x).toLocaleString('ko-KR')}개` : ''}` }), h('small', { textContent: `${lenText(pathLen(x.pts, x.ring))}${x.size ? ` · ${sizeText(x)}` : ''}` })), ...(tagsOf(x).length ? [] : [btn('글씨 넣기', () => { write(read().map(y => y.id === x.id ? { ...y, tags: undefined } : y)); d.redraw(); })]), btn('지도로 보기', () => d.show(x.pts)), btn('지우기', () => { write(read().filter(y => y.id !== x.id)); d.redraw(); })))]); },
  };
  return api;
}
