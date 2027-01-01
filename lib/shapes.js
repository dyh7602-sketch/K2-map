// 도구 상자로 지도에 그리는 모양: 가운데 자리, 가로·세로(미터), 돌린 각도로 적어 둔다. 자유 모양은 점(미터)으로 적는다
const DEG = Math.PI / 180, LAT = 111195;
export const KINDS = [['pen', '직접 그리기'], ['rect', '네모'], ['oval', '동그라미'], ['tri', '세모'], ['dia', '마름모'], ['hexa', '육각형'], ['star', '별'], ['arrow', '화살표'], ['line', '선'], ['text', '글쓰기'], ['poly', '점 찍어 그리기']];
export const COLORS = ['#1d4ed8', '#b42318', '#0b7a4b', '#b45309', '#6d28d9', '#131722', '#facc15', '#f97316', '#84cc16', '#0ea5e9', '#ec4899', '#ffffff', '#6b7280', '#cbd5e1'], COLORNAME = ['파랑', '빨강', '초록', '갈색', '보라', '검정', '노랑', '주황', '연두', '하늘', '분홍', '하양', '회색', '연한 회색'], /** 밝은 색: 글씨 테두리를 흰색 대신 검은색으로 해야 보인다 */ LIGHT = ['#facc15', '#84cc16', '#ffffff', '#cbd5e1'], MAX = 80, FENCE = '#e11d48';
export const isOpen = s => ['line', 'pen'].includes(s.type), noFill = s => ['line', 'text', 'pen'].includes(s.type), hasPts = s => ['poly', 'pen'].includes(s.type);
/** 직접 그린 것은 여러 획(n: 획마다 점의 수)이 한 모양이다 */ const split = (s, l) => { if (s.type !== 'pen') return [l]; let i = 0; return (s.n ?? [l.length]).map(k => l.slice(i, i += k)); };
/** 가운데에서 (동쪽 x, 북쪽 y) 미터 떨어진 자리 */
export const away = (o, x, y) => ({ lat: o.lat + y / LAT, lng: o.lng + x / (LAT * Math.cos(o.lat * DEG)) });
export const local = (o, p) => [(p.lng - o.lng) * LAT * Math.cos(o.lat * DEG), (p.lat - o.lat) * LAT];
/** 모양을 돌리기 전의 좌표로 */
export const unturn = (s, p) => { const [x, y] = local(s, p), a = (s.turn ?? 0) * DEG; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
const wheel = (n, r = () => 1, from = 90) => Array.from({ length: n }, (_, i) => { const a = (from - i * 360 / n) * DEG; return [Math.cos(a) * r(i) / 2, Math.sin(a) * r(i) / 2]; });
/** 가로 1, 세로 1 칸 안에 그린 모양 */
const UNIT = { rect: [[-.5, .5], [.5, .5], [.5, -.5], [-.5, -.5]], oval: wheel(48), tri: [[0, .5], [.5, -.5], [-.5, -.5]], dia: [[0, .5], [.5, 0], [0, -.5], [-.5, 0]], hexa: [[-.25, .5], [.25, .5], [.5, 0], [.25, -.5], [-.25, -.5], [-.5, 0]], star: wheel(10, i => i % 2 ? .42 : 1), arrow: [[-.5, .2], [.12, .2], [.12, .5], [.5, 0], [.12, -.5], [.12, -.2], [-.5, -.2]], line: [[-.5, 0], [.5, 0]], text: [[-.5, .5], [.5, .5], [.5, -.5], [-.5, -.5]] };
/** 모양의 꼭짓점(위도·경도). 시계 방향으로 turn도 돌린다 */
export function points(s) { const a = (s.turn ?? 0) * DEG, c = Math.cos(a), n = Math.sin(a), l = hasPts(s) ? s.pts : (UNIT[s.type] ?? UNIT.rect).map(([x, y]) => [x * s.w, y * s.h]); return l.map(([x, y]) => away(s, x * c + y * n, y * c - x * n)); }
/* 지우개로 지운 자리(cut): 모양의 가로·세로를 1로 본 자리라 옮기고 돌리고 키워도 따라간다. r은 지우개 반지름 */
const dims = s => s.type === 'line' ? [s.w, s.w] : [s.w || 1, s.h || 1], big = s => { const [w, h] = dims(s); return Math.sqrt(w * h); };
export const cutAt = (s, p) => { const [x, y] = unturn(s, p), [w, h] = dims(s); return [+(x / w).toFixed(4), +(y / h).toFixed(4)]; }, cutR = (s, r) => +(r / big(s)).toFixed(4);
const strokes = s => { const [w, h] = dims(s), k = big(s); return (s.cut ?? []).map(c => ({ r: c.r * k, p: c.p.map(([u, v]) => [u * w, v * h]) })); };
const segFar = (x, y, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
/** 지우개 자국까지의 거리. 0보다 작으면 지워진 자리 */
const cutFar = (l, x, y) => { let d = Infinity; for (const c of l) for (let i = 0; i < c.p.length; i++) d = Math.min(d, segFar(x, y, c.p[i], c.p[i + 1] ?? c.p[i]) - c.r); return d; };
export const erased = (s, p) => !!s.cut?.length && cutFar(strokes(s), ...unturn(s, p)) < 0;
const flat = s => hasPts(s) ? s.pts : (UNIT[s.type] ?? UNIT.rect).map(([x, y]) => [x * s.w, y * s.h]);
/** 선에서 지워지지 않은 토막들 */
const pieces = s => split(s, flat(s)).flatMap(l => run1(s, l));
function run1(s, l) {
  const path = isOpen(s) ? l : [...l, l[0]], cut = strokes(s), len = path.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0), step = Math.max(len / 500, .05), out = []; let run = null, last = null; const ok = q => cutFar(cut, ...q) >= 0;
  const edge = (a, b) => { for (let i = 0; i < 8; i++) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (ok(m) === ok(a)) a = m; else b = m; } return a; };
  const see = (q, corner) => { const on = ok(q); if (last && on !== last.on) { const m = edge(last.q, q); if (on) run = [m]; else { run.push(m); out.push(run); run = null; } } if (on) { run ??= []; if (corner) run.push(q); } last = { q, on }; };
  for (let i = 0; i < path.length; i++) { see(path[i], true); const b = path[i + 1]; if (!b) break; const a = path[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step); for (let k = 1; k < n; k++) see([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], false); } if (run) out.push(run);
  return out.filter(r => r.length > 1);
}
/** 남은 면: 모양까지의 거리와 지우개까지의 거리를 촘촘한 칸에 적고 0인 선을 따라간다. 지우는 동안에는 새로 지운 곳만 더 센다 */
const fields = new Map(), CELLS = 80;
function left(s) {
  const l = flat(s), sig = JSON.stringify([s.type, s.w, s.h, s.pts]), cut = strokes(s); let f = fields.get(s.id); const pre = f && f.sig === sig && f.done.length <= cut.length && f.done.every((n, i) => n <= cut[i].p.length && f.first[i] === String(s.cut[i].p[0]) + s.cut[i].r);
  if (!pre) { const x0 = Math.min(...l.map(p => p[0])), x1 = Math.max(...l.map(p => p[0])), y0 = Math.min(...l.map(p => p[1])), y1 = Math.max(...l.map(p => p[1])), g = Math.max(x1 - x0, y1 - y0, .5) / CELLS, nx = Math.ceil((x1 - x0) / g) + 3, ny = Math.ceil((y1 - y0) / g) + 3, F = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = x0 + (i - 1) * g, y = y0 + (j - 1) * g; let hit = false, d = Infinity; for (let a = 0, b = l.length - 1; a < l.length; b = a++) { if (l[a][1] > y !== l[b][1] > y && x < (l[b][0] - l[a][0]) * (y - l[a][1]) / (l[b][1] - l[a][1]) + l[a][0]) hit = !hit; d = Math.min(d, segFar(x, y, l[a], l[b])); } F[j * nx + i] = hit ? Math.max(d, 1e-4) : -Math.max(d, 1e-4); } f = { sig, F, nx, ny, g, x0: x0 - g, y0: y0 - g, done: [], first: [] }; fields.set(s.id, f); if (fields.size > 40) fields.delete(fields.keys().next().value); }
  const { F, nx, ny, g } = f; for (const [k, c] of cut.entries()) { for (let i = Math.max(0, (f.done[k] ?? 0) - 1); i < c.p.length; i++) { if (i < (f.done[k] ?? 0) - 1) continue; const a = c.p[Math.max(0, i - 1)], b = c.p[i], pad = c.r + 2 * g, lo = (v, o) => Math.max(0, Math.floor((v - pad - o) / g)), hi = (v, o, n) => Math.min(n - 1, Math.ceil((v + pad - o) / g)); for (let y = lo(Math.min(a[1], b[1]), f.y0); y <= hi(Math.max(a[1], b[1]), f.y0, ny); y++) for (let x = lo(Math.min(a[0], b[0]), f.x0); x <= hi(Math.max(a[0], b[0]), f.x0, nx); x++) { const d = segFar(f.x0 + x * g, f.y0 + y * g, a, b) - c.r; if (d < F[y * nx + x]) F[y * nx + x] = d || -1e-4; } } f.done[k] = c.p.length; f.first[k] = String(s.cut[k].p[0]) + s.cut[k].r; }
  const next = new Map(), at = new Map(), v = (i, j) => F[j * nx + i], cross = (i, j, a, b) => { const key = a < b ? a * 1e6 + b : b * 1e6 + a; if (!at.has(key)) { const [i1, j1, i2, j2] = [a % nx, Math.floor(a / nx), b % nx, Math.floor(b / nx)], t = F[a] / (F[a] - F[b]); at.set(key, [f.x0 + (i1 + (i2 - i1) * t) * g, f.y0 + (j1 + (j2 - j1) * t) * g]); } return key; };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const c = [j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i], on = c.map(q => F[q] > 0), n = on.filter(Boolean).length; if (!n || n === 4) continue; for (let k = 0; k < 4; k++) if (on[k] && !on[(k + 1) % 4]) { let m = k + 1; while (!(!on[m % 4] && on[(m + 1) % 4])) m++; next.set(cross(i, j, c[k], c[(k + 1) % 4]), cross(i, j, c[m % 4], c[(m + 1) % 4])); } }
  const rings = []; while (next.size) { const [from] = next.keys(), r = []; let k = from; while (next.has(k)) { const q = at.get(k); r.push(q); const to = next.get(k); next.delete(k); k = to; } if (r.length > 2) rings.push(r); }
  const size = r => r.reduce((n, p, i) => { const q = r[(i + 1) % r.length]; return n + p[0] * q[1] - q[0] * p[1]; }, 0) / 2, within = (r, [x, y]) => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit; return hit; };
  const outer = rings.filter(r => size(r) > g * g / 2).map(r => [r]); for (const r of rings) if (size(r) < 0) outer.filter(o => within(o[0], r[0])).sort((a, b) => size(a[0]) - size(b[0]))[0]?.push(r); return outer;
}
/** 다 지워서 남은 것이 없는가 */
export const gone = s => !!s.cut?.length && (isOpen(s) || !left(s).length) && !pieces(s).length;
/** 모양의 틀이 바뀌어도 지운 자리는 땅에서 그대로 */
const recut = (old, s) => { if (!old.cut?.length || !old.w) return s; const [w, h] = dims(old), a = (old.turn ?? 0) * DEG, c = Math.cos(a), n = Math.sin(a), k = big(old) / big(s); return { ...s, cut: old.cut.map(q => ({ r: +(q.r * k).toFixed(4), p: q.p.map(([u, v]) => cutAt(s, away(old, u * w * c + v * h * n, v * h * c - u * w * n))) })) }; };
/** 꼭짓점들로 자유 모양을 만든다 */
export function polyFrom(list, more = {}) { const lat = (Math.min(...list.map(p => p.lat)) + Math.max(...list.map(p => p.lat))) / 2, lng = (Math.min(...list.map(p => p.lng)) + Math.max(...list.map(p => p.lng))) / 2, o = { lat, lng }, pts = list.map(p => local(o, p).map(v => Math.round(v * 10) / 10)); return recut(more, { ...more, type: 'poly', ...o, turn: 0, pts, w: Math.max(...pts.map(p => p[0])) * 2, h: Math.max(...pts.map(p => p[1])) * 2 }); }
/** 모양 바꾸기 */
export function morph(s, type) { if (type === s.type) return s; if (type === 'poly') return polyFrom(s.type === 'oval' ? points(s).filter((_, i) => i % 4 === 0) : points(s), s); const { pts, ...o } = s; return { ...o, type, w: Math.max(2, s.w), h: Math.max(2, s.h) }; }
export function grow(s, k) { const f = v => Math.max(1, Math.min(20000, v * k)); return { ...s, w: f(s.w), h: f(s.h), ...(s.pts && { pts: s.pts.map(p => p.map(v => v * k)) }) }; }
/** 모서리를 끌어 크기 바꾸기. 맞은편 모서리는 그대로 둔다. sx, sy: 끄는 모서리(-1, 0, 1) */
export function resize(s, sx, sy, p) {
  const [x, y] = unturn(s, p), a = (s.turn ?? 0) * DEG, fx = -sx * s.w / 2, fy = -sy * s.h / 2, w = sx ? Math.max(1, (x - fx) * sx) : s.w, hh = sy ? Math.max(1, (y - fy) * sy) : s.h, mx = sx ? fx + sx * w / 2 : 0, my = sy ? fy + sy * hh / 2 : 0; const kx = w / s.w, ky = hh / s.h; return { ...s, ...(s.pts && { pts: s.pts.map(([u, v]) => [+(u * kx).toFixed(1), +(v * ky).toFixed(1)]) }), ...away(s, mx * Math.cos(a) + my * Math.sin(a), my * Math.cos(a) - mx * Math.sin(a)), w, h: hh };
}
/** 모양 안에 있는가 */
export function inside(s, p) { const [x, y] = local(s, p), l = points(s).map(q => local(s, q)); let hit = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < (l[j][0] - l[i][0]) * (y - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) hit = !hit; return hit; }
/** 테두리까지 몇 미터 */
export function edgeFar(s, p) { const [x, y] = local(s, p), l = points(s).map(q => local(s, q)); let best = Infinity; for (let i = 0; i < l.length; i++) { const [ax, ay] = l[i], [bx, by] = l[(i + 1) % l.length], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t)); } return best; }
/** 지도에 그릴 것. 안 바뀐 모양은 다시 셈하지 않는다 */
const drawn = new WeakMap();
export const features = list => list.flatMap(s => { let f = drawn.get(s); if (!f) drawn.set(s, f = one(s)); return f; });
function one(s) {
  const a = (s.turn ?? 0) * DEG, c = Math.cos(a), n = Math.sin(a), blink = s.bl ? { bl: 1 } : {}, world = ([x, y]) => { const p = away(s, x * c + y * n, y * c - x * n); return [p.lng, p.lat]; }, l = flat(s).map(world), cut = !!s.cut?.length, props = { ...blink, /* 선과 펜은 도형 테두리보다 조금 굵게 */ ...(['line', 'pen'].includes(s.type) && { wd: 1 }), ...(!s.fence && LIGHT.includes(s.color) && { lt: 1 }), id: s.id, name: s.fence ? s.name || '지오펜스' : cut && !s.nx && !s.ny && erased(s, s) ? '' : s.name || '', color: s.fence ? FENCE : s.color ?? COLORS[0], fence: !!s.fence, /* 농도: 면이 있으면 면만, 선과 펜은 줄 */ ...(s.op != null && !s.fence && (noFill(s) ? { lop: s.op } : { op: s.op, /* 아주 흐리게 하면 테두리도 흐려지지만, 색이 다 없어져도 줄은 흐릿하게 남는다 (사용자 말, 2027-01-01) */ ...(s.op < .26 && { lop: +(.4 + .6 * s.op / .26).toFixed(2) }) })) }, top = s.fence ? l.reduce((p, q) => q[1] > p[1] ? q : p) : (q => [q.lng, q.lat])(nameSpot(s)), put = (part, type, coordinates) => ({ type: 'Feature', properties: { ...props, part }, geometry: { type, coordinates } }), out = [];
  if (!noFill(s)) { if (!cut) out.push(put('fill', 'Polygon', [[...l, l[0]]])); else { const m = left(s).map(p => p.map(r => { const w = r.map(world); return [...w, w[0]]; })); if (m.length) out.push(put('fill', 'MultiPolygon', m)); } }
  if (s.type !== 'text') { if (s.type === 'pen' && !cut) out.push(put('line', 'MultiLineString', split(s, l).filter(r => r.length > 1))); else if (!cut) out.push(put('line', 'LineString', isOpen(s) ? l : [...l, l[0]])); else { const m = pieces(s).map(r => r.map(world)); if (m.length) out.push(put('line', 'MultiLineString', m)); } }
  /* 새 방식의 글은 textart.js가 그림으로 그린다 */ if (props.name && !(s.type === 'text' && s.big)) out.push(put('name', 'Point', top)); /* 근무자가 그린 것: 왼쪽 위에 그린 사람 이름을 얇고 작게 (사용자 말, 2027-01-01) */ if (s.by) { props.by = s.by; out.push(put('by', 'Point', [Math.min(...l.map(q => q[0])), Math.max(...l.map(q => q[1]))])); } return out;
}
/** 누른 자리의 모양. 위에 그린 것부터 */
export const hit = (list, p, near) => list.findLast(s => onText(s, p, near)) ?? list.findLast(s => !noFill(s) && !s.fence && inside(s, p) && !erased(s, p)) ?? list.findLast(s => (isOpen(s) ? lineFar(s, p) : edgeFar(s, p)) < near && !erased(s, p));
/** 글: 그림보다 늘 위에 보이니 먼저 잡힌다. 작은 글도 잡히게 둘레를 조금 넉넉히 */ const onText = (s, p, near = 0) => s.type === 'text' && inside({ ...s, w: s.w + near, h: s.h + near }, p);
/** 그림 이름이 놓인 자리: 따로 옮겼으면 가운데에서 그만큼(nx, ny: 가로·세로를 1로 본 값) 떨어진 곳 */
export function nameSpot(s) { if (!s.nx && !s.ny) return { lat: s.lat, lng: s.lng }; const [w, h] = dims(s), a = (s.turn ?? 0) * DEG, x = (s.nx ?? 0) * w, y = (s.ny ?? 0) * h; return away(s, x * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - x * Math.sin(a)); }
/** 이름만 그 자리로 옮긴다 */ export const nameTo = (s, p) => { const [nx, ny] = cutAt(s, p), { nx: _, ny: __, ...o } = s; return Math.abs(nx) > 20 || Math.abs(ny) > 20 ? s : { ...o, ...((nx || ny) && { nx, ny }) }; };
const lineFar = (s, p) => { const [x, y] = unturn(s, p); let d = Infinity; for (const l of split(s, flat(s))) for (let i = 0; i < l.length; i++) d = Math.min(d, segFar(x, y, l[i], l[i + 1] ?? l[i])); return d; };
/** 손이나 펜으로 그은 획에서 없어도 되는 점을 뺀다. tol: 이만큼(m) 안의 흔들림 */
export function thin(l, tol) { if (l.length < 3) return l; const [a, b] = [l[0], l.at(-1)], q = l.map(p => local(a, p)); let far = 0, at = 0; for (let i = 1; i < l.length - 1; i++) { const d = segFar(...q[i], q[0], q.at(-1)); if (d > far) { far = d; at = i; } } return far <= tol ? [a, b] : [...thin(l.slice(0, at + 1), tol).slice(0, -1), ...thin(l.slice(at), tol)]; }
/** 획들(위도·경도) → 한 모양 */
export const penFrom = (runs, more = {}) => { const s = polyFrom(runs.flat(), more); return { ...s, type: 'pen', n: runs.map(r => r.length), w: Math.max(1, s.w), h: Math.max(1, s.h) }; };
/** a에서 b로 가는 곧은 길이 열린 울타리(선, 손으로 그은 줄)를 넘는 횟수 */
export function crossings(s, a, b) {
  const p = [0, 0], q = local(a, b), l = split(s, points(s)).map(r => r.map(v => local(a, v))), side = ([ax, ay], [bx, by], [cx, cy]) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); let n = 0;
  for (const r of l) for (let i = 1; i < r.length; i++) { const u = r[i - 1], v = r[i]; if (side(p, q, u) > 0 !== side(p, q, v) > 0 && side(u, v, p) > 0 !== side(u, v, q) > 0) n++; } return n;
}
/** 지오펜스: 안에 있던 사람이 선 밖으로 나갔는지. 위치가 흔들려도 헛알림이 없게 선에서 10m 넘게, 8초 넘게 벗어나야 알린다.
 *  둘러싼 울타리는 여러 개여도 그중 하나 안이면 된다. 선 하나짜리 울타리는 home(맡은 자리)에서 그 선을 넘어가 있으면 나간 것이다 */
