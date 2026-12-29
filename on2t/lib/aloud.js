// 받은 말을 빠뜨리지 않고 차례대로 들려준다. 새 말이 와도 앞말을 끊지 않고, 소리가 안 나면 한 번 더 해 본다
import { pieces } from './talk.js';
/** synth: speechSynthesis · make(text): 읽을 말 · play(url): Promise(끝나면 풀림) · busy(): 다른 소리나 마이크를 쓰는 중 */
export function aloud({ synth, make, play, busy = () => false, /** 화면이 꺼져 있거나 다른 앱을 보는 중. 이때는 읽어 주기(synth)가 막힌다 */ away = () => false, wait = setTimeout, clear = clearTimeout, clock = Date.now, LATE = 25000 }) {
  const list = []; let now = null, held = false, timer = null, run = 0, since = 0; const at = (f, ms) => { const k = run; return wait(() => { if (k === run) f(); }, ms); };
  const pump = () => { clear(timer); if (now || held || !list.length) return; /* 다른 소리가 끝나기를 기다린다. 12초가 넘으면 그냥 들려준다 */ if (busy() && clock() - (since ||= clock()) < 12000) return void (timer = wait(pump, 300)); since = 0; now = list.shift(); run++; if (clock() - now.at > 12e4 && !now.hot) return done(); now.get ? clip(now) : say(now.text, done); };
  const done = () => { run++; now = null; timer = wait(pump, 250); }, hold = () => { if (now) list.unshift(now); now = null; run++; held = true; };
  function say(text, then) {
    const who = now?.who; if (!synth) return then(); const parts = pieces(text); let i = 0; const next = () => { if (i >= parts.length) return then(); one(parts[i++], 0); };
    const one = (t, turn) => { const u = make(t, who); let on = false, over = false; const end = () => { if (over) return; over = true; clear(w1); clear(w2); next(); }; u.onstart = () => { on = true; }; u.onend = () => at(end, 0); u.onerror = e => { if (over) return; if (e?.error === 'not-allowed' && away()) { /* 뒤에서 막힌 글 때문에 다음 목소리까지 멈추지 않게 */ over = true; clear(w1); clear(w2); return void at(then, 0); } if (e?.error === 'not-allowed') { over = true; clear(w1); clear(w2); return void at(hold, 0); } at(again, 0); };
      const again = () => { if (over) return; over = true; clear(w1); clear(w2); if (turn) return next(); synth.cancel(); synth.resume?.(); at(() => one(t, 1), 200); }, w1 = at(() => { if (!on && !synth.speaking) again(); }, 1800), w2 = at(end, 6000 + t.length * 400); synth.resume?.(); synth.speak(u); };
    next();
  }
  /** 진짜 목소리: 늦게 오면 25초까지 기다리고, 끝내 안 오면 글을 읽는다 */
  function clip(job) { const t0 = clock(), go = () => { const url = job.get(); if (!url) return clock() - t0 < LATE ? void at(go, 300) : say(job.text, done); const k = run; play(url).then(() => { if (k === run) done(); }, e => { if (k !== run) return; if (e?.name === 'NotAllowedError') hold(); else say(job.text, done); }); }; /* 뒤에서는 머리말이 막혀 목소리까지 못 나갔다. 바로 목소리부터 */ job.head && !away() ? say(job.head, go) : go(); }
  return {
    /** hot: 긴급. 앞의 것을 끊고 먼저 */ add(job) { if (list.some(j => j.text === job.text && !j.get && !job.get)) return; const j = { ...job, at: clock() }; if (job.hot) { if ([now, ...list].some(x => x?.hot && x.text === j.text)) return; /* 끊긴 말은 버리지 않고 긴급 다음에 처음부터 다시 */ const back = now; if (now) { run++; now = null; synth?.cancel(); } list.unshift(...(back ? [j, back] : [j])); } else list.push(j); while (list.length > 8) list.splice(list.findIndex(x => !x.hot), 1); if (synth && job.hot) timer = wait(pump, 120); else pump(); },
    /** 지금 읽는 것만 그만둔다. 기다리는 말은 이어서 들려준다 */ cut() { if (!now) return; run++; now = null; timer = wait(pump, 600); },
    /** 화면을 누르면 막혔던 소리가 풀린다 */ free() { if (!held) return; held = false; pump(); }, get on() { return !!now; }, get left() { return list.length; },
  };
}
