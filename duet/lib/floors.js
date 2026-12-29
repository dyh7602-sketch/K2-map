// 층별 3D: 층마다 도면을 한 장씩 띄워 쌓고, 근무자와 지나온 길을 함께 그린다
/** 도면 위 한 점(미터, 높이 z)을 화면 자리로. 나란히 투영이라 도면 그림도 같은 식으로 눕힐 수 있다 */
export function camera({ W, H, wide, tall, count, yaw = -.55, tilt = .95 }) {
  const c = Math.cos(yaw), s = Math.sin(yaw), st = Math.sin(tilt), ct = Math.cos(tilt), gap = Math.max(wide, tall) * .62, spanX = Math.abs(wide * c) + Math.abs(tall * s), spanY = (Math.abs(wide * s) + Math.abs(tall * c)) * st + (count - 1) * gap * ct;
  const k = Math.min(W * .86 / spanX, H * .8 / spanY), mid = (count - 1) * gap / 2;
  return { k, gap, at: (x, y, z = 0) => [W / 2 + (x * c - y * s) * k, H / 2 - ((x * s + y * c) * st + (z - mid) * ct) * k],
    /** 그림 한 장을 그 높이에 눕히는 변환 */
    lay: (z, iw, ih) => { const ux = wide / iw, uy = tall / ih, o = [W / 2 + (-wide / 2 * c - tall / 2 * s) * k, H / 2 - ((-wide / 2 * s + tall / 2 * c) * st + (z - mid) * ct) * k]; return [ux * c * k, -ux * s * st * k, uy * s * k, uy * c * st * k, o[0], o[1]]; } };
}
/** 지나온 길을 층이 바뀌는 곳에서 나눈다: [{ f, line }], 오르내린 자리는 jumps */
export function splitTrail(points, f0 = 1) { const runs = [], jumps = []; for (const p of points) { const f = p.f ?? f0, last = runs.at(-1); if (!last || last.f !== f) { if (last) jumps.push([{ ...last.line.at(-1), f: last.f }, { ...p, f }]); runs.push({ f, line: [p] }); } else last.line.push(p); } return { runs, jumps }; }
const mask = plan => plan.mask ??= (() => { const g = plan.grid, c = Object.assign(document.createElement('canvas'), { width: g.cols, height: g.rows }), x = c.getContext('2d'), d = x.createImageData(g.cols, g.rows); for (let i = 0; i < g.wall.length; i++) if (g.wall[i]) d.data.set([64, 84, 128, 255], i * 4); x.putImageData(d, 0, 0); return c; })();
/** floors: [{ f, name, img, plan }] 아래층부터. people: [{ name, x, y, f, color, hot, on, trail: [{ x, y, f }] }]. 이름표 자리를 돌려준다 */
export function drawStack(x, { W, H, wide, tall, floors, posts = [], people = [], yaw, tilt, f0 = 1 }) {
  const cam = camera({ W, H, wide, tall, count: floors.length, yaw, tilt }), z = f => Math.max(0, floors.findIndex(v => v.f === f)) * cam.gap, hits = [], seen = f => floors.some(v => v.f === f), up = x.getTransform();
  const poly = (pts, color, width, dash = []) => { x.strokeStyle = color; x.lineWidth = width; x.setLineDash(dash); x.lineJoin = x.lineCap = 'round'; x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.stroke(); x.setLineDash([]); };
  const tag = (t, [a, b], bg, fg, size = 13) => { x.font = `800 ${size}px sans-serif`; const w = x.measureText(t).width + 14, h = size + 9; x.fillStyle = bg; x.beginPath(); x.roundRect(a - w / 2, b - h / 2, w, h, h / 2); x.fill(); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, a, b + 1); return [a - w / 2, b - h / 2, w, h]; };
  x.clearRect(0, 0, W, H);
  for (const v of floors) {
    const h = z(v.f), edge = [[-wide / 2, tall / 2], [wide / 2, tall / 2], [wide / 2, -tall / 2], [-wide / 2, -tall / 2]].map(([a, b]) => cam.at(a, b, h)); x.fillStyle = '#0b1a3d22'; x.beginPath(); edge.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b + 10)); x.fill();
    if (v.img?.naturalWidth) { x.save(); x.transform(...cam.lay(h, v.img.naturalWidth, v.img.naturalHeight)); x.globalAlpha = .94; x.drawImage(v.img, 0, 0); x.restore(); } else { x.fillStyle = '#fff'; x.beginPath(); edge.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p)); x.fill(); }
    if (v.plan?.grid?.dark < .5) { const m = mask(v.plan), high = cam.gap * .1; x.imageSmoothingEnabled = false; for (let i = 1; i <= 9; i++) { x.save(); x.transform(...cam.lay(h + high * i / 9, m.width, m.height)); x.globalAlpha = i === 9 ? .95 : .55; x.drawImage(m, 0, 0); x.restore(); } x.imageSmoothingEnabled = true; } // 벽을 얇게 여러 장 쌓아 세운다
    const near = edge.reduce((a, p) => p[0] > a[0] ? p : a); tag(v.name, [Math.min(W - 30, near[0] - 6), near[1] - 16], '#10204a', '#fff', 14);
    for (const p of posts) if (p.f === v.f) { const q = cam.at(p.x, p.y, h); x.fillStyle = '#fff'; x.strokeStyle = '#3b4256'; x.lineWidth = 2.5; x.beginPath(); x.arc(...q, 4, 0, 7); x.fill(); x.stroke(); x.font = '700 11px sans-serif'; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = '#fff'; x.strokeText(p.name, q[0], q[1] + 14); x.fillStyle = '#3b4256'; x.fillText(p.name, q[0], q[1] + 14); }
    for (const w of people) for (const r of splitTrail(w.trail, f0).runs) if (r.f === v.f && r.line.length > 1) poly(r.line.map(p => cam.at(p.x, p.y, h + 1)), w.color, 4);
  }
  for (const w of people) for (const [a, b] of splitTrail(w.trail, f0).jumps) if (seen(a.f) && seen(b.f)) poly([cam.at(a.x, a.y, z(a.f)), cam.at(b.x, b.y, z(b.f))], w.color, 3, [6, 6]); // 층을 오르내린 자리
  for (const w of people) if (seen(w.f)) { const q = cam.at(w.x, w.y, z(w.f)); x.fillStyle = w.color; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(...q, 7, 0, 7); x.fill(); x.stroke(); hits.push({ id: w.id, box: tag(w.name, [q[0], q[1] - 21], w.hot ? '#b42318' : w.color, '#fff') }); }
  x.setTransform(up); return hits;
}
