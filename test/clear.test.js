// 둘레 소리 빼기
import test from 'node:test'; import assert from 'node:assert/strict'; import { clean, cleaner, fft } from '../lib/clear.js';
const R = 12000, S = 6; let sd = 7; const rnd = () => ((sd = sd * 16807 % 2147483647) / 2147483647) * 2 - 1, pw = (x, a, b) => { let s = 0; for (let i = a; i < b; i++) s += x[i] ** 2; return s / (b - a); };
let ph = 0; const talk = i => { const t = i / R; if (t < .4 || t % 2 > 1.4) return 0; let v = 0; ph += 2 * Math.PI * (140 + 20 * Math.sin(t * 5)) / R; for (let h = 1; h < 16; h++) v += Math.sin(ph * h) / h; return v * .1 * Math.max(0, Math.sin(Math.PI * (t * 4 % 1))); };
const clear = Float32Array.from({ length: R * S }, (_, i) => talk(i)), dirty = clear.map(v => v + rnd() * .05);
const stream = x => { const c = cleaner(R), y = []; for (let i = 0; i < x.length; i += 960) y.push(...c(x.slice(i, i + 960))); y.push(...c.rest()); return Float32Array.from(x, (_, i) => y[i + c.late]); };
test('푸리에 변환은 되돌리면 같다', () => { const a = Float64Array.from({ length: 64 }, rnd), r = a.slice(), m = new Float64Array(64); fft(r, m); fft(r, m, true); a.forEach((v, i) => assert.ok(Math.abs(v - r[i]) < 1e-9)); });
for (const [n, f] of [['통째', x => clean(x, R)], ['실시간', stream]]) test(`${n}: 둘레 소리는 10분의 1 아래로, 목소리는 거의 그대로`, () => { const y = f(dirty), a = Math.round(R * 3.6), b = Math.round(R * 3.95); assert.equal(y.length, dirty.length); assert.ok(pw(y, a, b) < pw(dirty, a, b) / 10, `${pw(y, a, b) / pw(dirty, a, b)}`); const s = Math.round(R * 2.05), e = Math.round(R * 3.3); assert.ok(pw(y, s, e) > pw(clear, s, e) * .6 && pw(y, s, e) < pw(clear, s, e) * 1.3, `${pw(y, s, e) / pw(clear, s, e)}`); });
test('조용한 곳에서 한 말은 상하지 않는다. 첫마디도 남는다', () => { const y = stream(clear); assert.ok(pw(y, R * .4, R * .9) > pw(clear, R * .4, R * .9) * .7); });
test('아주 짧은 소리는 건드리지 않는다', () => { const x = new Float32Array(100).fill(.1); assert.equal(clean(x, R), x); });
