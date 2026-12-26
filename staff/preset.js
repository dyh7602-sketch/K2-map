// 근무자 미리 배치 화면: 인원 정하기, 왼쪽 대기 줄에서 끌어다 놓기, 찍어서 유지·삭제·이름, 지정 삭제
import { called, dutyAt, label, placed, still, setCount, ring, running } from '../lib/preset.js';
export function presetter({ map, hold, h, WALKER, ll, site, posts, metres, floor, inPlan, onFloor, save, say, busy, quiet, glide, visible, key, simulate, people, small, shutPanel }) {
  const marks = new Map(); let open = false, way = null, pick = null, menu = null, naming = null, sure = false, drag = null, tapped = null;
  const crew = () => site().crew ?? { l: [] }, find = id => crew().l.find(p => p.id === id), put = c => { site().crew = c; save(); };
  const tray = h('div', { id: 'preTray', hidden: true }), bar = h('div', { id: 'preBar', hidden: true }), box = h('dialog', { id: 'preBox' }); hold.append(tray); document.body.append(bar, box);
  const btn = (text, onclick, className = '') => h('button', { type: 'button', textContent: text, className, onclick });
  // ---- 끌기: 대기 줄에서도, 지도에 선 사람도 같은 손놀림 ----
  function grab(el, id) {
    el.oncontextmenu = e => e.preventDefault(); for (const n of ['mousedown', 'touchstart', 'click', 'dblclick']) el.addEventListener(n, e => { if (!busy() && !way) e.stopPropagation(); }, { passive: true });
    el.addEventListener('pointerdown', e => {
      if (e.button > 0 || drag) return; /* 대기 줄의 사람을 잡으면 하다 만 다른 일(장소 고르기 등)은 그만둔다 */ if (busy()) { if (!el.closest('#preTray')) return; quiet(); } if (way) return; e.stopPropagation(); const x0 = e.clientX, y0 = e.clientY, touch = e.pointerType !== 'mouse', me = drag = { id, ghost: null, to: null }; try { el.setPointerCapture(e.pointerId); } catch { /* 없어도 된다 */ }
      const held = setTimeout(() => { if (!me.ghost && drag === me) { end(); navigator.vibrate?.(30); if (!pick) nameIt(id); } }, 600);
      const move = v => {
        if (v.pointerId !== e.pointerId) return; if (!me.ghost) { if (pick || Math.hypot(v.clientX - x0, v.clientY - y0) < 7) return; clearTimeout(held); closeMenu(); me.ghost = h('div', { className: `pre ghost ${find(id)?.k}` }, h('i', { innerHTML: WALKER }), h('span', {})); me.dot = h('div', { className: 'preDot' }); document.body.append(me.dot, me.ghost); el.classList.add('lifted'); }
        const x = v.clientX, y = v.clientY - (touch ? 34 : -10); me.ghost.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`; me.dot.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`; me.to = aim(x, y); me.dot.classList.toggle('on', !!me.to?.post); me.ghost.lastChild.textContent = me.to?.back ? '대기 줄로' : me.to?.post ? `→ ${me.to.post.name}` : me.to ? called(crew(), find(id)) : '여기는 안 돼요';
      };
      const end = () => { clearTimeout(held); for (const [n, f] of [['pointermove', move], ['pointerup', up], ['pointercancel', stop]]) el.removeEventListener(n, f); me.ghost?.remove(); me.dot?.remove(); el.classList.remove('lifted'); if (drag === me) drag = null; }, stop = () => { end(); draw(); };
      const up = v => { if (v.pointerId !== e.pointerId) return; const moved = !!me.ghost, to = me.to; end(); if (moved) return drop(id, to); tap(id); };
      el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', stop);
    });
  }
  /** 손을 놓을 자리: 가까운 포지션이 있으면 그 위로 붙는다 */
  function aim(x, y) {
    const t = tray.getBoundingClientRect(); if (!tray.hidden && x >= t.left && x <= t.right && y >= t.top && y <= t.bottom) return { back: true };
    const r = map.getContainer().getBoundingClientRect(); if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null; const px = [x - r.left, y - r.top], q = map.unproject(px), p = { lat: q.lat, lng: q.lng, ...(floor() != null && { f: floor() }) };
    const near = posts().filter(onFloor()).map(a => { const s = map.project(ll(a)); return { a, d: Math.hypot(s.x - px[0], s.y - px[1]) }; }).sort((a, b) => a.d - b.d)[0]; if (near?.d < 24) return { post: near.a }; return site().kind === 'indoor' && !inPlan(site(), p) ? null : { p };
  }
  function drop(id, to) {
    const p = find(id); if (!p || !to) return draw(); const { lat, lng, f, post, ...rest } = p; let q = rest;
    if (to.post) { const side = still(crew()).filter(o => o.id !== id && o.post === to.post.id && placed(o)), taken = new Set(side.map(o => o.r ?? 0)); let i = 0; while (taken.has(i)) i++; q = { ...rest, ...metres(to.post, ...ring(i)), post: to.post.id, r: i, ...(to.post.f != null && { f: to.post.f }) }; } else if (to.p) { delete q.r; q = { ...rest, lat: +to.p.lat.toFixed(7), lng: +to.p.lng.toFixed(7), ...(to.p.f != null && { f: to.p.f }) }; }
    const c = crew(); put({ ...c, l: c.l.map(o => o.id === id ? q : o) }); if (to.post) say(`${called(c, p)} → ${to.post.name}`, 2500);
  }
  // ---- 한 번 누르면 유지·삭제, 두 번 누르거나 길게 누르면 이름 ----
  function tap(id) {
    if (pick) { pick.has(id) ? pick.delete(id) : pick.add(id); return draw(); } if (tapped?.id === id) { clearTimeout(tapped.t); tapped = null; return nameIt(id); } clearTimeout(tapped?.t); tapped = { id, t: setTimeout(() => { tapped = null; naming = null; menu = id; draw(); }, 280) };
  }
  const nameIt = id => { menu = null; naming = id; drawn = ''; draw(); const i = bar.querySelector('input'); i?.focus(); }, closeMenu = () => { menu = naming = null; }, shut = () => { closeMenu(); draw(); };
  const edit = (id, more) => { const c = crew(); put({ ...c, l: c.l.map(q => q.id === id ? JSON.parse(JSON.stringify({ ...q, ...more })) : q) }); };
  const drop1 = ids => { const s = new Set(ids), c = crew(); put({ ...c, l: c.l.filter(p => !s.has(p.id)) }); };
  let drawn = ''; function drawBar() {
    const p = find(menu ?? naming), c = crew(); if (!p) closeMenu(); if (way && !find(way.id)) way = null; const sig = way ? `w${way.id}${way.l.length}` : pick ? `x${[...pick].join()}` : p ? `${menu ?? ''}/${naming ?? ''}/${JSON.stringify(p)}/${label(c, 'g')}${label(c, 's')}` : ''; bar.hidden = !sig; if (sig === drawn) return; drawn = sig; if (!sig) return;
    if (way) return bar.replaceChildren(h('b', { textContent: way.l.length ? `${way.l.length}곳을 찍었어요 · ${called(c, find(way.id) ?? {})}` : `${called(c, find(way.id) ?? {})}이(가) 순찰할 곳을 지도에서 차례로 누르세요` }), h('div', {}, btn('취소', () => { way = null; draw(); }), ...(way.l.length ? [btn('하나 지우기', () => { way.l.pop(); draw(); })] : []), Object.assign(btn('다 찍었어요', () => { const w = way; way = null; edit(w.id, { way: w.l }); if (!crew().duty) { put({ ...crew(), duty: true }); } say('찍은 곳을 차례로 순찰해요', 4000); draw(); }, 'main'), { disabled: way.l.length < 2 })));
    if (pick) return bar.replaceChildren(h('b', { textContent: pick.size ? `${pick.size}명을 골랐어요` : '지울 사람을 하나씩 누르세요' }), h('div', {}, btn('그만', () => { pick = null; draw(); }), Object.assign(btn(`고른 ${pick.size}명 삭제`, () => { const l = [...pick]; pick = null; drop1(l); say(`${l.length}명을 지웠어요`, 3000); }, 'red'), { disabled: !pick.size })));
    if (naming) { const i = h('input', { maxLength: 20, placeholder: '예: 김가온', value: p.n ?? '', ariaLabel: '근무자 이름', enterKeyHint: 'done', autocomplete: 'off' }), k = h('div', { className: 'preKind' }), dl = h('datalist', { id: 'preNames' }, ...people().map(n => h('option', { value: n }))); i.setAttribute('list', 'preNames'); let kind = p.k; const kinds = () => k.replaceChildren(...['g', 's'].map(v => { const b = btn(label(c, v), () => { kind = v; kinds(); }); b.setAttribute('aria-pressed', kind === v); return b; })); kinds();
      return bar.replaceChildren(h('form', { onsubmit: e => { e.preventDefault(); const n = i.value.replace(/\s+/g, ' ').trim(), c1 = crew(), { n: old, ...o } = find(p.id); document.activeElement?.blur(); closeMenu(); let no = o.no; if (kind !== o.k) { const used = new Set(still(c1).filter(q => q.k === kind).map(q => q.no)); no = 1; while (used.has(no)) no++; } put({ ...c1, l: c1.l.map(q => q.id === p.id ? { ...o, k: kind, no, ...(n && { n }) } : q) }); } }, h('b', { textContent: '근무자 이름 넣기' }), i, dl, k, h('div', {}, btn('취소', shut), h('button', { className: 'main', textContent: '확인' })))); }
    bar.replaceChildren(h('b', { textContent: `${called(c, p)} · 미리 배치${p.post ? ` · ${posts().find(q => q.id === p.post)?.name ?? ''}` : ''}` }), h('div', {}, btn('유지', shut, 'main'), btn('이름 넣기', () => nameIt(p.id)), btn('삭제', () => { closeMenu(); drop1([p.id]); }, 'red')), ...(placed(p) ? [h('div', { className: 'preWay' }, Object.assign(btn('자리 지키기 (10m 안)', () => { edit(p.id, { way: undefined }); say(`${called(c, p)}: 자리를 지켜요`, 3000); shut(); }), { ariaPressed: String(!p.way) }), Object.assign(btn(p.way ? '순찰 다시 찍기' : '순찰 시키기', () => { closeMenu(); way = { id: p.id, l: [] }; draw(); }), { ariaPressed: String(!!p.way) }))] : []));
  }
  // ---- 왼쪽 대기 줄 ----
  /** 누를 때마다 그만큼 더 나온다 */ const more = (k, v) => { const c = { ...crew() }, n = still(c).filter(p => p.k === k).length, d = setCount(c, k, n + v, key); delete d.left; put(d); say(n >= 300 ? '한 무리에 300명까지 넣을 수 있어요' : `${label(d, k)} ${Math.min(300, n + v) - n}명이 더 나왔어요`, 2000); };
  let trayed = ''; function drawTray() {
    const c = crew(), l = still(c).filter(p => !placed(p)), on = open && visible(); tray.hidden = !on; if (!on) { trayed = ''; return; } const sig = JSON.stringify([l.map(p => [p.id, p.k, p.n, pick?.has(p.id)]), c.names, !!c.duty, site().id]); if (sig === trayed || drag?.ghost) return; trayed = sig;
    tray.replaceChildren(h('div', { className: 'preTop' }, h('b', { textContent: '미리 배치' }), btn('끝', () => { open = false; pick = null; shut(); })), ...['g', 's'].flatMap(k => { const m = l.filter(p => p.k === k).sort((a, b) => !!b.n - !!a.n || a.no - b.no), show = m.slice(0, 10); return [h('small', { textContent: `${label(c, k)} ${m.length}명` }), h('div', { className: 'preRow' }, ...show.map(p => { const b = h('button', { type: 'button', className: `pre ${p.k}${pick?.has(p.id) ? ' chosen' : ''}`, ariaLabel: called(c, p) }, h('i', { innerHTML: WALKER }), ...(p.n ? [h('span', { textContent: p.n })] : [])); grab(b, p.id); return b; }), ...(m.length > 10 ? [h('em', { textContent: `+${m.length - 10}` })] : [])), h('div', { className: 'preMore' }, ...[1, 10, 50].map(v => Object.assign(btn(`+${v}`, () => more(k, v)), { ariaLabel: `${label(c, k)} ${v}명 더` })))]; }), h('div', { className: 'preDuty' }, Object.assign(btn(c.duty ? '근무 멈추기' : '근무 서기', () => { put({ ...crew(), duty: !crew().duty }); }), { ariaPressed: String(!!c.duty) })), btn('인원·삭제', show));
  }
  // ---- 지도에 선 사람들 ----
  function drawMarks() {
    const c = crew(), l = visible() ? still(c).filter(p => placed(p) && onFloor()(p)) : [], ids = new Set(l.map(p => p.id)); for (const [id, m] of marks) if (!ids.has(id)) { m.remove(); marks.delete(id); }
    for (const p of l) { let m = marks.get(p.id); if (!m) { const el = h('div', { className: 'pre onMap' }, h('span', {}), h('i', { innerHTML: WALKER })); grab(el, p.id); m = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, 4] }).setLngLat(ll(p)).addTo(map); marks.set(p.id, m); } const el = m.getElement(), n = called(c, p); if (el.firstChild.textContent !== n) el.firstChild.textContent = n; el.classList.toggle('g', p.k === 'g'); el.classList.toggle('s', p.k === 's'); el.classList.toggle('chosen', !!pick?.has(p.id) || menu === p.id || naming === p.id); if (c.duty) m._at = ''; else { el.classList.remove('go'); if (m._at !== `${p.lat},${p.lng}`) { m._at = `${p.lat},${p.lng}`; cancelAnimationFrame(m._raf); m._to = null; m.setLngLat(ll(p)); } } }
    walk(); paths();
  }
  /** 근무 중이면 1초마다 다음 자리로. 자리는 저장하지 않고 때로만 셈한다 */
  function walk() { const c = crew(); if (!c.duty || !visible()) return; const t = Date.now(); for (const p of still(c)) { const m = marks.get(p.id); if (!m || drag?.id === p.id && drag.ghost) continue; const q = dutyAt(p, t), el = m.getElement(); if (menu !== p.id && naming !== p.id) { m._at = t - 1050; /* 1초마다 한 걸음씩 같은 빠르기로 */ glide(m, q); } el.classList.toggle('go', q.go && menu !== p.id); if (q.left !== undefined) el.classList.toggle('left', q.left); } }
  setInterval(walk, 1000);
  /** 순찰 길을 옅은 점선으로 */ function paths() {
    try {
      const l = visible() ? [...(way?.l.length ? [way.l] : []), ...still(crew()).filter(p => p.way?.length > 1 && onFloor()(p) && way?.id !== p.id).map(p => p.way.length > 2 ? [...p.way, p.way[0]] : p.way)] : [], sig = JSON.stringify(l); if (paths.sig === sig && map.getSource('preWay')) return;
      const data = { type: 'FeatureCollection', features: l.flatMap(w => [...(w.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: w.map(ll) } }] : []), ...w.map(p => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: ll(p) } }))]) };
      if (!map.getSource('preWay')) { if (!l.length) return; map.addSource('preWay', { type: 'geojson', data }); map.addLayer({ id: 'preWay', type: 'line', source: 'preWay', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#0b7a4b', 'line-width': 2, 'line-dasharray': [1.5, 2] } }); map.addLayer({ id: 'preWayDot', type: 'circle', source: 'preWay', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 4, 'circle-color': '#0b7a4b', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } }); } else map.getSource('preWay').setData(data); paths.sig = sig;
    } catch { /* 지도가 아직 덜 떴다. 다음에 그린다 */ }
  }
  map.on('click', e => { if (!way) return; const p = { lat: +e.lngLat.lat.toFixed(7), lng: +e.lngLat.lng.toFixed(7) }; if (site().kind === 'indoor' && !inPlan(site(), p)) return say('도면 안쪽을 눌러 주세요', 3000); if (way.l.length < 20) way.l.push(p); draw(); });
  // ---- 인원과 삭제 칸 ----
  function show() {
    quiet(); sure = false; closeMenu(); pick = way = null; drawBox(); if (!box.open) box.showModal();
  }
  function drawBox() {
    const c = crew(), x = site(), all = still(c), at = all.filter(placed).length, came = c.l.length - all.length, on = running(c, x, Date.now()), nums = {}, names = {};
    const row = k => { const now = all.filter(p => p.k === k).length, i = nums[k] = h('input', { type: 'number', inputMode: 'numeric', min: 0, max: 300, value: now, ariaLabel: `${label(c, k)} 인원` }), n = names[k] = h('input', { value: label(c, k), maxLength: 8, ariaLabel: '무리 이름', className: 'preName' }), step = d => btn(d > 0 ? '＋' : '－', () => { i.value = Math.max(0, Math.min(300, (+i.value || 0) + d)); }); return h('div', { className: `preCount ${k}` }, h('i', { innerHTML: WALKER }), n, step(-1), i, step(1), h('span', {}, ...[1, 10, 50, 100].map(v => btn(`+${v}명`, () => { i.value = Math.min(300, (+i.value || 0) + v); })))); };
    const set = v => { put({ ...crew(), on: v }); drawBox(); }, two = (t, v) => { const b = btn(t, () => set(v)); b.setAttribute('aria-pressed', on === v); return b; };
    box.replaceChildren(h('div', { className: 'preHead' }, h('b', { textContent: '근무자 미리 배치' }), btn('✕', () => box.close())), h('small', { textContent: x.name }), row('g'), row('s'), h('small', { textContent: '[+10명]을 누를 때마다 10명씩 늘어요. “경호”, “스텝” 글자를 누르면 직접 고칠 수 있어요.' }), btn('지도에 세우기', () => {
      let d = { ...crew() }; const nm = {}; for (const k of ['g', 's']) { const t = names[k].value.trim(); if (t) nm[k] = t; } d.names = nm; let left = 0; for (const k of ['g', 's']) { d = setCount(d, k, nums[k].value, key); left += Math.max(0, d.left); delete d.left; } open = true; put(d); box.close(); if (small()) shutPanel(); draw(); say(left ? '이미 지도에 놓은 사람은 그대로 뒀어요. 지우려면 [지정 삭제]를 쓰세요.' : still(d).some(p => !placed(p)) ? '왼쪽에 모인 사람을 끌어다 장소 위에 놓으세요' : '모두 지도에 있어요', 7000);
    }, 'main wide'), ...(c.l.length ? [h('p', { textContent: `지도에 ${at}명 · 왼쪽에서 대기 ${all.length - at}명${came ? ` · 실제 근무자로 바뀜 ${came}명` : ''}` })] : []),
      h('b', { textContent: '이 지도 위에서 근무 서기 (가짜 근무자)' }), h('div', { className: 'preTwo' }, Object.assign(btn('서 있기만', () => { put({ ...crew(), duty: false }); drawBox(); }), { ariaPressed: String(!c.duty) }), Object.assign(btn('근무 서기 · 움직이기', () => { put({ ...crew(), duty: true }); drawBox(); say(at ? '가짜 근무자들이 근무를 서요. 순찰은 지도에서 그 사람을 누르고 [순찰 시키기]' : '먼저 사람을 지도에 놓아 주세요', 7000); }), { ariaPressed: String(!!c.duty) })), h('small', { textContent: '포지션 근무자는 놓은 자리에서 10m 안에서만 움직이고, 순찰은 찍어 준 곳을 차례로 돌아요. 총괄 화면에만 보이고 실제 근무자와 기록에는 섞이지 않아요.' }),
      h('b', { textContent: '실제 근무자가 자리에 오면' }), h('div', { className: 'preTwo' }, two('사전 준비 중 · 그대로 두기', false), two('행사 중 · 자동으로 사라지기', true)),
      h('b', { textContent: '미리 배치 인원 삭제' }), sure ? h('div', { className: 'preTwo' }, btn('아니요', () => { sure = false; drawBox(); }), btn(`네, ${all.length}명 모두 삭제`, () => { sure = false; put({ ...crew(), l: [] }); box.close(); say('미리 배치한 사람을 모두 지웠어요', 4000); }, 'red')) : h('div', { className: 'preTwo' }, Object.assign(btn('지정 삭제', () => { box.close(); open = true; pick = new Set(); if (small()) shutPanel(); draw(); }), { disabled: !all.length }), Object.assign(btn('전체 삭제', () => { sure = true; drawBox(); }, 'red'), { disabled: !all.length })),
      h('b', { textContent: '모의 운영' }), Object.assign(btn('배치한 사람들로 연습해 보기', () => simulate(at), 'wide'), { disabled: !at }), h('small', { textContent: '연습용 앱이 열려요. 말하기, 긴급, 자리 옮기기를 마음껏 해 보세요. 실제 근무자에게는 아무것도 가지 않아요.' }));
  }
  let was = ''; function draw() { if (was !== site().id) { was = site().id; pick = way = null; closeMenu(); open = false; } if (!visible() && (menu || naming || pick || way)) { closeMenu(); pick = way = null; } drawMarks(); drawTray(); drawBar(); document.body.classList.toggle('preOn', !bar.hidden); }
  return { draw, show, get wayOn() { return !!way; }, get busy() { return !bar.hidden || !!drag; }, back() { if (box.open) { box.close(); return true; } if (!bar.hidden) { pick = way = null; shut(); return true; } if (open && !tray.hidden) { open = false; draw(); return true; } return false; } };
}
