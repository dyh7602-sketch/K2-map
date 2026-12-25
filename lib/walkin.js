// 실내에서 내 위치: 지붕 아래에서는 GPS가 수십 미터씩 흔들린다. 그래서 걸음과 나침반으로 옮기고, GPS는 천천히 바로잡는 데만 쓴다
import { distance } from './geo.js';
const G = Math.PI / 180, M = 111195, NORTH = -8.5; // 우리나라에서는 나침반 북쪽이 진짜 북쪽보다 8.5도쯤 서쪽이다
const put = (p, x, y) => ({ lat: p.lat + y / M, lng: p.lng + x / (M * Math.cos(p.lat * G)) }), gap = (a, b) => [(b.lng - a.lng) * M * Math.cos(a.lat * G), (b.lat - a.lat) * M];
/** 휴대폰을 눕히거나 세워 들어도 앞쪽이 어디인지(진짜 북쪽에서 0~360). 모르면 null */
export function aheadOf(e, screen = 0) {
  if (Number.isFinite(e.webkitCompassHeading)) return (e.webkitCompassHeading + screen + NORTH + 360) % 360; if (!e.absolute || !Number.isFinite(e.alpha)) return null;
  const a = e.alpha * G, b = (e.beta ?? 0) * G, c = (e.gamma ?? 0) * G, tall = Math.abs(screen) % 180 === 0, x = (tall ? -Math.sin(a) * Math.cos(b) : 0) - (Math.cos(a) * Math.sin(c) + Math.sin(a) * Math.sin(b) * Math.cos(c)), y = (tall ? Math.cos(a) * Math.cos(b) : 0) - (Math.sin(a) * Math.sin(c) - Math.cos(a) * Math.sin(b) * Math.cos(c));
  if (!tall) return (360 - e.alpha + screen + NORTH + 720) % 360; return Math.hypot(x, y) < .15 ? null : (Math.atan2(x, y) / G + NORTH + 360) % 360;
}
/** 걸음 세기. feed(흔들림의 크기, 때) → 이번에 센 걸음의 길이(미터)들. 한두 번 흔든 것은 걸음이 아니다 */
export function stepper() {
  let g = null, s = 0, top = 0, low = 0, up = false, last = 0, was = 0, wait = [];
  return { feed(mag, t) { if (!Number.isFinite(mag)) return []; if (g === null || t - was > 1000) { g = mag; s = 0; up = false; wait = []; } const dt = Math.min(.1, Math.max(.001, (t - was) / 1000)); was = t; g += (mag - g) * Math.min(1, dt / .9); s += (mag - g - s) * Math.min(1, dt / .045);
    if (!up) { low = Math.min(low, s); if (s > .75) { up = true; top = s; } return []; } top = Math.max(top, s); if (s > 0) return []; up = false; const size = top - low, every = t - last; low = 0; if (every < 270) return []; last = t; if (size > 28) { wait = []; return []; }
    const len = Math.min(.85, Math.max(.45, .46 * size ** .25)); if (every > 1300) { wait = [len]; return []; } if (wait === null) return [len]; wait.push(len); /* 손에 든 채 만지작거린 것을 걸음으로 세지 않는다 */ if (wait.length < 5) return []; const out = wait; wait = null; return out; } };
}
/** 실내에서의 자리. gps(): 위성 신호, step(): 한 걸음, anchor(): 손으로 지정. 쓸 때가 아니면 null을 돌려준다(바깥과 차는 원래 방식) */
export function walkIn() {
  let pos = null, v = 0, off = null, held = 0, stepAt = 0, seen = 0, from = 0, last = 0, odd = 0, raw = null, home = null, quick = 0, bias = 0, sx = 0, sy = 0, path = [], inside = false;
  const clear = () => { pos = null; off = null; home = null; held = odd = quick = 0; path = []; }, sensed = t => t - seen < 2000, out = () => ({ lat: pos.lat, lng: pos.lng, accuracy: Math.round(Math.sqrt(v)) });
  /** 나침반이 틀어졌거나 휴대폰을 비스듬히 들었는지: 걸음으로 간 쪽과 신호로 간 쪽을 견줘 천천히 바로잡는다 */
  function learn(p, acc, t) { path = [...path.filter(q => t - q.t < 90000), { t, x: sx, y: sy, lat: p.lat, lng: p.lng, acc }]; if (acc > 30) return; const need = inside ? Math.max(40, acc * 2.2) : Math.max(18, acc * 2.2), a = path.findLast(q => Math.hypot(sx - q.x, sy - q.y) > need && q.acc <= 30); if (!a) return; const [gx, gy] = gap(a, p), px = sx - a.x, py = sy - a.y, far = Math.hypot(gx, gy), mine = Math.hypot(px, py); if (far < mine * .55 || far > mine * 1.9) return; let d = (Math.atan2(gx, gy) - Math.atan2(px, py)) / G - bias; d = ((d % 360) + 540) % 360 - 180; bias += d * (inside ? .03 : acc <= 12 ? .22 : .07); }
  return { get bias() { return bias; }, get on() { return !!pos; }, get held() { return !!home; }, /** 걸음을 느끼는 기기가 4초 넘게 서 있다 */ still: t => sensed(t) && t - stepAt > 4000, /** 걸음을 느낄 수 있는 기기인지, 마지막 걸음의 때 */ sensing: t => t - seen < 60000, get stepped() { return stepAt; }, alive(t) { seen = t; }, clear,
    /** 여기가 진짜 내 자리다. 그때 신호가 얼마나 빗나갔는지 외워서 뒤에도 그만큼 바로잡는다 */
    anchor(p, t) { pos = home = { lat: p.lat, lng: p.lng }; v = 4; held = from = last = t; odd = 0; off = raw && t - raw.t < 20000 && distance(raw, p) < 250 ? gap(raw, p) : null; return out(); },
    gps(p, t, indoor) {
      const acc = Math.max(5, p.accuracy ?? 50); /* 빠르기를 안 알려 주는 기기: 정확한 신호가 세 번 이어 빨리 옮겨 갔으면 차다 */ { const s = (t - (raw?.t ?? t)) / 1000; if (s > .4) quick = p.speed == null && acc < 20 && s < 10 && distance(raw, p) / s > 4 ? quick + 1 : 0; } raw = { lat: p.lat, lng: p.lng, t }; /* 차를 탔거나 건물에서 멀리 나왔다 */ if (!home || p.speed > 3 && acc < 40 || quick >= 3 || !indoor && acc <= 15 && (t - held > 60000 || distance(home, p) > 60) || t - last > 6e5) { clear(); return null; } inside = indoor; learn(p, acc, t);
      const dt = Math.min(5, (t - last) / 1000); last = t; const at = off ? put(p, ...off) : p, d = distance(pos, at), R = (indoor ? Math.max(acc, 10) * 2.4 : Math.max(acc, 6) * 1.3) ** 2, still = sensed(t) && t - stepAt > 2500;
      /* 신호가 15초 넘게 줄곧 먼 곳이면 신호가 맞다. 지정한 것을 풀고 신호대로 돌아간다 */ if (d > Math.max(35, acc * 2)) { odd ||= t; if (t - odd > 15000) { clear(); return null; } } else odd = 0;
      if (!sensed(t)) v += dt * 1.6; if (still) return out(); const k = v / (v + R), [x, y] = gap(pos, at); pos = put(pos, x * k, y * k); v = Math.max(3, v * (1 - k)); return out();
    },
    step(len, deg, t) { stepAt = seen = t; if (!pos || !Number.isFinite(deg)) return null; sx += Math.sin(deg * G) * len; sy += Math.cos(deg * G) * len; const go = (deg + bias) * G; pos = put(pos, Math.sin(go) * len, Math.cos(go) * len); v += .35; return out(); } };
}
/** 신호대로 보여 주되, 사람이 혼자 움직이지 않게 붙잡는다. 걸음을 느끼는 휴대폰이면 걸은 만큼만 옮기고, 서 있으면 20초쯤 가운데를 찾은 뒤 멈춘다.
 *  더 정확한 신호가 이어서 오면 그때만 바로잡는다. 걸음을 못 느끼는 기기(노트북)는 줄곧 먼 곳을 가리킬 때만 옮긴다 */
