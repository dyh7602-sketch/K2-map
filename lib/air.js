// 실시간 무전: 말하는 동안 목소리를 0.12초씩 잘라 바로 흘려보내고, 받는 쪽은 이어 붙여 곧바로 들려준다(진짜 무전기처럼).
// 새 서버나 요금 없이 이미 쓰는 저장소의 한 칸을 덮어쓴다. 지난 조각은 남지 않는다. 소리는 작게(1초에 6KB) 줄인다(IMA ADPCM)
import { riser } from './louder.js'; import { MIC } from './clear.js'; import { nearVoice } from './echo.js';
export const RATE = 12000, BIT = 120, SIGN = '{"air":1';
const STEP = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767], MOVE = [-1, -1, -1, -1, 2, 4, 6, 8];
const next = (s, c) => { const st = STEP[s.i]; let d = st >> 3; if (c & 4) d += st; if (c & 2) d += st >> 1; if (c & 1) d += st >> 2; s.p = Math.max(-32768, Math.min(32767, s.p + (c & 8 ? -d : d))); s.i = Math.max(0, Math.min(88, s.i + MOVE[c & 7])); return s.p; };
/** 소리(-1~1) → 글자. s: 앞 조각에서 이어지는 상태 { p, i }. 조각마다 시작 상태를 담아, 하나를 놓쳐도 다음 것을 풀 수 있다 */
export function pack(pcm, s = { p: 0, i: 0 }) {
  const n = pcm.length & ~1, out = new Uint8Array(3 + n / 2); out[0] = s.p & 255; out[1] = s.p >> 8 & 255; out[2] = s.i;
  for (let k = 0; k < n; k++) { let d = Math.max(-1, Math.min(1, pcm[k])) * 32767 - s.p, c = 0, st = STEP[s.i]; if (d < 0) { c = 8; d = -d; } if (d >= st) { c |= 4; d -= st; } st >>= 1; if (d >= st) { c |= 2; d -= st; } st >>= 1; if (d >= st) c |= 1; next(s, c); out[3 + (k >> 1)] |= k & 1 ? c << 4 : c; }
  let t = ''; for (const b of out) t += String.fromCharCode(b); return btoa(t);
}
/** 글자 → 소리 */
export function unpack(text) { const u = Uint8Array.from(atob(text), c => c.charCodeAt(0)), v = u[0] | u[1] << 8, s = { p: v > 32767 ? v - 65536 : v, i: Math.min(88, u[2]) }, o = new Float32Array((u.length - 3) * 2); for (let k = 0; k < o.length; k++) o[k] = next(s, u[3 + (k >> 1)] >> (k & 1 ? 4 : 0) & 15) / 32768; return o; }
/** 마이크 속도(보통 48000)를 RATE로 줄인다. 조각 사이가 끊기지 않게 나머지를 들고 있다 */
export function thin(from, to = RATE) { let left = [], at = 0; const k = from / to; return x => { const a = left.length ? Float32Array.from([...left, ...x]) : x, out = []; while (at + k <= a.length) { let s = 0, n = 0; for (let j = Math.floor(at); j < Math.floor(at + k); j++) { s += a[j]; n++; } out.push(n ? s / n : a[Math.floor(at)]); at += k; } const cut = Math.floor(at); left = Array.from(a.subarray(cut)); at -= cut; return out; }; }
/** 받은 조각이 맞는 모양인지 */
export function readAir(v) { try { const p = typeof v === 'string' ? JSON.parse(v) : null; return p?.air === 1 && typeof p.k === 'string' && p.k.length < 40 && Number.isInteger(p.n) && (p.d === undefined || typeof p.d === 'string' && p.d.length < 20000) ? p : null; } catch { return null; } }
const TAP = `registerProcessor('air', class extends AudioWorkletProcessor { process(i) { const c = i[0][0]; if (c) this.port.postMessage(c.slice()); return true; } })`;
/** 말하기 시작. put(조각): 조각마다 부른다 → { stop(): Promise<{ peak, secs }> } · 마이크를 못 쓰면 Error */
export async function airMic(put, { id, bitMs = BIT, device = null, ready = null, onLevel = null, tap = null } = {}) {
  /* tap: 손이 닿은 순간 이미 열어 둔 마이크와 소리 처리 상자(lib/micwarm.js). 모아 둔 앞소리부터 보낸다 */ if (tap) return airTap(put, { id, bitMs, onLevel, tap });
  /* 마이크가 켜지기를 기다리는 동안 나머지를 미리 준비해, 첫마디가 늦거나 잘리지 않게 한다(아이폰은 마이크가 열린 뒤에 만들어야 소리가 맞다) */
  const early = !/iPhone|iPad|Macintosh/.test(navigator.userAgent), make = () => { const c = new AudioContext(), u = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' })); return { c, tap: Promise.resolve(c.audioWorklet?.addModule(u)).then(() => !!c.audioWorklet, () => false).finally(() => URL.revokeObjectURL(u)) }; }; let kit = early ? make() : null, stream;
  try { /* ready: 단추에 손이 닿은 순간 미리 켠 마이크 */ stream = await ready?.catch(() => null) ?? await navigator.mediaDevices.getUserMedia({ audio: { ...(device && { deviceId: { ideal: device } }), ...MIC } }); } catch (e) { kit?.c.close().catch(() => {}); throw e; }
  kit ??= make(); const ctx = kit.c; let node; const off = () => { stream.getTracks().forEach(t => t.stop()); ctx.close().catch(() => {}); };
  try {
    ctx.resume?.(); const src = ctx.createMediaStreamSource(stream), small = thin(ctx.sampleRate), wash = nearVoice(RATE), st = { p: 0, i: 0 }, want = Math.round(RATE * bitMs / 1000) & ~1; let buf = [], n = 0, peak = 0, all = 0, over = false, sq = 0, cnt = 0;
    const flush = last => { while (buf.length >= want || last && buf.length > 1) { const x = buf.splice(0, want); let s = 0; for (const v of x) s += v * v; peak = Math.max(peak, Math.sqrt(s / x.length)); all += x.length; put({ air: 1, k: id, n: ++n, d: pack(x, st) }); } }, eat = x => { if (over) return; const y = small(x), z = wash(y); /* 옆 휴대폰에서 되돌아온 소리를 내 말로 세지 않는다 */ if (onLevel) { const q = wash.echo ? z : y; for (const v of q) sq += v * v; cnt += q.length; if (cnt >= RATE / 10) { onLevel(Math.sqrt(sq / cnt)); sq = cnt = 0; } } buf.push(...z); flush(false); };
    try { if (!await kit.tap) throw new Error('no worklet'); node = new AudioWorkletNode(ctx, 'air'); node.port.onmessage = e => eat(e.data); } catch { node = ctx.createScriptProcessor(2048, 1, 1); node.onaudioprocess = e => eat(e.inputBuffer.getChannelData(0).slice()); }
    const mute = ctx.createGain(); mute.gain.value = 0; src.connect(node).connect(mute).connect(ctx.destination);
    return { stream, get peak() { return peak; }, stop(more = {}) { if (over) return { peak, secs: all / RATE }; buf.push(...wash.rest()); flush(true); over = true; off(); put({ air: 1, k: id, n: ++n, z: 1, ok: peak > .008 ? 1 : 0, ...more }); return { peak, secs: all / RATE }; } };
  } catch (e) { off(); throw e; }
}
/** 열어 둔 마이크로 무전: 마이크와 상자는 닫지 않고 돌려준다(이어지는 무전을 바로 잡게) */
async function airTap(put, { id, bitMs, onLevel, tap }) {
  const ctx = tap.ctx; ctx.resume?.(); const small = thin(ctx.sampleRate), wash = nearVoice(RATE), st = { p: 0, i: 0 }, want = Math.round(RATE * bitMs / 1000) & ~1; let buf = [], n = 0, peak = 0, all = 0, over = false, sq = 0, cnt = 0;
  const flush = last => { while (buf.length >= want || last && buf.length > 1) { const x = buf.splice(0, want); let s = 0; for (const v of x) s += v * v; peak = Math.max(peak, Math.sqrt(s / x.length)); all += x.length; put({ air: 1, k: id, n: ++n, d: pack(x, st) }); } }, eat = x => { if (over) return; const y = small(x), z = wash(y); /* 옆 휴대폰에서 되돌아온 소리를 내 말로 세지 않는다 */ if (onLevel) { const q = wash.echo ? z : y; for (const v of q) sq += v * v; cnt += q.length; if (cnt >= RATE / 10) { onLevel(Math.sqrt(sq / cnt)); sq = cnt = 0; } } buf.push(...z); flush(false); };
  for (const x of tap.take()) eat(x); tap.feed(eat);
  return { stream: tap.stream, get peak() { return peak; }, stop(more = {}) { if (over) return { peak, secs: all / RATE }; buf.push(...wash.rest()); flush(true); over = true; tap.done(); put({ air: 1, k: id, n: ++n, z: 1, ok: peak > .008 ? 1 : 0, ...more }); return { peak, secs: all / RATE }; } };
}
/** ON-지기 무전 신호음(사용자 말, 2026-12-29): 받는 쪽에서 목소리 앞에 "삐리릭 삐리릭", 끝나면 "삐빅"(사용자 말, 2027-01-02). 이어폰에서 귀가 아프지 않은 크기. [주파수, 길이(초)], 주파수 0은 쉼 */
export const CHIRP = [[1300, .035], [1650, .035], [2050, .05], [0, .045], [1300, .035], [1650, .035], [2050, .05]], END_BEEP = [[1600, .055], [0, .035], [1600, .09]];
export function beep(a, at, list, vol = .16, type = 'sine') { if (!a.createOscillator) return at; /* 소리를 못 만드는 곳(시험)에서는 건너뛴다 */ for (const [f, d] of list) { if (!f) { at += d; continue; } const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .006); g.gain.setValueAtTime(vol, at + d - .012); g.gain.linearRampToValueAtTime(0, at + d); o.connect(g).connect(loudOut(a)); o.start(at); o.stop(at + d + .02); at += d; } return at; }
/** 유튜브나 음악 위에서도 무전이 또렷하게: 소리를 키우고, 큰 말은 찢어지지 않게 눌러 준다 */
const loudWay = new WeakMap(); let volume = 1, lastWay = null; /** 앱 안의 볼륨(휴대폰 볼륨이 안 먹을 때도 듣는다). 넘치는 곳은 아래 누르개가 누른다 (사용자 말, 2027-01-01) */ export function airVolume(k) { volume = k; if (lastWay) lastWay.g.gain.value = lastWay.boost * k; } export function loudOut(a, boost = 1.7) { if (!a.createGain || !a.createDynamicsCompressor) return a.destination; let g = loudWay.get(a); if (!g) { g = a.createGain(); g.gain.value = boost * volume; lastWay = { g, boost }; const c = a.createDynamicsCompressor(); c.threshold.value = -12; c.knee.value = 6; c.ratio.value = 12; c.attack.value = .003; c.release.value = .15; g.connect(c).connect(a.destination); loudWay.set(a, g); } return g; }
/** 듣기. ctx(): 이미 열린 AudioContext · may(조각): 소리로 듣기를 골랐는지 · talking(): 내가 말하는 중인지 · 말하는 사람마다 이어 붙인다.
    겹치면 먼저 시작한 말만 들려주고, 겹친 말은 버리지 않고 통째로 담아 onHeld로 넘긴다. 처음 주고받던 두 사람(pair)은 다른 사람이 끼어들어도 그대로 이어진다 */
