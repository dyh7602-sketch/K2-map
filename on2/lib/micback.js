// 말하거나 전화를 받거나 온이 AI와 말한 뒤에도 무전이 큰 스피커로 나게.
// 안드로이드 크롬은 마이크가 열린 동안 만든 소리 길을 ‘통화용’으로 두고, 마이크가 닫혀도 바꾸지 않는다. 그러면 귀에 대는 작은 스피커로 난다.
// 그래서 마이크가 모두 닫힌 때를 알아내, 그때 소리 길을 새로 만들게 한다
/** open: 마이크를 쓰는 중인가. onFree(): 마이크나 말 알아듣기가 끝나고 gap이 지났다. onTaken(): 전화가 마이크를 가져갔다 */
export function micBack({ nav = globalThis.navigator, Rec = null, onFree = () => {}, onTaken = () => {}, gap = 700, every = 250, clock = Date.now } = {}) {
  const on = new Set(), ears = new Map(), m = nav?.mediaDevices, get = m?.getUserMedia?.bind(m); 
  const busy = () => { for (const t of on) if (t.readyState !== 'live') on.delete(t); return on.size > 0; }, listening = () => { for (const [r, at] of ears) if (clock() - at > 65000) ears.delete(r); return ears.size > 0; };
  /* 나눠 쓰는 복제도 닫혀야 마이크가 닫힌다 */ const watch = s => { for (const t of s.getAudioTracks()) { if (on.has(t)) continue; on.add(t); t.addEventListener?.('mute', () => onTaken()); const c = t.clone?.bind(t); if (c) t.clone = () => { const n = c(); on.add(n); return n; }; } const c = s.clone?.bind(s); if (c) s.clone = () => watch(c()); e1.mark(); return s; };
  if (get) m.getUserMedia = async c => { const s = await get(c); return c?.audio ? watch(s) : s; };
  if (Rec?.prototype?.start) { const go = Rec.prototype.start; Rec.prototype.start = function (...a) { const r = go.apply(this, a); ears.set(this, clock()); e2.mark(); this.addEventListener?.('end', () => ears.delete(this), { once: true }); return r; }; }
  /* 마이크와 말 알아듣기를 따로 본다. 말 알아듣기가 ‘끝’을 안 알려 주는 휴대폰에서도 마이크가 닫히면 바로 알린다 */ const edge = f => { let was = false, end = 0; return { mark() { was = true; }, look() { if (f()) { was = true; end = 0; return false; } if (!was) return false; end ||= clock(); if (clock() - end < gap) return false; was = false; end = 0; return true; } }; }, e1 = edge(busy), e2 = edge(listening);
  const look = () => { const a = e1.look(), b = e2.look(); if (a || b && !busy()) onFree(); };
  const timer = setInterval(look, every); timer?.unref?.();
  return { look, get open() { return busy(); }, stop: () => clearInterval(timer) };
}
