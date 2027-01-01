// 시끄러운 행사장에서 근무자 목소리만 또렷하게. 둘레 소리(음악, 웅성거림, 바람, 발전기)는 말보다 고르게 이어진다.
// 소리를 높낮이별로 나눠, 높낮이마다 늘 깔려 있는 크기를 둘레 소리로 보고 그만큼 뺀다. 휴대폰 안에서만 셈하고 아무 데도 보내지 않는다.
// 바로 옆에서 다른 사람이 크게 말하면 그 목소리까지 빼지는 못한다
/** 마이크 고르기: 휴대폰이 가진 소음 줄이기를 모두 켠다. voiceIsolation은 되는 기기만 듣는다(안 되면 못 본 척한다) */
export const MIC = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, voiceIsolation: true, channelCount: 1 };
/** 빠른 푸리에 변환(제자리). n은 2의 거듭제곱 */
export function fft(re, im, back = false) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) { const a = (back ? 2 : -2) * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a), half = len >> 1; for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = i; k < i + half; k++) { const q = k + half, xr = re[q] * cr - im[q] * ci, xi = re[q] * ci + im[q] * cr; re[q] = re[k] - xr; im[q] = im[k] - xi; re[k] += xr; im[k] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
  if (back) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
/** 이어서 들어오는 소리를 닦는다 → (조각) => 닦은 조각. 두 창(0.02초)만큼 늦게 나온다. rest(): 남은 끝소리 */
export function cleaner(rate, { floor = .07, known = null } = {}) {
  const N = rate > 16000 ? 512 : 256, H = N / 2, B = H + 1, win = Float64Array.from({ length: N }, (_, i) => Math.sin(Math.PI * (i + .5) / N)), re = new Float64Array(N), im = new Float64Array(N), P = new Float64Array(B), noise = known ? Float64Array.from(known) : new Float64Array(B), low = new Float64Array(B).fill(Infinity), next = new Float64Array(B).fill(Infinity), was = new Float64Array(B).fill(1), old = new Float64Array(B), hz = rate / N, span = Math.round(rate * 1.5 / H), lo = Math.ceil(300 / hz), hi = Math.floor(3400 / hz);
  const slow = .5 ** (H / rate / 4), DEEP = .14, FARV = .15; let inn = [], tail = new Float64Array(H), n = 0, open = 0, lev = 0, top = 0, near = 1;
  const frame = x => {
    for (let i = 0; i < N; i++) { re[i] = x[i] * win[i]; im[i] = 0; } fft(re, im); n++; let snr = 0;
    for (let k = 0; k < B; k++) { const p = re[k] * re[k] + im[k] * im[k]; P[k] = n === 1 ? p : P[k] * .75 + p * .25; if (!known) { /* 늘 깔려 있는 크기: 최근 1~2초의 가장 작은 값 */ next[k] = Math.min(next[k], P[k]); low[k] = Math.min(low[k], P[k]); /* 처음에는 말소리를 둘레 소리로 잘못 볼 수 있어 조금만 뺀다 */ noise[k] = low[k] * (n < span / 2 ? 1 : 2.2); if (n % span === 0) { low[k] = next[k]; next[k] = P[k]; } } }
    for (let k = lo; k <= hi; k++) snr += Math.log10(Math.max(1e-3, (re[k] * re[k] + im[k] * im[k]) / (noise[k] + 1e-12))); snr = snr * 10 / (hi - lo + 1);
    /* 말이 없는 틈은 더 조용하게. 말이 나오면 바로 열고, 끝나면 0.2초쯤 두었다 천천히 닫는다 */ open = n < span / 2 || snr > 3.5 ? Math.min(1, open + .5) : Math.max(0, open - H / rate / .22); /* 가까이 대고 하는 말은 둘레의 말소리·음악보다 훨씬 크다. 내 말 크기를 기억해 두고, 그보다 많이 작은 소리는 말 사이의 틈으로 보고 더 줄인다 */ let now = 0; for (let k = lo; k <= hi; k++) now += re[k] * re[k] + im[k] * im[k]; now /= hi - lo + 1; lev = now > lev ? lev + (now - lev) * .3 : lev * .5 + now * .5; if (snr > 3.5 || known) top = Math.max(lev, top * slow); const far = top ? Math.min(1, lev / (top * FARV)) : 1; near = Math.max(far, far > near ? far : near * .9); const gate = (DEEP + (1 - DEEP) * open) * Math.max(.2, known ? 1 : Math.sqrt(near));
    for (let k = 0; k < B; k++) { const p = re[k] * re[k] + im[k] * im[k], d = noise[k] + 1e-12, post = p / d, prior = .94 * old[k] / d + .06 * Math.max(0, post - 1); let g = Math.max(floor, prior / (1 + prior)); g = was[k] = was[k] * .25 + g * .75; old[k] = g * g * p; const f = k * hz; g *= gate * (f < 80 ? 0 : f < 110 ? .5 : 1); re[k] *= g; im[k] *= g; if (k && k < H) { re[N - k] = re[k]; im[N - k] = -im[k]; } }
    fft(re, im, true); const out = new Float32Array(H); for (let i = 0; i < H; i++) { out[i] = tail[i] + re[i] * win[i]; tail[i] = re[i + H] * win[i + H]; } return out;
  };
  let buf = new Float32Array(N); const push = x => { for (const v of x) inn.push(v); const out = []; let at = 0; while (inn.length - at >= H) { buf.copyWithin(0, H); for (let i = 0; i < H; i++) buf[H + i] = inn[at + i]; at += H; for (const v of frame(buf)) out.push(v); } inn = inn.slice(at); return out; };
  return Object.assign(push, { rest: () => push(new Float32Array(N)), late: H });
}
/** 통째로 담긴 소리: 먼저 다 듣고 둘레 소리를 알아낸 다음 닦는다. 길이는 그대로다 */
export function clean(x, rate) {
  const N = rate > 16000 ? 512 : 256, H = N / 2, B = H + 1, all = [], win = Float64Array.from({ length: N }, (_, i) => Math.sin(Math.PI * (i + .5) / N)); if (x.length < rate * .3) return x;
  for (let a = 0; a + N <= x.length; a += H) { const re = Float64Array.from(win, (w, i) => w * x[a + i]), im = new Float64Array(N); fft(re, im); all.push(Float64Array.from({ length: B }, (_, k) => re[k] * re[k] + im[k] * im[k])); }
  /* 높낮이마다 아래에서 다섯째쯤(20%)의 크기가 둘레 소리다. 처음부터 끝까지 쉬지 않고 말해도 글자 사이의 틈이 이만큼은 있다 */ const known = Float64Array.from({ length: B }, (_, k) => { const l = all.map(f => f[k]).sort((a, b) => a - b); return l[Math.floor(l.length * .2)] * 1.7; });
  const c = cleaner(rate, { known }), y = [...c(x), ...c.rest()]; return Float32Array.from({ length: x.length }, (_, i) => y[i + c.late] ?? 0);
}
