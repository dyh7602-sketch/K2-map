// 그날 걸어온 동선에 10분마다 시각을 단다. 같은 자리(25m 안)에서 오간 시각은 한 곳에 모아 최근 것부터 보여 준다
import { distance } from './geo.js';
/** 말이 끊긴 사이에 멀리 간 구간은 그동안 어디 있었는지 모르므로 시각을 달지 않는다 */
const LOST = 15 * 6e4, FAR = 100;
/** trail: [{ lat, lng, at }] → [{ lat, lng, times: [최근, …, 처음] }]. until: 마지막으로 살아 있던 때 */
export function timeMarks(trail, { until = 0, step = 6e5, near = 25 } = {}) {
  const l = trail.filter(p => p.at > 0); if (!l.length) return []; const end = Math.max(l.at(-1).at, until), out = [], put = (p, at) => { let c = null; for (const q of out) { const d = distance(q, p); if (d <= near && (!c || d < c.d)) c = { q, d }; } if (!c) return void out.push({ lat: p.lat, lng: p.lng, times: [at] }); if (!c.q.times.includes(at)) c.q.times.push(at); };
  put(l[0], l[0].at); let i = 0; const off = new Date(l[0].at).getTimezoneOffset() * 6e4;
  for (let t = Math.ceil((l[0].at - off) / step) * step + off; t <= end; t += step) { while (i < l.length - 1 && l[i + 1].at <= t) i++; const n = l[i + 1]; if (n && n.at - l[i].at > LOST && distance(n, l[i]) > FAR) continue; if (t > l[0].at) put(l[i], t); }
  put(l.at(-1), end); for (const c of out) c.times.sort((a, b) => b - a); return out;
}
/** 분까지 같은 시각은 하나로 */
export const hm = t => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const hms = times => [...new Set(times.map(hm))];
