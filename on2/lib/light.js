// 지도를 가볍게: 휴대폰은 화면이 촘촘해서(3배) 지도 한 장 그리는 힘이 몇 배 든다. 그 힘이 모자라면 손 조작, 음파, PTT가 모두 밀린다 (사용자가 겪음, 2027-01-02)
const STEPS = [2, 1.5, 1.25];
/** 처음 선명도 */ export const sharpOf = (dpr = 1) => Math.min(dpr || 1, STEPS[0]);
/** 그리는 사이(밀리초)를 모아 본다. 움직이는 동안 자꾸 늦으면 한 단계 낮은 선명도를, 괜찮으면 null을 준다 */
export function easer(start, { slow = 36, need = 24 } = {}) {
  let now = start, gaps = [];
  return { get now() { return now; }, see(gap) { if (gap > 0 && gap < 400) gaps.push(gap); if (gaps.length < need) return null; const l = gaps.sort((a, b) => a - b), mid = l[l.length >> 1]; gaps = []; if (mid <= slow) return null; const next = STEPS.find(s => s < now - .01); if (!next) return null; return now = next; } };
}
/** 지도에 붙인다. 낮추는 일은 손을 떼고 지도가 멈췄을 때만 한다(움직이는 중에 번쩍이지 않게) */
export function lighten(map, busy = () => false) {
  const e = easer(map.getPixelRatio()); let last = 0, want = null, t = 0;
  const put = () => { clearTimeout(t); t = setTimeout(() => { if (!want) return; if (busy() || map.isMoving()) return put(); const w = want; want = null; map.setPixelRatio(w); }, 300); };
  map.on('render', () => { const n = performance.now(); if (!document.hidden && map.isMoving() && map.loaded()) { const w = last && e.see(n - last); if (w) { want = w; put(); } last = n; } else last = 0; });
}
