// 단추가 손가락에 한 번에 먹히게(사용자 말, 2027-01-02).
// 휴대폰은 누르는 동안 손가락이 15px쯤만 미끄러져도 ‘밀기’로 보고 누른 것을 버린다. 그래서 서너 번 눌러야 한 번 먹혔다.
// 단추에서 시작해 단추 가까이에서 뗐고, 화면이 밀리지 않았으면 누른 것으로 친다. 닿는 순간 눌린 표시도 바로 한다.
/** 미끄러졌지만 누른 것으로 볼까. d: 미끄러진 거리, ms: 닿아 있던 시간 */
export const isTap = ({ d, ms, scrolled = false, many = false }) => !scrolled && !many && ms < 900 && d <= 40;
/** 따로 제 일을 하는 것(누르고 있는 무전, 끄는 것, 지도 위의 사람)은 건드리지 않는다 */
export const NOT = '.pttB, #pttMe, #pttAll, .volB, #volPop, .mic, #mic, .maplibregl-marker, .toolH, .wayDot, .dragPad, #roomGrip, #coach, .fvList, canvas, [draggable=true]';
export function sureTap({ doc = document, not = NOT, wait = 50, again = 450, toggles = '' } = {}) {
  let t = null; const off = () => { t?.b.classList.remove('pressed'); }, at = e => e.changedTouches[0];
  doc.addEventListener('touchstart', e => { if (t && e.touches.length > 1) { t.many = true; return off(); } const b = e.target.closest?.('button, [role=button], summary'); off(); t = null; if (!b || b.disabled || e.target.closest(not)) return; const p = at(e); t = { b, x: p.clientX, y: p.clientY, on: e.timeStamp, d: 0, clicked: false }; b.classList.add('pressed'); }, { capture: true, passive: true });
  doc.addEventListener('touchmove', e => { if (!t) return; const p = at(e); t.d = Math.max(t.d, Math.hypot(p.clientX - t.x, p.clientY - t.y)); if (t.d > 40) off(); }, { capture: true, passive: true });
  /* 칸이 정말 밀렸으면 누른 것이 아니다 */ doc.addEventListener('scroll', e => { if (t && e.target.contains?.(t.b)) { t.scrolled = true; off(); } }, { capture: true, passive: true });
  doc.addEventListener('touchcancel', () => { off(); t = null; }, { capture: true, passive: true });
  doc.addEventListener('touchend', e => { const c = t; if (!c) return; off(); t = null; if (c.d < 6 || !isTap({ ...c, ms: e.timeStamp - c.on })) return; last = c; setTimeout(() => { if (!c.clicked && c.b.isConnected && !c.b.disabled) c.b.click(); }, wait); }, { capture: true, passive: true });
  /* 켜고 끄는 단추를 급히 두 번 누르면 도로 닫혔다. 바로 이어진 두 번째는 세지 않는다 */ let last = null, was = null, wasAt = -Infinity;
  doc.addEventListener('click', e => { if (last && last.b.contains(e.target)) last.clicked = true; const g = toggles && e.target.closest?.(toggles); if (!g) return; if (g === was && e.timeStamp - wasAt < again) { e.stopPropagation(); e.preventDefault(); return; } was = g; wasAt = e.timeStamp; }, true);
}
