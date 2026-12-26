// 손으로 지도를 키우거나 돌릴 때: 내가 화면 가운데쯤에 있으면 나를 붙잡고 키운다. 내가 화면 밖으로 밀려나지 않는다
export function holdMe(map, pos, { near = .32 } = {}) {
  const box = map.getContainer?.(); if (!box || !map.scrollZoom || !map.touchZoomRotate) return; let mode = null, held = null, end = 0, fingers = 0;
  const seat = () => { const p = pos(); if (!p) return null; const q = map.project([p.lng, p.lat]), w = box.clientWidth, h = box.clientHeight; return Math.abs(q.x - w / 2) < w * near && Math.abs(q.y - h / 2) < h * near ? { x: q.x, y: q.y } : null; };
  const set = on => { if (mode === on) return; mode = on; const o = on ? { around: 'center' } : undefined; map.scrollZoom.disable(); map.scrollZoom.enable(o); map.touchZoomRotate.disable(); map.touchZoomRotate.enable(o); };
  /** 다 키우고 나면 처음 있던 화면 자리로 */ const back = () => { const s = held; held = null; const p = pos(); if (!s || !p) return; const q = map.project([p.lng, p.lat]); if (Math.hypot(q.x - s.x, q.y - s.y) < 2) return; map.panBy([q.x - s.x, q.y - s.y], { duration: 180 }, { mine: true }); };
  box.addEventListener('wheel', () => { if (!held) { held = seat(); set(!!held); } clearTimeout(end); end = setTimeout(back, 320); }, { capture: true, passive: true });
  box.addEventListener('touchstart', e => { fingers = e.touches.length; if (fingers === 1) set(!!seat()); if (fingers === 2 && !held) { clearTimeout(end); held = seat(); } }, { capture: true, passive: true });
  for (const n of ['touchend', 'touchcancel']) addEventListener(n, e => { if (!held || fingers < 2 || e.touches.length > 1) return; fingers = e.touches.length; clearTimeout(end); end = setTimeout(back, 60); }, { capture: true, passive: true });
}