export function holder() {
  let p = null, acc = 0, since = 0, w = 0, last = 0, budget = 0, ride = 0, fine = [], far = 0; const at = () => ({ lat: p.lat, lng: p.lng, accuracy: Math.round(acc) });
  const set = (q, a) => { p = { lat: q.lat, lng: q.lng }; acc = a; w = 2 / a ** 2; }, mix = (q, a) => { const k = 1 / a ** 2; w += k; p = { lat: p.lat + (q.lat - p.lat) * k / w, lng: p.lng + (q.lng - p.lng) * k / w }; acc = Math.min(acc, a); }, center = l => ({ lat: l.reduce((n, q) => n + q.lat, 0) / l.length, lng: l.reduce((n, q) => n + q.lng, 0) / l.length });
  return { clear() { p = null; since = budget = ride = far = 0; fine = []; }, /** 한 걸음 */ step(len) { budget = Math.min(90, budget + len * 1.7); since = 0; fine = []; },
    /** raw: 휴대폰이 준 값, plain: 튄 값을 거른 자리(없으면 null). sensed: 걸음을 느끼는 기기인가, still: 서 있는가 */
    take(raw, plain, t, { sensed = false, still = false, roof = false } = {}) {
      const a = Math.max(5, raw.accuracy ?? 50); if (!p || t - last > 30000) { if (!plain) return p ? at() : null; last = t; since = far = 0; fine = []; set(plain, a); return at(); } last = t;
      ride = raw.speed > 3 && a < 40 ? ride + 1 : 0; if (ride > 1) { since = far = budget = 0; if (plain) set(plain, a); return at(); }
      if (sensed && still) {
        since ||= t; far = 0; /* 막 멈췄거나 막 켰을 때: 정확한 신호일수록 많이 믿으며 가운데를 찾는다 */ if (t - since < 20000) { mix(raw, a); return at(); }
        /* 그 뒤에는 멈춰 있는다. 훨씬 정확한 신호가 네 번 이어지면 그쪽이 진짜다 */ fine = a < acc * .65 ? [...fine.slice(-3), { ...raw }] : []; if (fine.length === 4 && fine.every(q => distance(q, center(fine)) < Math.max(8, a))) { set(center(fine), a); fine = []; } return at();
      }
      /* 바깥에서 멀리 튄 값: 부르는 쪽이 3초 기다려 보고 맞으면 받아들인다 */ if (!plain && !roof && a <= 20) return null; if (sensed) { since = 0; if (!plain) return at(); if (!roof && a <= 20) { budget = 0; set(plain, a); return at(); } const d = distance(p, plain); if (d < .3) return at(); /* 걸은 만큼만 신호 쪽으로 */ const go = Math.min(d, budget), k = go / d; budget -= go; p = { lat: p.lat + (plain.lat - p.lat) * k, lng: p.lng + (plain.lng - p.lng) * k }; acc = a; w = 2 / a ** 2; return at(); }
      if (!roof && a <= 20) { set(plain, a); return at(); } const d = distance(p, raw), R = Math.max(30, a * 1.6); if (d <= R) { far = 0; if (a < acc * .65) set(raw, a); else mix(raw, a); return at(); } far ||= t; if (t - far < 10000) return at(); far = 0; set(plain ?? raw, a); return at();
    } };
}
