// 진짜 목소리: 한마디를 짧게 담아 보낸다. 말이 끝나고 조용해지면 저절로 멈춘다
export const VOICE_MAX = 40000, VOICE_LIMIT = 44000; // 40초, 저장소 한 칸에 들어가는 크기
const type = () => globalThis.MediaRecorder && ['audio/webm;codecs=opus', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t));
export const canRecord = () => !!(globalThis.navigator?.mediaDevices?.getUserMedia && type());
const toUrl = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
export const isClip = u => typeof u === 'string' && u.length < 60000 && /^data:audio\/(webm|mp4)[;,]/.test(u);
/** 조용해졌는지: 말소리가 난 뒤 quiet 밀리초 동안 작으면 'done', 처음부터 wait 밀리초 동안 아무 말이 없으면 'none' */
/** 말소리인가: 둘레가 시끄러우면 그 소음보다 뚜렷이 커야 말로 친다(소음 때문에 안 꺼지면 안 된다) */
export function speech(loud = .018) {
  const l = []; let soft = 0, top = 0, was = null;
  return (level, t) => {
    l.push([t, level]); while (l.length && t - l[0][0] > 4000) l.shift(); const floor = t - l[0][0] > 2500 ? Math.min(...l.map(x => x[1])) : 0;
    /* 말을 멈추면 마이크가 둘레 소리를 저절로 몇 배 키운다(자동 크기 조절). 그래서 가장 컸던 내 목소리를 기억해 두고, 고르게 편 크기가 그 28%를 넘어야 내 말로 친다. 1분쯤 지나면 잊는다 */
    const gap = was === null ? 100 : Math.max(0, t - was); was = t; top *= Math.exp(-gap / 60000); soft += (level - soft) * (1 - Math.exp(-gap / 200)); /* 느린 휴대폰에서 드문드문 재도 같게 */ top = Math.max(top, soft);
    return level > Math.max(loud, floor * 2.2) && soft > top * .28;
  };
}
export function hush({ quiet = 5000, wait = 9000, loud = .018 } = {}) { let start = null, heard = null; const isTalk = speech(loud); return (level, t) => { start ??= t; if (isTalk(level, t)) { heard = t; return null; } if (heard === null) return t - start > wait ? 'none' : null; return t - heard > quiet ? 'done' : null; }; }
/** 담기 시작. { stop(), drop(), done: Promise<{ url } | null> } · 마이크를 못 쓰면 Error */
export const LOUD = .008; /** auto: 조용하면 저절로 멈출지. peak: 담는 동안 가장 컸던 소리 */
export async function recordVoice({ held = () => false, auto = true, quiet = 2500, wait = 2500, onLevel = null, from = null, ready = null } = {}) {
  /* from: 이미 켠 마이크(실시간 무전)를 같이 쓴다 */ const stream = from ? from.clone() : await ready?.catch(() => null) ?? await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }), rec = new MediaRecorder(stream, { mimeType: type(), audioBitsPerSecond: 8000 }), parts = []; let drop = false, peak = 0, finish, timer, ctx = null; const done = new Promise(f => { finish = f; });
  rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  rec.onstop = async () => { clearInterval(timer); ctx?.close().catch(() => {}); stream.getTracks().forEach(t => t.stop()); if (drop || !parts.length) return finish(null); const url = await toUrl(new Blob(parts, { type: type().split(';')[0] })).catch(() => ''); finish(isClip(url) && url.length <= VOICE_LIMIT ? { url, peak } : { url: '', big: true, peak }); };
  const stop = () => { if (rec.state !== 'inactive') rec.stop(); }; rec.start(); const t0 = Date.now(), check = hush({ quiet, wait }); let level = () => 1;
  try { ctx = new AudioContext(); const a = ctx.createAnalyser(), b = new Float32Array(4096); a.fftSize = 4096; /* 0.1초마다 재는 사이에 빠지는 소리가 없게 길게 본다 */ ctx.createMediaStreamSource(stream).connect(a); level = () => { a.getFloatTimeDomainData(b); let s = 0; for (const v of b) s += v * v; return Math.sqrt(s / b.length); }; } catch { /* 저절로 멈추지 못하면 다시 눌러 멈춘다 */ }
  timer = setInterval(() => { const t = Date.now(), n = level(), v = auto ? check(n, t) : null; if (n > peak) peak = n; onLevel?.(n); if (v === 'none' && !held()) drop = true; if (v && !held() || t - t0 > VOICE_MAX) stop(); }, 100); return { stop, drop: () => { drop = true; stop(); }, done };
}
/** 소리 크기만 본다(담지 않는다) → 끄는 함수. 다른 앱이 마이크를 쓰면 Error */
export async function meter(onLevel) { const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), ctx = new AudioContext(), a = ctx.createAnalyser(), b = new Float32Array(1024); a.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(a); const timer = setInterval(() => { a.getFloatTimeDomainData(b); let s = 0; for (const v of b) s += v * v; onLevel(Math.sqrt(s / b.length)); }, 60); return () => { clearInterval(timer); stream.getTracks().forEach(x => x.stop()); ctx.close().catch(() => {}); }; }
/** PTT에 손이 닿은 순간 마이크를 켜 둔다. 첫마디가 잘리지 않게. take()로 가져가지 않으면(말하기가 아니었으면) 1초 뒤 저절로 끈다 */
export function earlyMic({ open, late = 1000, wait = setTimeout, clear = clearTimeout }) {
  let now = null; const shut = s => s?.getTracks().forEach(t => t.stop()), drop = () => { const m = now; now = null; if (m) { clear(m.timer); m.p.then(shut, () => {}); } };
  return { drop, arm() { if (now) return; const p = open(); p.catch(() => {}); now = { p, timer: null }; now.timer = wait(drop, late); }, take() { const m = now; now = null; if (!m) return null; clear(m.timer); return m.p; } };
}
