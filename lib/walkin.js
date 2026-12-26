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
    if (!up) { low = Math.min(low, s); if (s > .6) { up = true; top = s; } return []; } top = Math.max(top, s); if (s > 0) return []; up = false; const size = top - low, every = t - last; low = 0; if (every < 270) return []; last = t; if (size > 28) { wait = []; return []; }
    const len = Math.min(.85, Math.max(.45, .46 * size ** .25)); if (every > 1300) { wait = [len]; return []; } if (wait === null) return [len]; wait.push(len); /* 손에 든 채 만지작거린 것을 걸음으로 세지 않는다 */ if (wait.length < 5) return []; const out = wait; wait = null; return out; } };
}
/** 실내에서의 자리. gps(): 위성 신호, step(): 한 걸음, anchor(): 손으로 지정. 쓸 때가 아니면 null을 돌려준다(바깥과 차는 원래 방식) */
export function walkIn() {
  let pos = null, v = 0, off = null, held = 0, stepAt = 0, seen = 0, from = 0, last = 0, odd = 0, raw = null, home = null, quick = 0, bias = 0, trust = false, sureTill = 0, taught = false, long = 1, sx = 0, sy = 0, ax = 0, ay = 0, frozen = false, frozenAt = 0, seenAt = [], path = [], inside = false, blind = -1e9, go8 = [];
  const clear = () => { pos = null; off = null; home = null; held = odd = quick = 0; long = 1; blind = -1e9; go8 = []; }, sensed = t => t - seen < 2000, out = () => ({ lat: pos.lat, lng: pos.lng, accuracy: Math.round(Math.sqrt(v)) });
  /** 나침반을 믿어도 되는가. 건물 안은 철골 때문에 틀어지고, 주머니에 넣으면 엉뚱한 쪽을 가리킨다. 걸음으로 그린 길을 돌려서 신호가 그린 길과 겹쳐 보고, 잘 겹칠 때만 믿는다(돌린 만큼이 바로잡을 각도). 두 번 찍어서 배운 것은 3분 동안 그대로 믿는다 */
  function learn(p, acc, t) {
    const l = path.at(-1); if (acc <= 40 && (!l || Math.hypot(sx - l.x, sy - l.y) > 1.5)) path.push({ t, x: sx, y: sy, lat: p.lat, lng: p.lng }); path = path.filter(q => t - q.t < 90000).slice(-60); if (path.length < 6 || t < sureTill) return;
    const n = path.length, o = path[0], g = path.map(q => gap(o, q)), m = f => path.reduce((a, q, i) => a + f(q, i), 0) / n, mx = m(q => q.x), my = m(q => q.y), gx = m((q, i) => g[i][0]), gy = m((q, i) => g[i][1]); let c = 0, s = 0, pp = 0, gg = 0;
    path.forEach((q, i) => { const a = q.x - mx, b = q.y - my, u = g[i][0] - gx, w = g[i][1] - gy; c += a * u + b * w; s += b * u - a * w; pp += a * a + b * b; gg += u * u + w * w; }); const wide = Math.sqrt(pp / n), fit = Math.hypot(c, s) / Math.sqrt(pp * gg || 1), size = Math.hypot(c, s) / (pp || 1); if (wide < Math.max(5, acc * .3)) return;
    if (fit > .85 && size > .5 && size < 1.9) { const d = ((Math.atan2(s, c) / G - bias) % 360 + 540) % 360 - 180; bias += d * (trust ? .3 : 1); trust = true; } else if (fit < .5 && wide > Math.max(8, acc * .5)) trust = false;
  }
  return { get bias() { return bias; }, /** 나침반 방향을 믿고 있는가 */ get trust() { return trust; }, /** 방금 찍은 것으로 방향을 배웠는가 */ get taught() { return taught; }, get on() { return !!pos; }, get held() { return !!home; }, /** 걸음을 느끼는 기기가 4초 넘게 서 있다 */ still: t => sensed(t) && t - stepAt > 4000, /** 걸음을 느낄 수 있는 기기인지, 마지막 걸음의 때 */ sensing: t => t - seen < 60000, get stepped() { return stepAt; }, alive(t) { seen = t; }, clear,
    /** 여기가 진짜 내 자리다. 그때 신호가 얼마나 빗나갔는지 외워서 뒤에도 그만큼 바로잡는다 */
    anchor(p, t) {
      /* 한 번 찍고 걸은 뒤 또 찍었다: 진짜로 간 쪽과 걸음으로 간 쪽을 견줘 방향과 보폭을 한 번에 배운다 */ taught = false; if (home && t - held < 6e5) { const [gx, gy] = gap(home, p), px = sx - ax, py = sy - ay, far = Math.hypot(gx, gy), mine = Math.hypot(px, py); if (far > 6 && mine > 5 && far / mine > .4 && far / mine < 2.5) { bias = (Math.atan2(gx, gy) - Math.atan2(px, py)) / G; long = Math.min(1.5, Math.max(.65, far / mine)); trust = taught = true; sureTill = t + 18e4; } } ax = sx; ay = sy; path = [];
      pos = home = { lat: p.lat, lng: p.lng }; v = 4; held = from = last = t; odd = 0; blind = -1e9; go8 = []; off = raw && t - raw.t < 20000 && distance(raw, p) < 250 ? gap(raw, p) : null; return out(); },
    gps(p, t, indoor) {
      const acc = Math.max(5, p.accuracy ?? 50); /* 빠르기를 안 알려 주는 기기: 정확한 신호가 세 번 이어 빨리 옮겨 갔으면 차다 */ { const s = (t - (raw?.t ?? t)) / 1000; if (s > .4) quick = p.speed == null && acc < 20 && s < 10 && distance(raw, p) / s > 4 ? quick + 1 : 0; } raw = { lat: p.lat, lng: p.lng, t }; /* 차를 탔거나 건물에서 멀리 나왔다 */ if (!home) learn(p, acc, t); if (!home || p.speed > 3 && acc < 40 || quick >= 3 || !indoor && acc <= 15 && (t - held > 60000 || distance(home, p) > 60) || t - last > 6e5) { clear(); return null; } inside = indoor; learn(p, acc, t); seenAt = [...seenAt.filter(q => t - q.t < 20000), { t, x: sx, y: sy, lat: p.lat, lng: p.lng }]; { const o = seenAt[0], n = seenAt.length; frozen = n > 2 && Math.hypot(sx - o.x, sy - o.y) > 3 && seenAt.every(q => distance(q, p) < 1.5); frozenAt = t; }
      const dt = Math.min(5, (t - last) / 1000); last = t; const at = off ? put(p, ...off) : p, d = distance(pos, at), R = (indoor ? Math.max(acc, 10) * 2.4 : Math.max(acc, 6) * 1.3) ** 2, steps = t - stepAt < 4000;
      /* 찍은 자리에 묶이지 않게: 나침반이 없거나 걸음을 못 느껴도, 신호가 옮겨 가면 찍은 자리에서부터 신호가 간 만큼 따라간다 */
      go8 = [...go8.slice(-7), { ...at, speed: p.speed, t }]; const mid = l => ({ lat: l.reduce((n, q) => n + q.lat, 0) / l.length, lng: l.reduce((n, q) => n + q.lng, 0) / l.length }), tail = go8.slice(-3), fast = go8.slice(-6).filter(q => q.speed > .5).length, shift = go8.length > 5 ? distance(mid(go8.slice(0, 3)), mid(tail)) : 0, c = mid(tail), away = distance(pos, c);
      const goes = tail.length === 3 && (t - blind < 4000 && away > 3 || /* 걸음으로 간 자리가 신호와 너무 벌어졌다 */ steps && !frozen && t > sureTill && away > Math.max(12, acc * 1.2) || !steps && (fast >= 5 && (shift > Math.max(2.5, acc * .15) || away > acc) || away > Math.max(9, acc * (indoor ? 2.2 : .9)) && shift > Math.max(3, acc * .25)));
      if (goes) { const [x, y] = gap(pos, at); pos = put(pos, x * .5, y * .5); v = Math.max(v, acc * acc * .3); odd = 0; return out(); }
      const still = sensed(t) && t - stepAt > 2500;
      /* 정확한 신호가 30초, 어림한 신호라면 60초 넘게 줄곧 먼 곳일 때만 지정한 것을 푼다. 건물 안에서 신호가 떠다니는 것에 끌려가지 않는다 */ if (d > (acc <= 15 ? 35 : Math.max(80, acc * 3))) { odd ||= t; if (t - odd > (acc <= 15 ? 30000 : 60000)) { clear(); return null; } } else odd = 0;
      if (!sensed(t)) v += dt * 1.6; if (still) return out(); const k = v / (v + R), [x, y] = gap(pos, at); pos = put(pos, x * k, y * k); v = Math.max(3, v * (1 - k)); return out();
    },
    step(len, deg, t) { stepAt = seen = t; const known = Number.isFinite(deg); if (known) { sx += Math.sin(deg * G) * len; sy += Math.cos(deg * G) * len; } if (!pos) return null; /* 걷고 있는데 신호가 한곳에 멈춰 있다(건물 안에서 흔하다): 신호로는 알 수 없으니 나침반으로라도 간다 */ if (!known || !trust && !(frozen && t - frozenAt < 4000 || t - last > 5000)) { blind = t; return null; } len *= long; const go = (deg + bias) * G; pos = put(pos, Math.sin(go) * len, Math.cos(go) * len); v += .35; return out(); } };
}
/** 신호대로 보여 주되, 사람이 혼자 움직이지 않게 붙잡는다.
 *  · 처음 잡을 때 20초(노트북은 30초) 동안 가운데를 찾고, 그 뒤 서 있으면 멈춘다.
 *  · 걸으면(8걸음 넘게) 걸은 만큼만 신호 쪽으로 옮긴다. 휴대폰을 만지작거린 것은 걸음이 아니다. 걷고 나서 멈출 때도 남은 걸음만큼만 바로잡는다.
 *  · 훨씬 정확한 신호가 이어지거나, 정확한 신호가 45초 동안 한곳을 가리키면 그리로 한 번에 바로잡는다. 차를 타면 신호를 그대로 따른다 */
