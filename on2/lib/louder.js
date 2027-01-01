// 무전을 크고 또렷하게. 담긴 목소리는 마이크마다 크기가 달라서, 휴대폰 볼륨을 다 올려도 작게 들리는 말이 많다.
// 말소리 크기를 재서 모두 같은 크기로 끌어올리고, 넘치는 곳은 찢어지지 않게 부드럽게 누른다. 새 서버나 요금은 없다
import { clean } from './clear.js';
export const TARGET = .28, MOST = 14; /* 말소리의 고른 크기(1이 가장 큼), 가장 많이 키우는 배수 */
/** 넘치는 소리를 부드럽게 누른다(0.6까지는 그대로) */
export const soft = v => { const a = Math.abs(v); return a < .6 ? v : Math.sign(v) * (.6 + .38 * Math.tanh((a - .6) / .38)); };
const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };
/** 말하는 곳의 크기. 조용한 틈은 빼고 잰다 */
export function talkLevel(x, rate) { const n = Math.max(1, Math.round(rate * .03)), l = []; for (let i = 0; i + n <= x.length; i += n) l.push(rms(x, i, i + n)); if (!l.length) return rms(x); const top = [...l].sort((a, b) => b - a)[Math.floor(l.length * .03)], on = l.filter(v => v > top * .25); return Math.sqrt(on.reduce((s, v) => s + v * v, 0) / Math.max(1, on.length)); }
/** 통째로 담긴 목소리 키우기 */
/** 울림 줄이기: 말이 끊긴 뒤 방에서 울리는 꼬리 소리는 말소리보다 훨씬 작다. 말소리 크기의 1/5보다 작은 곳만 부드럽게 줄인다(말은 그대로) (ON-지기2, 2026-12-29) */
const TAIL = .3, FLOOR = .12, gate = (r, th) => r >= th ? 1 : Math.max(FLOOR, (r / th) ** 2), ease = (g, want) => g + (want - g) * (want > g ? .6 : .25);
function tame(y, rate, lv) { const n = Math.max(1, Math.round(rate * .01)), th = lv * TAIL; let g = 1; for (let i = 0; i < y.length; i += n) { const e = Math.min(y.length, i + n), from = g; g = ease(g, gate(rms(y, i, e), th)); for (let j = i; j < e; j++) y[j] *= from + (g - from) * (j - i) / n; } return y; }
export function louder(x, rate, target = TARGET) { const lv = talkLevel(x, rate); if (lv < .0015) return x; /* 소리가 없다 */ const g = Math.max(1, Math.min(MOST, target / lv)), y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) y[i] = soft(x[i] * g); return tame(y, rate, lv * g); }
/** 실시간 조각 키우기: 사람마다 하나. 조각 사이에서 크기가 툭 바뀌지 않게 천천히 옮긴다 */
export function riser(target = TARGET) { let top = 0, gain = 2, hush = 1; return x => { const lv = rms(x); top = Math.max(lv, top * .985); const to = top < .004 ? gain : Math.max(1, Math.min(MOST, target / top)), from = gain * hush; gain += (to - gain) * (to < gain ? .8 : .35); /* 울림 꼬리는 줄인다 */ hush = top < .004 ? hush : ease(hush, gate(lv, top * TAIL)); const end = gain * hush, y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) y[i] = soft(x[i] * (from + (end - from) * Math.min(1, i / (x.length * .5)))); return y; }; }
/** 소리 → WAV 파일(16비트) */
export function wav(x, rate) { const b = new DataView(new ArrayBuffer(44 + x.length * 2)), t = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); t(0, 'RIFF'); b.setUint32(4, 36 + x.length * 2, true); t(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); t(36, 'data'); b.setUint32(40, x.length * 2, true); for (let i = 0; i < x.length; i++) b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true); return b.buffer; }
let volume = 1; /** 앱 안의 볼륨: 담긴 목소리도 같은 만큼 */ export const clipVolume = k => { if (k !== volume) { volume = k; made.clear(); } };
const made = new Map(), HZ = 24000;
/** 담긴 목소리 주소 → 크게 만든 주소. 못 풀거나 늦으면 본디 주소 그대로 */
export function loudUrl(url, wait = 700) {
  if (!made.has(url)) { made.set(url, (async () => { const Off = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext, b = await new Off(1, 1, HZ).decodeAudioData(await (await fetch(url)).arrayBuffer()); return URL.createObjectURL(new Blob([wav(louder(clean(b.getChannelData(0), b.sampleRate), b.sampleRate, Math.min(.6, TARGET * volume)), b.sampleRate)], { type: 'audio/wav' })); })().catch(() => url)); if (made.size > 40) { const [k, old] = made.entries().next().value; made.delete(k); setTimeout(() => old.then(u => u !== k && URL.revokeObjectURL(u)), 120000); } }
  return Promise.race([made.get(url), new Promise(ok => setTimeout(ok, wait, url))]);
}
/** new Audio(주소) 대신: 크게 만든 다음 튼다. 쓰는 법은 같다 */
export function loudAudio(url) { const a = Object.assign(new Audio(), { from: url }), play = a.play.bind(a), pause = a.pause.bind(a); let off = false; a.play = async () => { off = false; if (!a.src) { const u = await loudUrl(url); if (off) return; a.src = u; } return play(); }; a.pause = () => { off = true; if (a.src) pause(); else a.onpause?.(); }; return a; }