export function airEar({ ctx, may = () => true, talking = () => false, aside = () => false, onStart = () => {}, onEnd = () => {}, onWord = () => {}, onHeld = () => {}, onPart = () => {}, LEAD = .12, PAIR = 15000, clock = Date.now }) {
  const now = new Map(), did = [], late = new Map(); let pair = null, tail = 0;
  const linked = who => !!pair && clock() - pair.at < PAIR && (who === pair.a || who === pair.b);
  /** 차례를 얻어 말했다: 첫 두 사람이 짝이 된다 */ const note = who => { const t = clock(); if (!pair || t - pair.at >= PAIR) pair = { a: who, b: null, at: t }; else if (who === pair.a || who === pair.b) pair.at = t; else if (pair.b === null) { pair.b = who; pair.at = t; } };
  /** 담아 두기로: 이미 잡아 둔 뒷소리도 멈춘다 */ const hold = t => { if (t.held) return; t.held = true; for (const s of t.src) try { s.stop(); } catch { /* 이미 끝났다 */ } t.src.length = 0; };
  const shut = (t, ok) => { if (t.over) return; t.over = true; clearTimeout(t.timer); now.delete(t.k); if (!t.held && (t.played || t.chirped)) { if (linked(t.who)) pair.at = clock(); const a = ctx(); if (a?.state === 'running') { const at = Math.max(a.currentTime + .02, t.at) + .05; tail = beep(a, at, END_BEEP, .28); /* 무전 끝 삑삑 */ } }
    if (t.held) { const kept = ok !== 0 && t.keep.length > 1; if (kept) { did.push({ who: t.who, name: t.name, from: t.from, end: clock() }); onHeld(t); } return onEnd(t, false); }
    /* 거의 다 들려줬을 때만 ‘들었다’로 친다. 아니면 뒤따라오는 글을 다시 읽어 준다. 못 받고 건너뛴 조각도 센다 */ /* 말하는 쪽이 조용해서 일부러 안 보낸 조각(q)은 못 들은 것이 아니다. 세지 않으면 다 들은 무전이 끝난 뒤 녹음처럼 한 번 더 나온다 (사용자가 겪음, 2027-01-01) */ const all = Math.max(t.seen, t.last - 1 - t.quiet), part = t.played / Math.max(1, all), heard = t.played > 0 && (!!ok && part >= .7 || part >= .35 && t.played >= 6); /* 거의 들었으면 다시 틀지 않는다. 빠진 데가 많으면 [무전함]에 숫자로만 */ if (heard && part < .7) onPart(t); if (heard) did.push({ who: t.who, name: t.name, from: t.from, end: clock() }); onEnd(t, heard); };
  /* 누르는 순간 먼저 온 신호(n 0): 마이크가 켜지고 첫마디가 모이기를 기다리지 않고 바로 삑. 목소리는 그 뒤에 잇는다(사용자 말, 2027-01-01) */ const ring = t => { const a = ctx(); if (a?.state !== 'running' || t.chirped || t.over || t.held || !may(t)) return; t.chirped = true; t.at = beep(a, tail > a.currentTime && tail - a.currentTime < 1.5 ? tail : a.currentTime + .01, CHIRP, .38, 'triangle') + .03; }, past = [] /* 끝난 말: 늦게 온 앞 조각이 새 말로 되살아나지 않게 */;
  /* 언제나 앞 조각 뒤에 잇고, 많이 밀리면 조금 빨리 틀어 따라잡는다. 모자라 끊기면 다음부터 조금 더 모아 튼다 */
  /* 밀린 소리는 말 사이의 조용한 조각을 건너뛰어 따라잡는다. 안 그러면 PTT를 끈 뒤에도 스피커에서 끝말이 한참 이어진다 (사용자가 겪음, 2027-01-01) */ const still = x => { let s = 0; for (const v of x) s += v * v; return s / x.length < .006 ** 2; }, say = (t, a, x) => { if (t.played > 2 && t.at - a.currentTime > .3 && still(x)) { t.played++; return; } const b = a.createBuffer(1, x.length, RATE), s = a.createBufferSource(); b.getChannelData(0).set((t.up ??= riser())(x)); s.buffer = b; s.connect(loudOut(a)); if (t.at < a.currentTime + .02) { if (t.played) t.lead = Math.min(.8, t.lead * 2); t.at = a.currentTime + t.lead; if (!t.played && tail > t.at && tail - a.currentTime < 1.5) t.at = tail; /* 앞사람의 끝말 뒤에 잇는다 */ } if (!t.chirped) { t.chirped = true; t.at = beep(a, t.at, CHIRP, .38, 'triangle') + .03; /* 무전이 온다는 삑 */ } const late1 = t.at - a.currentTime, fast = late1 > .7 ? 1.12 : late1 > .4 ? 1.06 : 1; if (s.playbackRate) s.playbackRate.value = fast; s.start(t.at); t.at += b.duration / fast; tail = t.at; t.played++; t.src.push(s); if (t.src.length > 12) t.src.shift(); };
  /* 소리 길이 잠들어 있으면 깨우고, 깨는 동안 온 말은 버리지 않고 들고 있다가 들려준다(3초까지) */
  const drain = t => { const a = ctx(); if (a?.state !== 'running') return; while (t.hold.length) { const x = t.hold.shift(); if (may(t) && !t.held) say(t, a, x); } };
  /** 새로 말하기 시작한 사람의 차례 */ const turn = t => { if (!may(t)) return; if (talking() || aside(t)) return hold(t); /* 지정 무전: 들리던 전체 무전을 멈추고 먼저 들린다 */ if (t.priv) { for (const o of now.values()) if (o !== t && !o.held && !o.priv) hold(o); tail = 0; return note(t.who); } const o = [...now.values()].find(x => x !== t && !x.held && clock() - x.got < 1500); if (!o) return note(t.who); if (pair?.b != null && linked(t.who) && !linked(o.who)) { hold(o); tail = 0; return note(t.who); } hold(t); };
  return {
    take(who, p, name = p.w ?? '') {
      let t = now.get(p.k); if (!t && past.includes(p.k)) return; if (p.z) { past.push(p.k); if (past.length > 30) past.shift(); } if (!t) { if (p.z) return void late.delete(who); /* 화면이 꺼진 휴대폰은 앞부분을 놓치고 늦게 받는다. 조각이 이어서 오면 지금 말하는 중이니 거기서부터 들려준다. 하나뿐이면 저장소에 남은 옛 조각이다 */ if (p.n > 14) { const o = late.get(who); if (o?.k !== p.k || p.n <= o.n) return void late.set(who, { k: p.k, n: p.n }); late.delete(who); } for (const o of [...now.values()]) if (o.who === who) shut(o, false); t = { k: p.k, who, name, from: clock(), got: clock(), seen: 0, played: 0, last: 0, at: 0, x: '', lead: LEAD, hold: [], keep: [], src: [], held: false, quiet: 0, priv: !!(p.to || p.ch), ch: p.ch ?? null }; turn(t); now.set(p.k, t); onStart(t); if (p.n === 0) { const a = ctx(); if (a?.state === 'running') ring(t); else if (a) Promise.resolve(a.resume?.()).then(() => ring(t), () => {}); } }
      if (p.n <= t.last) return; t.last = p.n; if (p.q > t.quiet) t.quiet = p.q; t.got = clock(); clearTimeout(t.timer); t.timer = setTimeout(() => shut(t, false), 6000); if (p.x && p.x !== t.x) { t.x = p.x; onWord(t); }
      if (p.d) { t.seen++; const x = unpack(p.d), a = ctx(); t.keep.push(x); if (t.keep.length > 560) t.keep.shift(); /* 듣는 도중에 내가 말하기 시작했다 */ if (!t.held && may(t) && talking()) hold(t); if (!t.held) { if (a?.state === 'running') { drain(t); if (may(t)) say(t, a, x); } else if (a) { t.hold.push(x); if (t.hold.length > 25) t.hold.shift(); Promise.resolve(a.resume?.()).then(() => drain(t), () => {}); } } }
      if (p.z) shut(t, p.ok ?? 0);
    },
    /** 지정 무전이 이어졌다: 들리던 전체 무전을 그 자리에서 멈추고 담아 둔다 */ hush() { for (const t of now.values()) if (!t.held && aside(t)) { hold(t); tail = 0; } },
    /** 내가 말하기 시작하거나 끝냈다: 나도 짝이 될 수 있다 */ mine() { note('me'); },
    /** 이 사람의 말을 방금 목소리로 들려줬거나 담아 두었는가. 뒤따라온 글은 소리 없이 보여 주기만 한다(한 번만) */
    heard(who, t = clock()) { const i = did.findIndex(d => (d.who === who || d.name && who.endsWith?.(d.name)) && t - d.end < 40000); if (i < 0) return false; did.splice(i, 1); return true; },
    /** 연습: 목소리로 들려준 셈 친다 */ mark(who, name = '') { did.push({ who, name, from: clock(), end: clock() }); },
    get on() { return now.size > 0; }, get list() { return [...now.values()]; },
  };
}
