// 내비게이션처럼 지도가 움직이는 사람을 따라간다. 손으로 지도를 밀거나 다른 곳을 보면 쉬고, [내 위치]를 누르면 다시 따라간다
const metres = (a, b) => { const k = Math.PI / 180, x = (b.lng - a.lng) * k * Math.cos((a.lat + b.lat) / 2 * k), y = (b.lat - a.lat) * k; return Math.hypot(x, y) * 6371000; };
/** 두 위치 사이의 빠르기(m/s). GPS가 빠르기를 알려 주면 그것을 쓴다. 튀는 값은 믿지 않는다 */
export function pace(last, now) { if (now.speed != null && now.speed >= 0) return now.speed; if (!last || now.at - last.at < 500) return 0; const far = metres(last, now), v = far / ((now.at - last.at) / 1000); return far < Math.max(8, now.accuracy ?? 0) || v > 70 ? 0 : v; }
/** 옮길까? 빠르게 움직이면 늘 가운데로, 천천히면 가운데에서 많이 벗어났을 때만 (서 있을 때 지도가 떨리지 않게) */
export function shift({ v, off, room }) { return v > 2.2 ? off > 4 : off > room * .14; }
const AGAIN = 6000, LOW = .13; // 내비게이션처럼 나는 가운데보다 조금 아래(화면 높이의 63%)에 둔다. 앞길이 더 많이 보인다
const low = map => [0, Math.round(map.getContainer().clientHeight * LOW)];
export function follower(map, { onchange = () => {}, free = () => true } = {}) {
  let last = null, who = null, moving = false, slip = null; const offOf = p => { const c = map.getContainer(), q = map.project([p.lng, p.lat]); return { off: Math.hypot(q.x - c.clientWidth / 2, q.y - c.clientHeight / 2 - low(map)[1]), room: Math.min(c.clientWidth, c.clientHeight) }; };
  const f = { on: true, v: 0, set(on) { if (on) slip = null; if (f.on === on) return; f.on = on; onchange(on); },
    /** 새 위치. key가 바뀌면 다른 사람이다 */
    go(p, key = 'me') { if (who !== key) { who = key; last = null; } const now = { ...p, at: p.at ?? Date.now() }; f.v = pace(last, now); last = now; /* 달리는 중에는 손이 스쳐 지도가 밀려도 몇 초 뒤 다시 나를 가운데에 둔다 */ if (!f.on && slip !== null && f.v > 4 && now.at - slip > AGAIN && free()) { f.set(true); } if (!f.on || !free() || map.getContainer().clientWidth < 40) return false; const o = offOf(now); if (!shift({ v: f.v, ...o })) return false; const c = map.getContainer(); moving = true; /* 단추로 옮기던 지도를 이어받을 때 난 멈춤은 세지 않는다 */ map.easeTo({ center: [now.lng, now.lat], offset: low(map), duration: o.off > Math.hypot(c.clientWidth, c.clientHeight) * 3 ? 0 : 900, easing: t => t }, { mine: true }); moving = false; return true; } };
  map.on('dragstart', () => { slip = last?.at ?? Date.now(); f.set(false); });
  // 화면 칸이 열려 지도 크기가 바뀌면 가던 길이 멎는다. 다시 가운데로 옮긴다
  let sized = false; map.on('resize', () => { sized = true; setTimeout(() => { sized = false; if (!f.on || !last || !free()) return; const o = offOf(last); if (o.off > o.room * .14) map.easeTo({ center: [last.lng, last.lat], offset: low(map), duration: 400 }, { mine: true }); }, 60); });
  // 다른 단추로 먼 곳을 보러 갔으면 끌려오지 않는다
  map.on('moveend', e => { if (e.mine || moving || sized || !f.on || !last || !free()) return; const o = offOf(last); if (o.off > o.room * .5) { const c = map.getCenter?.(); slip = c && metres(c, last) < 2000 ? last.at : null; f.set(false); } });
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