export function fenceWatch({ out = 10, hold = 8000 } = {}) {
  const of = new Map(); return { clear(id) { id ? of.delete(id) : of.clear(); }, isOut: id => !!of.get(id)?.out,
    /** 'left'(막 나감) | 'back'(막 돌아옴) | null */
    go(id, pos, fences, t, home = null) {
      if (!fences.length || !pos) { of.delete(id); return null; } const sig = fences.map(f => `${f.id}${f.lat}${f.w}${f.turn ?? 0}${f.type}${f.pts?.length ?? ''}`).join(), v = of.get(id)?.sig === sig ? of.get(id) : { sig, in: false, out: false, since: 0, home: null }; of.set(id, v);
      const rings = fences.filter(f => !isOpen(f)), lines = fences.filter(isOpen), base = home ?? (v.home ??= { lat: pos.lat, lng: pos.lng }), past = lines.filter(f => crossings(f, base, pos) % 2), gone1 = rings.length > 0 && !rings.some(f => inside(f, pos));
      if (!gone1 && !past.length) { const back = v.out; v.in = true; v.out = false; v.since = 0; return back ? 'back' : null; } if (!v.in || v.out) return null;
      const far = Math.max(gone1 ? Math.min(...rings.map(f => edgeFar(f, pos))) : 0, ...past.map(f => lineFar(f, pos))); if (far < out) { v.since = 0; return null; } v.since ||= t; if (t - v.since < hold) return null; v.out = true; return 'left';
    } };
}
/** 꾹 누르거나 마우스를 올려 둔 그림: 줄 가까이(near 미터)이거나, 작은 그림(small 미터보다 작음)의 안쪽 */
export const under = (list, p, near, small) => list.findLast(s => onText(s, p)) ?? list.findLast(s => !erased(s, p) && ((isOpen(s) ? lineFar(s, p) : edgeFar(s, p)) < near || Math.max(s.w, s.h) < small && !s.fence && inside(s, p)));
/** 근무자가 보낸 그림을 믿어도 되는 모양으로 다듬는다. 이상하면 null */
export function cleanShape(q) {
  const num = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi, pair = p => Array.isArray(p) && p.length === 2 && p.every(v => num(v, -50000, 50000)); if (!q || typeof q !== 'object' || !/^s[a-z0-9]{4,20}$/.test(q.id) || !KINDS.some(k => k[0] === q.type) || !num(q.lat, -90, 90) || !num(q.lng, -180, 180) || !num(q.w, 0, 50000) || !num(q.h, 0, 50000)) return null;
  const s = { id: q.id, type: q.type, lat: q.lat, lng: q.lng, w: q.w, h: q.h, turn: num(q.turn, -720, 720) ? q.turn : 0, color: /^#[0-9a-f]{6}$/i.test(q.color) ? q.color : COLORS[0] }; if (typeof q.name === 'string' && q.name) s.name = q.name.slice(0, 40); if (num(q.f, -20, 200)) s.f = q.f; if (num(q.op, 0, 1)) s.op = q.op; if (num(q.nx, -20, 20) && num(q.ny, -20, 20)) { s.nx = q.nx; s.ny = q.ny; } if (q.bl) s.bl = 1; if (q.big) s.big = 1; if (num(q.fw, 100, 900)) s.fw = q.fw; if (/^#[0-9a-f]{6},#[0-9a-f]{6}$/i.test(q.blend ?? '')) s.blend = q.blend;
  if (hasPts(s)) { if (!Array.isArray(q.pts) || q.pts.length < 2 || q.pts.length > 4000 || !q.pts.every(pair)) return null; s.pts = q.pts; if (s.type === 'pen') { if (!Array.isArray(q.n) || !q.n.every(v => Number.isInteger(v) && v > 0) || q.n.reduce((a, v) => a + v, 0) !== q.pts.length) return null; s.n = q.n; } }
  if (Array.isArray(q.cut) && q.cut.length < 200 && q.cut.every(c => num(c?.r, 0, 100) && Array.isArray(c.p) && c.p.length && c.p.every(pair))) s.cut = q.cut.map(c => ({ r: c.r, p: c.p })); return s;
}
