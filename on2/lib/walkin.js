// 걸음 느끼기(걷는 그림에만 쓴다)와, 직접 찍은 자리. 위치는 언제나 휴대폰 신호를 따른다: 걸음과 나침반으로 옮기거나 신호를 붙잡아 두면 실내에서 크게 틀렸다(2026-12-26에 뺐다)
import { distance } from './geo.js';
const G = Math.PI / 180, M = 111195;
const put = (p, x, y) => ({ lat: p.lat + y / M, lng: p.lng + x / (M * Math.cos(p.lat * G)) }), gap = (a, b) => [(b.lng - a.lng) * M * Math.cos(a.lat * G), (b.lat - a.lat) * M];
/** 걸음 세기. feed(흔들림의 크기, 때) → 이번에 센 걸음의 길이(미터)들. 한두 번 흔든 것은 걸음이 아니다 */
export function stepper() {
  let g = null, s = 0, top = 0, low = 0, up = false, last = 0, was = 0, wait = [];
  return { feed(mag, t) { if (!Number.isFinite(mag)) return []; if (g === null || t - was > 1000) { g = mag; s = 0; up = false; wait = []; } const dt = Math.min(.1, Math.max(.001, (t - was) / 1000)); was = t; g += (mag - g) * Math.min(1, dt / .9); s += (mag - g - s) * Math.min(1, dt / .045);
    if (!up) { low = Math.min(low, s); if (s > .6) { up = true; top = s; } return []; } top = Math.max(top, s); if (s > 0) return []; up = false; const size = top - low, every = t - last; low = 0; if (every < 270) return []; last = t; if (size > 28) { wait = []; return []; }
    const len = Math.min(.85, Math.max(.45, .46 * size ** .25)); if (every > 1300) { wait = [len]; return []; } if (wait === null) return [len]; wait.push(len); /* 손에 든 채 만지작거린 것을 걸음으로 세지 않는다 */ if (wait.length < 5) return []; const out = wait; wait = null; return out; } };
}
/** 직접 찍은 자리: 그때 신호가 얼마나 빗나갔는지 기억해서 뒤에 오는 신호도 그만큼 옮긴다. 그래서 걸으면 찍은 자리에서부터 신호가 간 만큼 따라간다 */
export function placed() {
  let seen = 0, stepAt = 0, raw = null, off = null, home = null, at = 0, good = 0, rough = false; const clear = () => { home = off = null; good = 0; };
  return { alive(t) { seen = t; }, step(t) { stepAt = seen = t; }, still: t => t - seen < 2000 && t - stepAt > 4000, sensing: t => t - seen < 60000, get stepped() { return stepAt; }, get on() { return !!home; }, clear,
    anchor(p, t) { home = { lat: p.lat, lng: p.lng }; at = t; good = 0; rough = !raw || raw.acc > 100; off = raw && t - raw.t < 20000 ? gap(raw, p) : null; },
    /** 신호 → 옮긴 신호. 차를 탔거나, 바깥으로 나와 정확한 신호가 이어지거나, 30분이 지나면 신호 그대로 */
    fix(p, t, indoor) {
      raw = { lat: p.lat, lng: p.lng, t, acc: p.accuracy }; if (!home) return p; /* 대략적인 위치만 주는 휴대폰: 그 신호는 믿을 수 없으니 찍은 자리에 그대로 둔다. 신호가 오차보다 멀리 가면 정말 떠난 것, 정확한 신호가 오면 그 신호대로 */ if (p.accuracy > 100 && distance(home, p) < p.accuracy * 1.5) return { ...p, ...home, accuracy: 30 }; if (rough) { clear(); return p; } off ??= gap(raw, home); const [x, y] = off, to = { ...p, ...put(p, x, y) }; good = !indoor && p.accuracy <= 12 && distance(home, to) > 40 ? good + 1 : 0;
      if (p.speed > 4 && p.accuracy < 40 || good >= 5 || t - at > 18e5 || Math.hypot(x, y) > 400) { clear(); return p; } return to;
    } };
}
