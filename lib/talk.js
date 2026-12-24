// on AI가 끝까지 말하게 한다. 긴 글은 문장으로 나누고, 소리가 안 나면 한 번 더 해 보고, 끝난 것을 스스로 확인한다
/** 긴 답을 문장 단위로 나눈다. 크롬은 한 번에 길게 말하면 도중에 멎는 일이 있다 */
export function pieces(text, max = 110) {
  const out = []; for (const s of String(text).split(/(?<=[.!?。])\s+|\n+/).map(x => x.trim()).filter(Boolean)) {
    const last = out.at(-1); if (last && last.length + s.length < max) { out[out.length - 1] = `${last} ${s}`; continue; }
    let r = s; while (r.length > max) { const cut = r.lastIndexOf(' ', max), n = cut > 30 ? cut : max; out.push(r.slice(0, n)); r = r.slice(n).trim(); } if (r) out.push(r);
  } return out;
}
let run = 0, keep = [], at = 0, now = null;
/** 지금 on AI가 말하는 중인가 */
export const talking = () => !!now;
/** 말을 그만둔다. 아직 못 한 문장을 돌려준다 */
export function quit() { run++; const left = now ? now.slice(at) : []; now = null; keep = []; return left; }
export function talk(parts, look, done) {
  quit(); const my = ++run, S = speechSynthesis; now = parts; at = 0; let began = false, tries = 0, idle = 0;
  const over = () => { if (my !== run) return; clearInterval(watch); now = null; keep = []; done?.(); };
  const go = () => { if (my !== run) return; const from = at; tries++; keep = parts.slice(from).map((t, i) => { const u = Object.assign(new SpeechSynthesisUtterance(t), look); u.onstart = () => { if (my === run) { began = true; at = from + i; } }; u.onend = () => { if (my !== run) return; at = from + i + 1; if (at >= parts.length) over(); }; return u; }); keep.forEach(u => S.speak(u)); };
  const watch = setInterval(() => { if (my !== run) return clearInterval(watch); if (S.speaking || S.pending) { idle = 0; return; } if (++idle < 4) return; idle = 0; if (tries < 2) { S.cancel(); setTimeout(go, 80); } else over(); }, 400);
  setTimeout(go, 70); // 앞말을 끊은 바로 뒤에는 새 말이 사라지는 일이 있다
}
