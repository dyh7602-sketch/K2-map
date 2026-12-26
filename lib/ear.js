// PTT를 눌러야만 소리가 들어오는 블루투스: 버튼 신호가 웹까지 안 와도, 완전히 조용하던 마이크에 소리가 들어오면 누른 것으로 안다
const NONE = .0009, SOME = .004; // 막힌 마이크는 거의 0이다. 열린 마이크는 조용한 방에서도 이보다 크다
/** 소리 크기(0~1)를 차례로 넣는다. learn: 처음 2초 남짓 조용한지 본다 → 'open'(늘 소리가 들어와 못 쓴다) | 'ready' | 'press' | null */
export function gate({ calm = 2200, quiet = 600 } = {}) {
  let t0 = null, peak = 0, base = null, since = null, loud = 0; const all = [];
  return { feed(v, t) {
    t0 ??= t; if (base === null) { all.push(v); if (t - t0 < calm) return null; all.sort((a, b) => a - b); peak = all[Math.floor(all.length * .9)]; base = peak; if (peak > NONE) return 'open'; since = t; return 'ready'; }
    if (v < NONE * 1.6) { loud = 0; since ??= t; return null; } if (v < SOME) return null; loud++; if (loud < 2) return null; const was = since; since = null; return was !== null && t - was >= quiet ? 'press' : null;
  }, /** 이미 확인한 기기: 바로 기다린다 */ skip(t) { base = 0; since = t; t0 = t; } };
}
/** 마이크를 열어 크기를 잰다. 소리는 어디에도 보내거나 담지 않는다. → { stop } */
export async function ear(on, { id = null, known = false } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { ...(id && { deviceId: { ideal: id } }), echoCancellation: false, noiseSuppression: false, autoGainControl: false } }), ctx = new AudioContext(), a = ctx.createAnalyser(), b = new Float32Array(1024), g = gate(); a.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(a); ctx.resume?.().catch?.(() => {}); if (known) g.skip(performance.now());
  let over = false; const tick = setInterval(() => { if (over || ctx.state !== 'running') return; a.getFloatTimeDomainData(b); let n = 0; for (const x of b) n += x * x; const r = g.feed(Math.sqrt(n / b.length), performance.now()); if (r) on(r); }, 50);
  return { stop() { if (over) return; over = true; clearInterval(tick); stream.getTracks().forEach(t => t.stop()); ctx.close().catch(() => {}); } };
}