export function holder() {
  let p = null, acc = 0, born = 0, w = 0, last = 0, budget = 0, wait = 0, times = [], walkAt = -1e9, ride = [], fine = [], long = [], far = [], pace = [], slow = [];
  const at = () => ({ lat: p.lat, lng: p.lng, accuracy: Math.round(acc) }), forget = () => { ride = []; fine = []; long = []; far = []; pace = []; slow = []; }, set = (q, a) => { p = { lat: q.lat, lng: q.lng }; acc = a; w = 2 / a ** 2; };
  const toward = (q, k) => { p = { lat: p.lat + (q.lat - p.lat) * k, lng: p.lng + (q.lng - p.lng) * k }; }, mix = (q, a, most = Infinity) => { const k = 1 / a ** 2; w += k; const d = distance(p, q) * k / w, go = Math.min(d, most); if (d > 0) toward(q, k / w * go / d); acc = Math.min(acc, a); return go; };
  const center = l => ({ lat: l.reduce((n, q) => n + q.lat, 0) / l.length, lng: l.reduce((n, q) => n + q.lng, 0) / l.length }), tight = (l, r) => { const c = center(l); return l.every(q => distance(q, c) < r) ? c : null; };
  /** 멈춰 있는 동안: 그래도 옮겨야 할 만큼 분명한 신호인가 */
  const sure = (raw, a, t, roof, plain) => {
    fine = a < acc * .75 ? [...fine.slice(-2), { ...raw }] : []; if (fine.length === 3) { const c = tight(fine, Math.max(8, a)); if (c) { set(c, a); forget(); return; } }
    /* 걸음은 못 느꼈지만 진짜로 옮겨 갔다: 신호가 줄곧 움직인다고 하고 자리도 벗어났다 */
    pace = [...pace.slice(-7), { ...raw, t }]; const go = pace.filter(q => q.speed > .6 && q.speed < 9).length, near = pace.slice(-3), c3 = near.length === 3 && center(near);
    if (c3 && (roof ? pace.length === 8 && go >= 7 && distance(pace[0], raw) > Math.max(5, a * .4) && distance(c3, p) > a * .8 : pace.slice(-3).every(q => q.speed > .6) && distance(raw, p) > 3 || a <= 20 && near.every(q => distance(q, p) > Math.max(12, a * 1.5)))) { const to = roof ? c3 : plain ?? raw; p = { lat: to.lat, lng: to.lng }; acc = a; w = 2 / a ** 2; long = []; slow = []; return; }
    /* 바깥에서 서 있다: 하늘이 보이면 12초 평균이 처음 잡은 자리보다 낫다 */ if (!roof) { slow = [...slow.filter(q => t - q.t < 12000), { ...raw, t }]; if (slow.length >= 8 && t - slow[0].t > 9000) { const c = tight(slow, Math.max(6, a)); if (c && distance(c, p) > Math.max(4, a * .5)) { set(c, a); forget(); return; } } }
    /* 건물 안: 20초 내내 오차보다 훨씬 떨어진 곳을 가리키면 처음 잡은 자리가 틀린 것이다 */ else { slow = distance(raw, p) > Math.max(12, a * 1.4) ? [...slow.slice(-90), { ...raw, t }] : []; if (slow.length >= 8 && t - slow[0].t > 20000) { set(center(slow.slice(-10)), a); forget(); return; } }
    if (a > 15) { long = []; return; } long = [...long.filter(q => t - q.t < 45000), { ...raw, t }]; if (long.length >= 20 && t - long[0].t > 38000) { const c = tight(long, Math.max(6, a * .8)); if (c && distance(c, p) > Math.max(12, a)) { set(c, a); forget(); } }
  };
  return { clear() { p = null; budget = wait = 0; times = []; walkAt = -1e9; forget(); }, get walking() { return walkAt; },
    /** 한 걸음 */ step(len, t) { times = [...times.filter(x => t - x < 8000), t]; wait = times.length > 1 ? wait + len : len; if (times.length < 6) return; budget = Math.min(90, budget + wait * 1.6); wait = 0; walkAt = t; },
    /** raw: 휴대폰이 준 값, plain: 튄 값을 거른 자리(없으면 null). sensed: 걸음을 느끼는 기기인가 */
    take(raw, plain, t, { sensed = false, roof = false } = {}) {
      const a = Math.max(5, raw.accuracy ?? 50); if (!p || t - last > 30000) { if (!plain) return p ? at() : null; last = born = t; forget(); set(plain, a); return at(); } last = t;
      /* 차: 빠르다는 말만으로는 믿지 않는다. 건물 안에서는 서 있어도 빠르다고 할 때가 있다 */ { const l = ride.at(-1), v = l && t > l.t ? distance(l, raw) / ((t - l.t) / 1000) : null, tells = raw.speed != null; if (a <= 30 && (tells ? raw.speed > 3 : v === null || v > 4)) ride = [...ride.slice(-9), { ...raw, t, tells }]; else ride = tells ? [] : [{ ...raw, t }]; } if (ride.length >= 3 && ride.at(-1).tells && distance(ride[0], raw) > 20 || ride.length >= 5 && distance(ride[0], raw) > 60) { budget = 0; far = []; born = t; if (plain) set(plain, a); return at(); }
      if (!plain && !roof && a <= 20 && (!sensed || t - walkAt < 4000)) return null; /* 바깥에서 멀리 튄 값: 부르는 쪽이 3초 기다려 보고 맞으면 받아들인다 */
      if (sensed && t - walkAt < 4000) { fine = []; long = []; pace = []; slow = []; if (!plain) return at(); if (!roof && a <= 20) { set(plain, a); return at(); } const d = distance(p, plain), go = Math.min(d, budget); if (d < .3) return at(); budget -= go; toward(plain, go / d); acc = a; w = 2 / a ** 2; return at(); }
      if (!roof && a <= 20 && plain && (!sensed && (raw.speed > .6 || distance(p, plain) > Math.max(10, a)) || distance(p, plain) > 100)) { set(plain, a); return at(); }
      if (t - born < (sensed ? 20000 : 30000)) { mix(raw, a); return at(); }
      if (sensed) { if (budget > 0 && t - walkAt < 24000) budget -= mix(raw, a, budget); else { budget = 0; sure(raw, a, t, roof, plain); } return at(); }
      /* 걸음을 못 느끼는 기기(노트북 등) */ const d = distance(p, raw); if (d <= Math.max(30, a * 1.6)) { far = []; sure(raw, a, t, roof, plain); return at(); }
      far = [...far, { ...raw, t }]; if (far.length > 40) far.shift(); if (far.length < 4 || t - far[0].t < 20000) return at(); const c = center(far.slice(-6)); set(c, a); forget(); return at();
    } };
}
