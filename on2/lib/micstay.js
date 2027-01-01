// 잠근 화면에서도 이어폰 단추로 바로 말하게(사용자 말, 2027-01-02).
// 안드로이드는 화면이 꺼진 뒤에 마이크를 ‘새로’ 여는 것을 막는다. 켜져 있을 때 열어 둔 것은 이어 쓸 수 있다.
// 그래서 이어폰이 꽂혀 있는 동안 마이크 하나를 열어 두고, 단추를 누르면 그것을 나눠 쓴다. 누르기 전의 소리는 어디에도 담거나 보내지 않는다.
/** want(): 지금 열어 둘까 · open(): 마이크 열기 · hidden(): 화면이 꺼졌나 */
export function micStay({ want, open, hidden = () => document.visibilityState === 'hidden', clock = Date.now, grace = 8000 }) {
  let s = null, busy = false, next = 0, off = 0;
  const live = () => !!s && s.getAudioTracks().some(t => t.readyState === 'live'), drop = () => { s?.getTracks().forEach(t => t.stop()); s = null; };
  async function look() {
    if (!want()) { off ||= clock(); /* 잠긴 동안에는 이어폰 목록이 잠깐 비어 보이기도 한다 */ if (s && (!hidden() || clock() - off > grace)) drop(); return; }
    off = 0; if (live() || busy || clock() < next) return; busy = true;
    try { const n = await open(); drop(); s = n; /* 여는 사이에 이어폰을 뺐다 */ if (!want()) drop(); } catch { next = clock() + (hidden() ? 15000 : 5000); } finally { busy = false; }
  }
  return { look, /** 말할 때 나눠 준다. 나눠 준 것을 닫아도 여기는 그대로다 */ share: () => live() ? s.clone() : null, /** 바로 닫기 */ close: drop, get on() { return live(); } };
}
