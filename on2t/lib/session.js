// 아이폰: 무전이 무음 스위치와 상관없이 들리고, 음악 앱처럼 뒤에서도 이어지게 소리의 종류를 정한다
/** 듣는 동안은 'playback', 마이크를 쓰는 동안은 'play-and-record'. 다른 휴대폰에는 없는 기능이라 아무 일도 하지 않는다.
    want(): 지금 무전을 들어야 하는가. 돌려주는 look()을 몇 초마다, 화면이 바뀔 때마다 부른다 */
export function soundWay({ nav = navigator, Rec = null, want }) {
  const s = nav.audioSession, on = new Set(); let hold = 0;
  const put = v => { try { if (s.type !== v) s.type = v; } catch { /* 이 값을 모르는 휴대폰 */ } };
  if (!s) return { look() {}, get mic() { return false; } };
  const busy = () => { for (const t of on) if (t.readyState !== 'live') on.delete(t); return on.size > 0 || Date.now() < hold; };
  const look = () => put(busy() ? 'play-and-record' : want() ? 'playback' : 'auto');
  const m = nav.mediaDevices, open = m?.getUserMedia?.bind(m);
  /* 듣기 전용으로 둔 채 마이크를 열면 아이폰이 막는다. 열기 전에 먼저 바꾼다 */ if (open) m.getUserMedia = async c => { if (c?.audio) { hold = Date.now() + 15000; look(); } try { const r = await open(c); for (const t of r.getAudioTracks()) { on.add(t); const st = t.stop.bind(t); t.stop = () => { st(); on.delete(t); setTimeout(look, 400); }; } return r; } finally { if (c?.audio) hold = Date.now() + 600; setTimeout(look, 700); } };
  if (Rec?.prototype?.start) { const go = Rec.prototype.start; Rec.prototype.start = function (...a) { hold = Date.now() + 65000; look(); this.addEventListener?.('end', () => { hold = Date.now() + 600; setTimeout(look, 700); }, { once: true }); return go.apply(this, a); }; }
  return { look, get mic() { return busy(); } };
}
