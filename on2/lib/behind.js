// 다른 앱을 보는 동안에도 무전을 듣게: 거의 안 들리는 낮은 소리를 틀어, 휴대폰이 이 화면을 재우지 않게 한다(음악 앱과 같은 방법)
/** 10초짜리 아주 작은 40Hz 소리(휴대폰 스피커로는 들리지 않는다). 완전한 무음은 크롬이 ‘소리 없음’으로 보고 재운다 */
export function hum(rate = 8000, secs = 10, peak = 20) {
  const n = rate * secs, b = new Uint8Array(44 + n * 2), v = new DataView(b.buffer), t = (o, x) => [...x].forEach((c, i) => { b[o + i] = c.charCodeAt(0); });
  t(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(peak * Math.sin(2 * Math.PI * 40 * i / rate)), true); return b;
}
/** 음악 앱처럼: 들어야 하는 동안(근무 중)에는 앞에 있을 때부터 켜 둔다. 화면이 꺼지는 순간에 새로 켜려 하면 휴대폰이 막을 수 있어서다
    want(): 지금 들어야 하는가 · box: 소리 상자(play, pause, paused) · busy(): 마이크를 쓰는 중 · spare(켤지): 다른 앱(음악)이 소리를 가져갔을 때 뒤에서 대신 쓰는 소리 · show(글): 알림 · retry(): 다른 앱이 가져간 뒤에도 스스로 다시 켜 볼지(아이폰만) */
export function behind({ want, box, hidden = () => document.visibilityState === 'hidden', busy = () => false, retry = () => false, spare = () => {}, show }) {
  let trying = false, on = false, lost = false, back = false, last = '', lastAt = 0;
  const alt = v => { if (v !== back) { back = v; spare(v); } };
  return {
    /** 화면이 바뀔 때와 몇 초마다 부른다 */ look() {
      const v = want(); if (!v) { if (on) { on = false; box.pause(); } lost = false; alt(false); return on; }
      on = true; /* 음악 앱이 소리를 가져갔으면 빼앗지 않는다 */ if (box.paused && !busy() && !lost) Promise.resolve(box.play()).catch(() => {}); alt(lost && hidden());
      /* 아이폰: 유튜브가 나오는 동안에는 휴대폰이 거절하니 빼앗지 않고, 유튜브가 멈추면 받아 준다. 그래서 몇 초마다 다시 해 본다. 되면 위쪽의 ▶를 누르지 않아도 이어진다 */ if (lost && box.paused && !busy() && !trying && retry()) { trying = true; Promise.resolve(box.play()).then(() => { trying = false; if (on) { lost = false; alt(false); } }, () => { trying = false; }); } return on; },
    /** 소리 상자가 저절로 멈췄다: 내가 멈춘 것도, 말하는 중도 아니면 다른 앱이 가져간 것 */ cut() { if (on && !busy()) { lost = true; /* 유튜브를 보는 동안: 틈 없이 바로 대신 버틴다 */ alt(hidden()); } },
    /** 앱으로 돌아왔다: 유튜브 때문에 멈춘 것을 누르지 않아도 다시 켠다 */ seen() { lost = false; },
    /** 다시 소리가 난다(전화가 끝났다), 또는 앱을 눌러 말했다 */ free() { lost = false; },
    /** 뒤에 있을 때 온 말만 알림으로. 같은 말은 한 번만 */ tell(text, now = Date.now()) { if (!hidden() || !want() || !text || text === last && now - lastAt < 8000) return false; last = text; lastAt = now; show(text); return true; },
    get on() { return on; }, get lost() { return lost; },
  };
}
