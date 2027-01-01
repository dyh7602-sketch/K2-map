// 가까이 있는 휴대폰끼리의 메아리 빼기: 내가 보낸 무전이 옆 휴대폰 스피커에서 나와 내 마이크로 되돌아오면 모두에게 뒷말이 한 번 더 들린다.
// 내가 보낸 소리는 이 휴대폰이 알고 있다. 마이크 소리 안에서 그것이 몇 초 늦게 얼마나 작게 섞였는지 찾아 그만큼만 뺀다. 지금 하는 말은 그대로 둔다.
// 이 휴대폰 안에서만 셈하고 아무 데도 보내지 않는다. 되돌아온 소리를 못 찾으면 아무것도 건드리지 않는다
import { fft, cleaner } from './clear.js';
const N = 256, H = 128, B = H + 1, DOWN = 3, FAR = 2.6, NEAR = .14, LOOK = .7, STEP = .25, KEEP = 2.5;
let seen = null; /* 지난번에 찾은 늦기: 다음에 누를 때 더 빨리 찾는다 */
export const forgetEcho = () => { seen = null; };
/** → { mic(조각) => 메아리를 뺀 조각, sent(조각): 내가 보낸 소리, lags: 찾은 늦기(초) }. 한 창(0.01초쯤) 늦게 나온다 */
export function echoCut(rate, { clock = () => 0, prior = true } = {}) {
  const hz = rate / DOWN, mics = Math.round(hz * LOOK), far = Math.round(hz * FAR), L = mics + far, M = 1 << Math.ceil(Math.log2(L + mics)), near = Math.round(hz * NEAR), win = Float64Array.from({ length: N }, (_, i) => Math.sin(Math.PI * (i + .5) / N));
  const mR = new Float64Array(mics), sR = new Float64Array(L); let mN = 0, sN = 0, mAcc = 0, mC = 0, sAcc = 0, sC = 0;
  const pick = { m(v) { mAcc += v; if (++mC === DOWN) { mR[mN++ % mics] = mAcc / DOWN; mAcc = mC = 0; } }, s(v) { sAcc += v; if (++sC === DOWN) { sR[sN++ % L] = sAcc / DOWN; sAcc = sC = 0; } } };
  const keep = Math.ceil((FAR + .6) * rate / H), ref = Array.from({ length: keep }, () => new Float64Array(B)); let rf = 0, rBuf = new Float64Array(N), rLeft = [], sentAll = 0, micAll = 0, next = Math.round(rate * .5), paths = [], tail = new Float64Array(H), buf = new Float64Array(N), inn = [], was = new Float64Array(B).fill(1);
  const re = new Float64Array(N), im = new Float64Array(N), P = new Float64Array(B), E = new Float64Array(B), old = Array.from({ length: 48 }, () => new Float64Array(B)); let fr = 0;
  /** 보낸 소리에서 되돌아온 것을 찾는다(소리 모양을 견준다) */
  const find = () => {
    /* sent는 mic보다 조금 덜 들어와 있다(닦는 데 걸린 만큼). 그 차이를 더해 맞춘다 */ const a = new Float64Array(M), b = new Float64Array(M); let em = 0, es = 0; for (let i = 0; i < mics; i++) { const v = mR[(mN + i) % mics]; a[far + i] = v; em += v * v; } const gap = mN - sN; for (let i = 0; i < L; i++) { const k = sN - L + i; if (k >= 0) { b[i] = sR[k % L]; es += b[i] * b[i]; } } if (em < mics * 1e-7 || es < mics * 1e-6) return [];
    const a0 = a.slice(), b0 = b.slice(); fft(a, b); const x = new Float64Array(M), y = new Float64Array(M); for (let k = 1; k < M; k++) { const j = M - k, ar = (a[k] + a[j]) / 2, ai = (b[k] - b[j]) / 2, br = (b[k] + b[j]) / 2, bi = (a[j] - a[k]) / 2, cr = ar * br + ai * bi, ci = ai * br - ar * bi, m = Math.hypot(cr, ci) + 1e-9; const f = Math.min(k, j) * hz / M, w = f > 180 && f < hz * .48 ? 1 / m ** .8 : 0; x[k] = cr * w; y[k] = ci * w; } fft(x, y, true);
    let s2 = 0, n = 0; for (let d = near; d < far; d++) { s2 += x[d] * x[d]; n++; } const sd = Math.sqrt(s2 / n) + 1e-12, got = [], used = new Uint8Array(far); for (let t = 0; t < 3; t++) { let at = 0, top = 0; for (let d = near; d < far; d++) if (!used[d] && Math.abs(x[d]) > top) { top = Math.abs(x[d]); at = d; } if (!at) break; { let c = 0, e = 1e-9; for (let i = 0; i < mics; i++) { const r = b0[far + i - at] ?? 0; c += a0[far + i] * r; e += r * r; } got.push({ lag: (at + gap) * DOWN, z: top / sd, c: (c / e) ** 2 }); } for (let d = Math.max(0, at - 90); d < Math.min(far, at + 90); d++) used[d] = 1; } return got;
  };
  const see = () => { const now = micAll / rate, list = find(); for (const g of list) { const p = paths.find(p => Math.abs(p.lag - g.lag) <= rate * .004), hint = prior && seen && Math.abs(seen - g.lag / rate) < .25; if (p) { if (g.z > (p.hit > 1 ? 6 : 9.5)) { p.lag = g.lag; p.at = now; p.hit++; p.c = p.c * .6 + g.c * .4; } } else if (g.z > (hint ? 8 : 9.5)) paths.push({ lag: g.lag, at: now, hit: g.z > (hint ? 14 : 22) ? 2 : 1, c: g.c, G: null }); } paths = paths.filter(p => now - p.at < (p.hit > 1 ? KEEP : 1.1)).sort((a, b) => b.hit - a.hit || b.at - a.at).slice(0, 6); for (const p of paths) if (p.hit > 1 && prior) seen = p.lag / rate; };
  /** 그때 보낸 소리의 크기: 앞뒤 창까지, 방에서 울린 꼬리도 */ const past = (p, back, out) => { const c = (micAll - back - p.lag - N) / H /* 창의 첫머리 */, f0 = Math.floor(c); out.fill(0); for (let j = -2; j <= 8; j++) { const f = f0 - j + 1; if (f < 0 || f >= rf || f < rf - keep) continue; const r = ref[f % keep], w = j <= 1 ? 1 : .62 ** (j - 1); for (let k = 0; k < B; k++) { const v = r[k] * w; if (v > out[k]) out[k] = v; } } };
  const X = new Float64Array(B), learn = p => { /* 얼마나 작게 돌아오는가: 높낮이 묶음마다, 내 말이 덜 섞인 창들로 */ const ratio = Array.from({ length: 13 }, () => []); for (let b = 1; b < old.length && b <= fr; b++) { past(p, b * H, X); const o = old[(fr - b) % old.length]; for (let g = 0; g < 13; g++) { let a = 0, e = 0; for (let k = g * 10; k < Math.min(B, g * 10 + 10); k++) { a += o[k]; e += X[k]; } if (e > 1e-3) ratio[g].push(a / e); } } p.G = ratio.map(r => r.length < 6 ? null : Math.min(4, r.sort((a, b) => a - b)[Math.floor(r.length * .3)] * 2.2)); const all = p.G.filter(v => v !== null).sort((a, b) => a - b), mid = all[all.length >> 1] ?? .02; p.G = p.G.map(v => v === null ? mid : Math.min(v, mid * 12, p.c * 6 + 1e-4)); };
  const frame = back => {
    for (let i = 0; i < N; i++) { re[i] = buf[i] * win[i]; im[i] = 0; } fft(re, im); const o = old[fr % old.length]; for (let k = 0; k < B; k++) o[k] = P[k] = re[k] * re[k] + im[k] * im[k]; fr++; E.fill(0); let on = false;
    for (const p of paths) { if (p.hit < 2) continue; on = true; if (!p.G || fr % 6 === 0) { const was = p.G; learn(p); if (was) p.G = p.G.map((v, i) => was[i] * .6 + v * .4); } past(p, back, X); for (let k = 0; k < B; k++) E[k] += X[k] * p.G[Math.min(12, k / 10 | 0)]; }
    for (let k = 0; k < B; k++) { const q = E[k] / (P[k] + 1e-12), g = on ? q < .15 ? 1 : Math.max(.05, 1 - q) : 1; was[k] = g < was[k] ? was[k] * .3 + g * .7 : was[k] * .35 + g * .65; re[k] *= was[k]; im[k] *= was[k]; if (k && k < H) { re[N - k] = re[k]; im[N - k] = -im[k]; } }
    fft(re, im, true); const out = new Float32Array(H); for (let i = 0; i < H; i++) { out[i] = tail[i] + re[i] * win[i]; tail[i] = re[i + H] * win[i + H]; } return out;
  };
  return {
    mic(x) { for (const v of x) { inn.push(v); pick.m(v); } micAll += x.length; if (micAll >= next) { next = micAll + Math.round(rate * STEP); see(); } const out = []; let at = 0; while (inn.length - at >= H) { buf.copyWithin(0, H); for (let i = 0; i < H; i++) buf[H + i] = inn[at + i]; at += H; for (const v of frame(inn.length - at)) out.push(v); } inn = inn.slice(at); return out; },
    sent(x) { for (const v of x) { rLeft.push(v); pick.s(v); } sentAll += x.length; let at = 0; while (rLeft.length - at >= H) { rBuf.copyWithin(0, H); for (let i = 0; i < H; i++) rBuf[H + i] = rLeft[at + i]; at += H; const a = new Float64Array(N), b = new Float64Array(N); for (let i = 0; i < N; i++) a[i] = rBuf[i] * win[i]; fft(a, b); const r = ref[rf % keep]; for (let k = 0; k < B; k++) r[k] = a[k] * a[k] + b[k] * b[k]; rf++; } rLeft = rLeft.slice(at); },
    get lags() { return paths.filter(p => p.hit > 1).map(p => p.lag / rate); }, late: H,
  };
}
/** 무전 마이크: 메아리를 빼고 둘레 소리를 닦는다. 쓰는 법은 cleaner와 같다 */
export function nearVoice(rate) { const e = echoCut(rate), c = cleaner(rate), go = x => { const y = c(e.mic(x)); e.sent(y); return y; }; Object.defineProperty(go, 'echo', { get: () => e.lags.length > 0 }); return Object.assign(go, { rest: () => [...c(e.mic(new Float32Array(N))), ...c.rest()], late: e.late + c.late }); }
