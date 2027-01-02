// 가만히 서 있는 근무자는 지도에서도 가만히. 휴대폰 위치는 서 있어도 몇 미터씩 흔들린다. 한쪽으로 이어서 멀어질 때만 걷는 것으로 본다
import { distance } from './geo.js';
import { bearing } from './beam.js';
const NEAR = 12, mean = l => ({ lat: l.reduce((n, p) => n + p.lat, 0) / l.length, lng: l.reduce((n, p) => n + p.lng, 0) / l.length });
const apart = (a, b) => Math.abs((a - b + 540) % 360 - 180), within = (l, r) => { const m = mean(l); return l.every(p => distance(m, p) <= r) ? m : null; };
/** quick: 내 그림. 차에서 내린 뒤 신호가 크게 흔들려도 몇 초 안에 자리를 잡는다 (사용자 말, 2027-01-02) */
export function resting({ quick = false } = {}) {
  let home = null, far = [], run = [], f, last = '', out = null, skip = false, newAt = 0, hot = false /* 막 달리거나 걷다 멈췄다 */;
  /** 새 소식 → 지도에 보일 자리 { lat, lng }. go: 이동 지시를 받고 가는 중(거르지 않는다) */
  return { take(p, t, go = false, stand = false, now = Date.now()) { /* stand: 걸음을 느끼는 휴대폰이 서 있다고 할 때. 있던 자리에 바로 세운다 */ if (stand && !home && out && f === (p.f ?? null)) { home = out; far = []; }
    const key = `${p.lat}/${p.lng}/${t}`; const q = { lat: p.lat, lng: p.lng, t }; if (key === last && !go) { /* 멀리 옮긴 소식이 한 번 오고 5초 동안 다른 소식이 없으면 그 자리가 맞다(가만히 둔 휴대폰은 다시 보내지 않는다) */ if (now - newAt > 5000 && (home ? far.at(-1)?.d > 90 : skip)) { home = null; far = []; skip = false; run = [q]; out = q; } return out; } last = key; newAt = now;
    if (go) hot = true; if (go || f !== (p.f ?? null)) { f = p.f ?? null; home = go ? null : q; far = []; run = [q]; return out = q; }
    if (home) {
      const d = distance(home, q); if (d <= NEAR) { far = []; return out = home; } far.push({ ...q, d, deg: bearing(home, q) }); far = far.slice(-4); const a = far.at(-3), b = far.at(-2), c = far.at(-1), same = (x, y) => apart(x.deg, y.deg) < 50;
      /* 이어서 멀어진다 = 걷는다. 훌쩍 멀어지면(차) 바로 */ const walk = d > 90 && b && distance(b, c) < 45 * Math.max(1, (c.t - b.t) / 1000) + 30 && (same(b, c) || distance(b, c) < 40) || b && same(b, c) && c.d >= 22 && c.d >= b.d + 4 || a && same(a, c) && same(b, c) && c.d >= a.d + 4 && c.d >= b.d - 1; if (walk) { home = null; run = far.map(({ lat, lng, t }) => ({ lat, lng, t })); far = []; return out = q; }
      /* 다른 자리에서 계속 가만히 있다: 한 번만 옮긴다 */ const m = far.length > 3 && within(far, 8); if (m) { home = m; far = []; } return out = home;
    }
    /* 한 번만 훌쩍 튄 자리는 다음 소식까지 기다린다 */ const e = run.at(-1); if (e && !skip && distance(e, q) > 120 && distance(e, q) / Math.max(1, (t - e.t) / 1000) > 40) { skip = true; return out; } skip = false; run.push(q); run = run.filter(x => t - x.t < 9e4).slice(-8); const four = run.slice(-4), m = four.length === 4 && q.t - four[0].t >= 6000 && within(four, 5); if (m) { home = m; far = []; return out = m; }
    if (quick && hot && run.length >= 4) { const l = run.slice(-6), n = l.length >> 1, w = l.at(-1).t - l[0].t >= 2500 && within(l, 24); if (w && distance(mean(l.slice(0, n)), mean(l.slice(-n))) < 7) { hot = false; home = w; far = []; return out = w; } } /* 크게 흔들리지만 제자리: 여러 번을 모아도 간 거리가 없다 */ if (run.length >= 7) { const w = within(run, 20), s = distance(mean(run.slice(0, 3)), mean(run.slice(-3))); if (w && s < 8) { home = w; far = []; return out = w; } } return out = q;
  }, get still() { return !!home; } };
}
