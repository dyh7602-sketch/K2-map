// 무전 목소리를 갤럭시와 아이폰 어디서나 열리는 소리 파일로. webm(갤럭시 녹음)은 아이폰과 카카오톡이 못 열 때가 있다. 모두 이 기기 안에서 바꾼다
import { aacBox, writeMp4 } from './mp4.js';
export const MAX_SECONDS = 600;
/** 소리 조각들을 하나로: 사이에 0.4초씩 쉰다 */
export function joinSound(list, rate, gap = .4, max = MAX_SECONDS) {
  const g = Math.round(gap * rate), n = Math.min(max * rate, list.reduce((a, x) => a + x.length, 0) + g * Math.max(0, list.length - 1)), out = new Float32Array(n); let at = 0;
  for (const x of list) { if (at >= n) break; out.set(x.length > n - at ? x.subarray(0, n - at) : x, at); at += x.length + g; } return out;
}
/** 가장 흔한 소리 파일(wav). 16000번, 한 줄 소리 */
export function wavBytes(pcm, rate) {
  const b = new Uint8Array(44 + pcm.length * 2), v = new DataView(b.buffer), t = (o, s) => { for (let i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i); };
  t(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 32767, true); return b;
}
/** 작고 어디서나 열리는 m4a. 이 기기가 못 만들면 null */
async function m4a(pcm) {
  const A = globalThis.AudioEncoder, c = { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 1, bitrate: 48000 }; if (!A || !globalThis.AudioData || !(await A.isConfigSupported(c).catch(() => null))?.supported) return null; let bad = null, desc = null; const list = [];
  const enc = new A({ output: (x, m) => { if (m?.decoderConfig?.description) { const q = m.decoderConfig.description; desc ??= (ArrayBuffer.isView(q) ? new Uint8Array(q.buffer, q.byteOffset, q.byteLength) : new Uint8Array(q)).slice(); } const data = new Uint8Array(x.byteLength); x.copyTo(data); list.push({ data, at: Math.round(x.timestamp * .048), dur: 1024, cts: 0, key: true }); }, error: e => { bad = e; } }); enc.configure(c);
  try { for (let i = 0; i < pcm.length && !bad; i += 4800) { const data = pcm.slice(i, i + 4800), x = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: data.length, numberOfChannels: 1, timestamp: Math.round(i / .048), data }); enc.encode(x); x.close(); while (!bad && enc.encodeQueueSize > 40) await new Promise(r => setTimeout(r)); } if (!bad) await enc.flush(); } catch (e) { bad = e; } finally { if (enc.state !== 'closed') enc.close(); }
  return bad || !desc || !list.length ? null : new Blob([writeMp4([{ kind: 'a', scale: 48000, stsd: aacBox(1, 48000, desc), list }])], { type: 'audio/mp4' });
}
/** urls: 목소리 주소들(차례대로). → 보낼 파일. 하나도 못 읽으면 처음 것을 그대로 */
export async function voiceFile(urls, name, wav = false) {
  const blobs = await Promise.all(urls.map(u => fetch(u).then(r => r.blob()))), O = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext, make = rate => new O(1, 1, rate);
  const read = async rate => { const got = []; for (const b of blobs) try { const a = await make(rate).decodeAudioData(await b.arrayBuffer()), one = new Float32Array(a.length); for (let c = 0; c < a.numberOfChannels; c++) { const d = a.getChannelData(c); for (let i = 0; i < d.length; i++) one[i] += d[i] / a.numberOfChannels; } got.push(one); } catch (e) { console.warn('목소리 읽기', e?.name); } return got; };
  const l = await read(48000); if (!l.length) { const b = blobs[0]; return new File([b], `${name}.${/mp4|m4a|aac/.test(b.type) ? 'm4a' : /ogg/.test(b.type) ? 'ogg' : /wav/.test(b.type) ? 'wav' : /mpeg/.test(b.type) ? 'mp3' : 'webm'}`, { type: b.type.split(';')[0] }); }
  const small = wav ? null : await m4a(joinSound(l, 48000)).catch(() => null); if (small) return Object.assign(new File([small], `${name}.m4a`, { type: 'audio/mp4' }), { /* 휴대폰이 m4a를 안 넘겨주면 흔한 wav로 */ plain: () => voiceFile(urls, name, true) });
  return new File([wavBytes(joinSound(await read(16000), 16000), 16000)], `${name}.wav`, { type: 'audio/wav' });
}
