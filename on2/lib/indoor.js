import { distance } from './geo.js';

/** 밝기(0~255) 그림을 칸으로 나눠 벽(true)을 찾는다. 한 칸의 4분의 1 이상이 어두우면 벽 */
export function wallGrid(lum, w, h, cell = 4) {
  const cols = Math.floor(w / cell), rows = Math.floor(h / cell), wall = new Uint8Array(cols * rows); let n = 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    let dark = 0;
    for (let j = 0; j < cell; j++) for (let i = 0; i < cell; i++) if (lum[(y * cell + j) * w + x * cell + i] < 110) dark++;
    if (dark * 4 >= cell * cell) { wall[y * cols + x] = 1; n++; }
  }
  return { cols, rows, wall, dark: n / (cols * rows) };
}
const clear = (g, a, b) => { // 두 칸 사이가 곧게 뚫려 있는지
  const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) * 3 || 1;
  for (let i = 0; i <= n; i++) if (g.wall[Math.round(a[1] + (b[1] - a[1]) * i / n) * g.cols + Math.round(a[0] + (b[0] - a[0]) * i / n)]) return false;
  return true;
};
const free = (g, [x, y]) => { // 글씨나 벽 위를 눌렀으면 가장 가까운 빈 칸
  x = Math.max(0, Math.min(g.cols - 1, Math.round(x))); y = Math.max(0, Math.min(g.rows - 1, Math.round(y))); let best = null, far = Infinity;
  for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const u = x + i, v = y + j, d = i * i + j * j; if (u >= 0 && v >= 0 && u < g.cols && v < g.rows && !g.wall[v * g.cols + u] && d < far) { far = d; best = [u, v]; } }
  return best;
};
/** 벽을 피해 가는 가장 짧은 길(칸 좌표). 길이 없으면 null */
export function findPath(g, from, to) {
  const a = free(g, from), b = free(g, to); if (!a || !b || g.dark > .5) return null;
  const { cols, rows, wall } = g, at = (x, y) => y * cols + x, cost = new Float64Array(cols * rows).fill(Infinity), prev = new Int32Array(cols * rows).fill(-1), done = new Uint8Array(cols * rows);
  const heap = [], guess = (x, y) => Math.hypot(b[0] - x, b[1] - y);
  const push = e => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return top; };
  cost[at(...a)] = 0; push([guess(...a), ...a]);
  while (heap.length) {
    const [, x, y] = pop(), k = at(x, y); if (done[k]) continue; done[k] = 1;
    if (x === b[0] && y === b[1]) break;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const u = x + i, v = y + j; if ((!i && !j) || u < 0 || v < 0 || u >= cols || v >= rows || wall[at(u, v)]) continue;
      if (i && j && (wall[at(x + i, y)] || wall[at(x, y + j)])) continue;
      const c = cost[k] + Math.hypot(i, j); if (c < cost[at(u, v)] - 1e-9) { cost[at(u, v)] = c; prev[at(u, v)] = k; push([c + guess(u, v), u, v]); }
    }
  }
  let k = at(...b); if (cost[k] === Infinity) return null;
  const all = []; for (; k >= 0; k = prev[k]) all.unshift([k % cols, Math.floor(k / cols)]);
  const out = [all[0]]; for (let i = 0; i < all.length - 1;) { let j = all.length - 1; while (j > i + 1 && !clear(g, all[i], all[j])) j--; out.push(all[j]); i = j; }
  return out;
}
/** 점들을 이은 길에 거리와 도는 곳을 붙인다(createGuide가 쓰는 모양) */
export function toRoute(list) {
  const points = list.map(p => ({ lat: p.lat, lng: p.lng, m: 0 })), turns = [], R = Math.PI / 180;
  const head = (a, b) => Math.atan2((b.lng - a.lng) * Math.cos(a.lat * R), b.lat - a.lat) / R;
  for (let i = 1; i < points.length; i++) points[i].m = points[i - 1].m + distance(points[i - 1], points[i]);
  for (let i = 1; i < points.length - 1; i++) { const d = ((head(points[i], points[i + 1]) - head(points[i - 1], points[i]) + 540) % 360) - 180; const side = d < 0 ? 'eft' : 'ight'; if (Math.abs(d) >= 20) turns.push({ ...points[i], turn: Math.abs(d) < 40 ? `slight${d < 0 ? 'L' : 'R'}${side}` : `${d < 0 ? 'l' : 'r'}${side}`, road: '' }); }
  return { points, turns, total: points.at(-1).m };
}

/** 도면을 실제 위치에 맞춘다. 두 곳에서 잰 실제 위치(real)와 도면에서 누른 자리(plan)로, 돌리고 옮기는 식을 만든다 */
export function fitPlan([a, b]) {
  const k = 111195, c = Math.cos(a.plan.lat * Math.PI / 180), xy = p => [(p.lng - a.plan.lng) * k * c, (p.lat - a.plan.lat) * k], [ax, ay] = xy(a.real), [bx, by] = xy(b.real), [px, py] = xy(a.plan), [qx, qy] = xy(b.plan), u = [bx - ax, by - ay], v = [qx - px, qy - py], lu = Math.hypot(...u), lv = Math.hypot(...v);
  if (lu < 20 || lv < 20) return { error: '두 곳이 너무 가까워요. 20미터 넘게 떨어진 곳에서 해 주세요.' }; const scale = lv / lu; if (scale < .55 || scale > 1.8) return { error: '도면과 실제 거리가 많이 달라요. 자리를 다시 확인해 주세요.' };
  const co = (u[0] * v[0] + u[1] * v[1]) / (lu * lu), si = (u[0] * v[1] - u[1] * v[0]) / (lu * lu); return { to: p => { const [x, y] = xy(p), dx = x - ax, dy = y - ay, X = px + dx * co - dy * si, Y = py + dx * si + dy * co; return { lat: a.plan.lat + Y / k, lng: a.plan.lng + X / (k * c) }; } };
}
