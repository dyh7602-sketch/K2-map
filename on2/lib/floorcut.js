// 층별로 가르기에 쓰는 셈: 건물 둘레를 미터로, 층 목록, 벽 기둥과 모눈 자리
const KY = 110540, kx = lat => 111320 * Math.cos(lat * Math.PI / 180);
export const within = (r, x, y) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
/** 낮은 층부터. n: 땅 위 층수, more: 사람이 있거나 도면이 있는 층(지하, 더 높은 층) */
export function floorList(n, more = []) { const l = more.filter(f => Number.isInteger(f) && f !== 0 && f >= -9 && f <= 130), low = Math.min(0, ...l), top = Math.max(1, n, ...l); return [...Array.from({ length: -low }, (_, i) => low + i), ...Array.from({ length: top }, (_, i) => i + 1)]; }
/** 건물 둘레 [경도, 위도]… → 가운데를 0으로 한 미터 모양 */
export function shapeOf(r0) {
  const r = r0[0].join() === r0.at(-1).join() ? r0 : [...r0, r0[0]], xs = r.map(p => p[0]), ys = r.map(p => p[1]), lng = (Math.min(...xs) + Math.max(...xs)) / 2, lat = (Math.min(...ys) + Math.max(...ys)) / 2, k = kx(lat); let ring = r.map(([x, y]) => [(x - lng) * k, (y - lat) * KY]);
  /* 늘 시계 반대 방향: 그래야 바깥쪽을 안다 */ if (ring.slice(1).reduce((s, q, i) => s + ring[i][0] * q[1] - q[0] * ring[i][1], 0) < 0) ring = ring.reverse();
  const span = Math.max(Math.max(...ring.map(p => p[0])) - Math.min(...ring.map(p => p[0])), Math.max(...ring.map(p => p[1])) - Math.min(...ring.map(p => p[1]))), long = ring.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - ring[i][0], q[1] - ring[i][1]), 0), step = Math.max(1.2, long / 130), fins = []; let best = 0, turn = 0;
  ring.slice(0, -1).forEach((a, i) => { const q = ring[i + 1], d = Math.hypot(q[0] - a[0], q[1] - a[1]), n = Math.max(1, Math.round(d / step)); if (d > best) { best = d; turn = -Math.atan2(q[1] - a[1], q[0] - a[0]); } for (let j = 0; j < n; j++) fins.push({ i, x: a[0] + (q[0] - a[0]) * j / n, y: a[1] + (q[1] - a[1]) * j / n }); });
  if (turn > Math.PI / 2) turn -= Math.PI; if (turn < -Math.PI / 2) turn += Math.PI;
  const h = span * .75, lines = (gap, a) => { const c = Math.cos(a), s = Math.sin(a), l = []; for (let t = -Math.ceil(h / gap) * gap; t <= h; t += gap) l.push([t * c - h * 1.1 * -s, t * s - h * 1.1 * c, t * c + h * 1.1 * -s, t * s + h * 1.1 * c]); return l; }, cell = Math.max(5, span / 24), slant = Math.max(4, span / 9);
  return { lat, lng, ring, span, turn, fins, grid: [...lines(cell, -turn), ...lines(cell, -turn + Math.PI / 2)], cross: [...lines(slant, -turn + .7), ...lines(slant, -turn - .7)],
    /** i번째 벽이 보는 사람 쪽인가 */ faces: ring.slice(0, -1).map((a, i) => { const q = ring[i + 1], nx = q[1] - a[1], ny = a[0] - q[0]; return (cs, sn) => nx * sn + ny * cs < 0; }) };
}
/** 위도·경도 → 그 모양의 미터 자리 */ export const metres = (s, p) => ({ x: (p.lng - s.lng) * kx(s.lat), y: (p.lat - s.lat) * KY });
/** 신호가 조금 밀려 벽 밖이면 건물 안쪽으로 들인다 */
export function holdIn(ring, p) { if (within(ring, p.x, p.y)) return p; const n = ring.length - 1, c = ring.slice(0, n).reduce((o, q) => [o[0] + q[0] / n, o[1] + q[1] / n], [0, 0]); for (let t = .05; t <= 1; t += .05) { const x = p.x + (c[0] - p.x) * t, y = p.y + (c[1] - p.y) * t; if (within(ring, x, y)) return { x: x + (c[0] - x) * .06, y: y + (c[1] - y) * .06 }; } return { x: c[0], y: c[1] }; }
/** 부드럽게 다가간다. 거의 닿으면 딱 맞춘다 */ export const easeTo = (a, b, dt, ms) => Math.abs(b - a) < .002 ? b : a + (b - a) * (1 - Math.exp(-dt / ms));
/** 벌릴 층 묶음: f를 가운데로 n층 → [아래, 위] */ export function bandAt(floors, f, n = 5) { const m = Math.min(n, floors.length), i = Math.max(0, Math.min(floors.length - m, floors.indexOf(f) - (m >> 1))); return [floors[i], floors[i + m - 1]]; }
