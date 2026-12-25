// 내비게이션처럼 지도가 움직이는 사람을 따라간다. 손으로 지도를 밀거나 다른 곳을 보면 쉬고, [내 위치]를 누르면 다시 따라간다
const metres = (a, b) => { const k = Math.PI / 180, x = (b.lng - a.lng) * k * Math.cos((a.lat + b.lat) / 2 * k), y = (b.lat - a.lat) * k; return Math.hypot(x, y) * 6371000; };
/** 두 위치 사이의 빠르기(m/s). GPS가 빠르기를 알려 주면 그것을 쓴다. 튀는 값은 믿지 않는다 */
export function pace(last, now) { if (now.speed != null && now.speed >= 0) return now.speed; if (!last || now.at - last.at < 500) return 0; const far = metres(last, now), v = far / ((now.at - last.at) / 1000); return far < Math.max(8, now.accuracy ?? 0) || v > 70 ? 0 : v; }
/** 옮길까? 빠르게 움직이면 늘 가운데로, 천천히면 가운데에서 많이 벗어났을 때만 (서 있을 때 지도가 떨리지 않게) */
export function shift({ v, off, room }) { return v > 2.2 ? off > 4 : off > room * .05; }
const AGAIN = 6000, LOW = .13; // 내비게이션처럼 나는 가운데보다 조금 아래(화면 높이의 63%)에 둔다. 앞길이 더 많이 보인다
const low = map => [0, Math.round(map.getContainer().clientHeight * LOW)];
/** 두 방향의 차이(-180~180) */ const bend = (from, to) => ((to - from + 540) % 360) - 180;
/** 띄엄띄엄 오는 위치를 이어서 물 흐르듯 움직이게 한다. fix: 새 위치, at(t): 그때 보여 줄 { lat, lng, deg } */
export function flow() {
  let a = null, prev = null, vx = 0, vy = 0, gap = 1000, cur = null, was = 0;
  return { fix(p, t) { if (a) { const dt = t - a.t; if (dt < 200) { a = { ...a, lat: p.lat, lng: p.lng, deg: p.deg }; return; } gap = Math.min(6000, dt); const go = dt < 8000 && metres(a, p) < 400 ? 1 : 0; vx = go * (p.lng - a.lng) / dt; vy = go * (p.lat - a.lat) / dt; if (!go) cur = null; prev = go ? a : null; } a = { lat: p.lat, lng: p.lng, deg: p.deg, t }; },
    at(t) { if (!a) return null; /* 다음 위치가 올 때까지 가던 빠르기로 조금 앞서 간다. 드물게 오는 위치는 앞의 자리에서 새 자리까지 같은 빠르기로 잇는다 */ const often = gap < 1900, k = often ? Math.min(t - a.t, gap * 1.1) : 0, h = often || !prev ? 1 : Math.min(1, (t - a.t) / gap), to = h < 1 ? { lat: prev.lat + (a.lat - prev.lat) * h, lng: prev.lng + (a.lng - prev.lng) * h } : { lat: a.lat + vy * k, lng: a.lng + vx * k }; if (!cur) { cur = { ...to, deg: Number.isFinite(a.deg) ? a.deg : NaN }; was = t; return { ...cur, left: 0 }; } const dt = Math.min(250, Math.max(0, t - was)), e = 1 - Math.exp(-dt / 380), r = 1 - Math.exp(-dt / 420); was = t; cur.lat += (to.lat - cur.lat) * e; cur.lng += (to.lng - cur.lng) * e; if (Number.isFinite(a.deg)) cur.deg = Number.isFinite(cur.deg) ? (cur.deg + bend(cur.deg, a.deg) * r + 360) % 360 : a.deg; return { ...cur, left: metres(cur, to), idle: t - a.t > gap * 1.5 + 800 }; }, clear() { a = cur = prev = null; vx = vy = 0; } };
}
export function follower(map, { onchange = () => {}, free = () => true, onflow = () => {} } = {}) {
  /* 흐르기: 한 화면씩 그릴 때마다 지도와 나를 조금씩 함께 옮긴다. 손을 대고 있거나 다른 단추로 옮기는 중에는 쉰다 */
  const run = flow(), raf = globalThis.requestAnimationFrame?.bind(globalThis); let on1 = 0, hand = 0, other = false, rest = 0, drawn = 0; const box = map.getContainer(); if (raf) { box.addEventListener('pointerdown', () => { hand++; }, true); for (const n of ['pointerup', 'pointercancel']) globalThis.addEventListener(n, () => { hand = 0; rest = performance.now() + 250; }, true); box.addEventListener('wheel', () => { rest = performance.now() + 500; }, { capture: true, passive: true }); map.on('movestart', e => { if (!e.mine) other = true; }); map.on('moveend', e => { if (!e.mine) other = false; }); }
  const tick = t => { on1 = 0; if (!f.on || !free() || map.getContainer().clientWidth < 40) { run.clear(); return onflow(null, who); } on1 = raf(tick); if (t - drawn < 24) return; drawn = t; const c = run.at(Date.now()); if (!c) return; onflow(c, who); if (!hand && !other && t > rest) { moving = true; map.easeTo({ center: [c.lng, c.lat], offset: low(map), ...(f.up && Number.isFinite(c.deg) && { bearing: c.deg }), duration: 0 }, { mine: true }); moving = false; } if (c.idle && c.left < .3) { cancelAnimationFrame(on1); on1 = 0; onflow(null, who); } };
  let last = null, who = null, moving = false, slip = null, walked = []; const offOf = p => { const c = map.getContainer(), q = map.project([p.lng, p.lat]); return { off: Math.hypot(q.x - c.clientWidth / 2, q.y - c.clientHeight / 2 - low(map)[1]), room: Math.min(c.clientWidth, c.clientHeight) }; };
  const f = { on: true, v: 0, up: true, set(on) { if (on) slip = null; if (f.on === on) return; f.on = on; onchange(on); },
    /** 새 위치. key가 바뀌면 다른 사람이다 */
    go(p, key = 'me') { if (who !== key) { onflow(null, who); run.clear(); who = key; last = null; } const now = { ...p, at: p.at ?? Date.now() }; f.v = pace(last, now); last = now; /* 걷는 것은 1초로는 모른다. 12초 동안 간 길로 본다 */ walked = [...walked.filter(q => q.key === key && now.at - q.at < 12000), { ...now, key }]; const far = metres(walked[0], now), walk = far > 8 ? far / Math.max(1, (now.at - walked[0].at) / 1000) : 0; /* 걷거나 달리는 중에는 손이 스쳐 지도가 밀려도 몇 초 뒤 다시 나를 가운데에 둔다 */ if (!f.on && slip !== null && (f.v > .7 || walk > .5) && now.at - slip > AGAIN && free()) { f.set(true); } if (!f.on || !free() || map.getContainer().clientWidth < 40) return false; const o = offOf(now), was = map.getBearing?.() ?? 0, turn = f.up && Number.isFinite(p.deg) && Math.abs(bend(was, p.deg)) > 7 ? bend(was, p.deg) : 0; /* 내비게이션처럼 가는 쪽이 늘 화면 위로 오게 지도를 돌린다 */ if (raf && o.off < o.room * 3) { if (!on1 && !turn && !shift({ v: f.v, ...o })) return false; if (!on1) run.clear(); run.fix({ ...now, deg: f.up ? p.deg : NaN }, now.at); on1 ||= raf(tick); return true; } run.clear(); if (!turn && !shift({ v: f.v, ...o })) return false; const c = map.getContainer(); moving = true; /* 단추로 옮기던 지도를 이어받을 때 난 멈춤은 세지 않는다 */ map.easeTo({ center: [now.lng, now.lat], offset: low(map), ...(turn && { bearing: was + turn }), duration: o.off > Math.hypot(c.clientWidth, c.clientHeight) * 3 ? 0 : 900, easing: t => t }, { mine: true }); moving = false; return true; } };
  map.on('dragstart', () => { slip = last?.at ?? Date.now(); f.set(false); });
  // 화면 칸이 열려 지도 크기가 바뀌면 가던 길이 멎는다. 다시 가운데로 옮긴다
  let sized = false; map.on('resize', () => { sized = true; setTimeout(() => { sized = false; if (!f.on || !last || !free()) return; const o = offOf(last); if (o.off > o.room * .14) map.easeTo({ center: [last.lng, last.lat], offset: low(map), duration: 400 }, { mine: true }); }, 60); });
  // 다른 단추로 먼 곳을 보러 갔으면 끌려오지 않는다
  map.on('moveend', e => { if (e.mine || moving || sized || !f.on || !last || !free()) return; const o = offOf(last); if (o.off > o.room * 1.2) { const c = map.getCenter?.(); slip = c && metres(c, last) < 2000 ? last.at : null; f.set(false); } });
  return f;
}
/** 여러 사람을 함께 볼 때: 보이던 사람이 화면 밖으로 걸어 나가면 모두 보이게 지도를 옮긴다. 손으로 다른 곳을 보고 있으면 그때 보이는 사람만 센다 */
export function gather(map, { far = 8000 } = {}) {
  const seen = new Set(); map.on('moveend', e => { if (!e.mine) seen.clear(); });
  /** people: [{ id, pos }], hub: 가운데로 삼을 곳(나 또는 행사장). 옮겼으면 true */
  return { clear() { seen.clear(); }, go(people, hub, must = false) {
    const c = map.getContainer(), w = c.clientWidth, h = c.clientHeight; if (w < 40 || h < 40 || map.isMoving?.()) return false; const near = people.filter(p => p.pos && (!hub || metres(p.pos, hub) < far)); let out = false;
    for (const p of near) { const q = map.project([p.pos.lng, p.pos.lat]); if (q.x > 12 && q.y > 12 && q.x < w - 12 && q.y < h - 12) seen.add(p.id); else if (must || seen.has(p.id)) { seen.add(p.id); out = true; } } if (!out) return false;
    const all = near.filter(p => seen.has(p.id)), lng = all.map(p => p.pos.lng), lat = all.map(p => p.pos.lat); map.fitBounds([[Math.min(...lng), Math.min(...lat)], [Math.max(...lng), Math.max(...lat)]], { padding: { top: Math.round(h * .22), bottom: Math.round(h * .3), left: Math.round(w * .2), right: Math.round(w * .2) }, maxZoom: map.getZoom(), duration: 900 }, { mine: true }); return true; } };
}
