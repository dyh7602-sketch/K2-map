// 다른 앱을 보는 동안에도 무전을 듣게: 화면이 뒤로 가면 거의 안 들리는 낮은 소리를 틀어, 휴대폰이 이 화면을 재우지 않게 한다. 돌아오면 바로 멈춘다
/** 10초짜리 아주 작은 40Hz 소리(휴대폰 스피커로는 들리지 않는다). 완전한 무음은 크롬이 ‘소리 없음’으로 보고 재운다 */
export function hum(rate = 8000, secs = 10, peak = 20) {
  const n = rate * secs, b = new Uint8Array(44 + n * 2), v = new DataView(b.buffer), t = (o, x) => [...x].forEach((c, i) => { b[o + i] = c.charCodeAt(0); });
  t(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(peak * Math.sin(2 * Math.PI * 40 * i / rate)), true); return b;
}
/** want(): 지금 뒤에서도 들어야 하는가 · box: 소리 상자 · show(글): 알림 */
export function behind({ want, box, hidden = () => document.visibilityState === 'hidden', show }) {
  let on = false, last = '', lastAt = 0;
  return {
    /** 화면이 바뀔 때마다 부른다 */ look() { const v = hidden() && want(); if (v === on) return on; on = v; if (v) box.play().catch(() => {}); else box.pause(); return on; },
    /** 뒤에 있을 때 온 말만 알림으로. 같은 말은 한 번만 */ tell(text, now = Date.now()) { if (!hidden() || !want() || !text || text === last && now - lastAt < 8000) return false; last = text; lastAt = now; show(text); return true; },
    get on() { return on; },
  };
}
