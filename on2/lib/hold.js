// 손으로 지도를 키우고 돌리고 기울일 때: 내가 화면 가운데쯤에 있으면 나를 화면 그 자리에 못박아 둔다. 끝난 뒤에 지도가 스르르 밀리는 일도 없다
let fingers = 0, last = 0, wheelAt = 0;
const until = 350, most = 5000; let from = 0;
/** 지금 손으로 지도를 만지는 중인가. 5초 넘게 만지고 있으면 새 위치를 더 미루지 않는다 */
export const handling = (t = Date.now()) => (fingers > 0 || t - last < until) && t - from < most;
/** 손을 뗀 지 몇 밀리초 */ export const handsOff = (t = Date.now()) => fingers > 0 ? 0 : t - last;
/** 두 손가락으로 벌리거나 돌리는 중: 이때 흔들리는 것은 걸음이 아니다 */
export const pinching = (t = Date.now()) => fingers > 1 && t - last < 1500 || t - wheelAt < until;
const touch = (n, t = Date.now()) => { if (!fingers && t - last > until) from = t; fingers = n; last = t; };

export function holdMe(map, pos, { near = .32 } = {}) {
  const box = map.getContainer?.(); if (!box || !map.scrollZoom) return; let held = null, end = 0, down = false, shift = [0, 0], mid0 = null; const mid = e => [(e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2];
  const seat = () => { const p = pos(); if (!p) return null; const q = map.project([p.lng, p.lat]), w = box.clientWidth, h = box.clientHeight; return Math.abs(q.x - w / 2) < w * near && Math.abs(q.y - h / 2) < h * near ? { q, at: [p.lng, p.lat] } : null; };
  const free = () => { clearTimeout(end); held = null; map.transformCameraUpdate = null; };
  /** 지도가 그려질 때마다 내가 처음 있던 화면 자리에 오도록 가운데를 맞춘다 */
  const hold = () => { if (held) return; shift = [0, 0]; const s = seat(); if (!s) return; held = s; const at = map.getCenter().constructor.convert(s.at); map.transformCameraUpdate = tr => { const c = tr.clone(); const q = s.q.clone(); q.x += shift[0]; q.y += shift[1]; c.setLocationAtPoint(at, q); return { center: c.center }; }; };
  const soon = () => { clearTimeout(end); end = setTimeout(() => { if (fingers < 2 && !down && !map.isMoving()) free(); else if (held) soon(); }, 250); };
  map.on('moveend', () => { if (held && fingers < 2 && !down) soon(); });
  const on = (n, f, el = box) => el.addEventListener(n, f, { capture: true, passive: true });
  on('wheel', e => { if (!map.getCanvasContainer().contains(e.target)) return; touch(0); wheelAt = Date.now(); hold(); soon(); });
  on('touchstart', e => { touch(e.touches.length); if (fingers > 1) { clearTimeout(end); if (held) free(); hold(); mid0 = mid(e); } else free(); });
  /* 두 손가락을 함께 밀면 지도도 그만큼 간다. 조금 흔들린 것(22픽셀 안)은 밀지 않은 것으로 본다 */ on('touchmove', e => { touch(e.touches.length); if (!held || !mid0 || fingers < 2) return; const m = mid(e), x = m[0] - mid0[0], y = m[1] - mid0[1], d = Math.hypot(x, y), k = d > 22 ? (d - 22) / d : 0; shift = [x * k, y * k]; });
  for (const n of ['touchend', 'touchcancel']) on(n, e => { touch(e.touches.length); /* 한 손가락이 남았으면 바로 놓아준다. 그대로 밀 수 있게 */ if (fingers === 1) free(); else if (held && !fingers) soon(); }, window);
  /* 노트북: 오른쪽 단추(또는 Ctrl)로 끌면 돌아간다 */ on('mousedown', e => { touch(1); if (e.button === 2 || e.ctrlKey) { down = true; clearTimeout(end); hold(); } else free(); });
  on('mouseup', () => { if (fingers) touch(0); if (down) { down = false; soon(); } }, window); on('blur', () => { fingers = 0; down = false; if (held) soon(); }, window);
}
