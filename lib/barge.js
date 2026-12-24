// on AI가 말하는 동안 사람 목소리가 나는지 듣는다. 소리는 담지 않고 크기만 잰다
/** 크기의 흐름으로 끼어든 말인지 본다. 처음 warm 밀리초 동안 스피커 소리의 크기를 익힌다 */
export function spike({ warm = 700, hold = 260, times = 2.4, least = .045 } = {}) { let t0 = null, base = 0, from = null; return (level, t) => { t0 ??= t; if (t - t0 < warm) { base = Math.max(base, level); return false; } const limit = Math.max(least, base * times); if (level > limit) { from ??= t; return t - from >= hold; } from = null; base = base * .98 + Math.min(level, limit) * .02; return false; }; }
export async function watchVoice(onVoice) {
  let stream, ctx, timer, off = false; const stop = () => { off = true; clearInterval(timer); stream?.getTracks().forEach(t => t.stop()); ctx?.close().catch(() => {}); };
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); if (off) { stop(); return { stop }; } ctx = new AudioContext(); const a = ctx.createAnalyser(), b = new Float32Array(1024); a.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(a); const hit = spike(); timer = setInterval(() => { a.getFloatTimeDomainData(b); let s = 0; for (const v of b) s += v * v; if (hit(Math.sqrt(s / b.length), performance.now())) { stop(); onVoice(); } }, 40); } catch { stop(); }
  return { stop };
}
