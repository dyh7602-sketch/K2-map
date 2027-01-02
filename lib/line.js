// 지정 무전: 둘(또는 한 방)만 이어진 동안 전체 무전은 들려주지 않고 담아 둔다. 서로 5초 동안 말이 없으면 저절로 끝난다 (사용자 말, 2027-01-01)
export const LINE_REST = 5000;
/** busy(줄): 지금 이 줄에서 누가 말하는 중인지 · onOpen(줄) · onEnd(줄) */
export function lineBook({ busy = () => false, onOpen = () => {}, onEnd = () => {}, rest = LINE_REST, clock = Date.now } = {}) {
  let on = null, last = 0;
  const end = () => { const was = on; on = null; if (was) onEnd(was); };
  const look = () => { if (!on) return null; if (busy(on) || on.stay /* 무전기 앱에서 고른 1대1: [나가기]를 누를 때까지 (사용자 말, 2027-01-02) */) last = clock(); else if (clock() - last >= rest) end(); return on; };
  return {
    /** 지금 이어진 줄. 없거나 5초가 지났으면 null */ get on() { return look(); },
    open(x) { look(); const same = on?.who === x.who; last = clock(); if (same) { Object.assign(on, x); return on; } const was = on; on = { ...x, at: clock() }; if (was) onEnd(was, on); onOpen(on); return on; },
    /** 말이 오갔다 */ touch(who) { if (on && on.who === who) last = clock(); },
    /** 이 사람이 나를 지정했을 때 이어도 되는가. 이미 다른 사람과 이어져 있으면 상황실만 끼어들 수 있다 */ takes(who) { const l = look(); return !l || l.who === who || who === 'tower'; },
    end, tick: look,
  };
}
