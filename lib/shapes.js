// 도구 상자로 지도에 그리는 모양: 가운데 자리, 가로·세로(미터), 돌린 각도로 적어 둔다. 자유 모양은 점(미터)으로 적는다
const DEG = Math.PI / 180, LAT = 111195;
export const KINDS = [['rect', '네모'], ['oval', '동그라미'], ['tri', '세모'], ['dia', '마름모'], ['hexa', '육각형'], ['star', '별'], ['arrow', '화살표'], ['line', '선'], ['text', '글자'], ['poly', '점 찍어 그리기']];
export const COLORS = ['#1d4ed8', '#b42318', '#0b7a4b', '#b45309', '#6d28d9', '#131722'], MAX = 60, FENCE = '#e11d48';
export const isOpen = s => s.type === 'line', noFill = s => ['line', 'text'].includes(s.type);
/** 가운데에서 (동쪽 x, 북쪽 y) 미터 떨어진 자리 */
export const away = (o, x, y) => ({ lat: o.lat + y / LAT, lng: o.lng + x / (LAT * Math.cos(o.lat * DEG)) });
export const local = (o, p) => [(p.lng - o.lng) * LAT * Math.cos(o.lat * DEG), (p.lat - o.lat) * LAT];
/** 모양을 돌리기 전의 좌표로 */
export const unturn = (s, p) => { const [x, y] = local(s, p), a = (s.turn ?? 0) * DEG; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
const wheel = (n, r = () => 1, from = 90) => Array.from({ length: n }, (_, i) => { const a = (from - i * 360 / n) * DEG; return [Math.cos(a) * r(i) / 2, Math.sin(a) * r(i) / 2]; });
/** 가로 1, 세로 1 칸 안에 그린 모양 */
const UNIT = { rect: [[-.5, .5], [.5, .5], [.5, -.5], [-.5, -.5]], oval: wheel(48), tri: [[0, .5], [.5, -.5], [-.5, -.5]], dia: [[0, .5], [.5, 0], [0, -.5], [-.5, 0]], hexa: [[-.25, .5], [.25, .5], [.5, 0], [.25, -.5], [-.25, -.5], [-.5, 0]], star: wheel(10, i => i % 2 ? .42 : 1), arrow: [[-.5, .2], [.12, .2], [.12, .5], [.5, 0], [.12, -.5], [.12, -.2], [-.5, -.2]], line: [[-.5, 0], [.5, 0]], text: [[-.5, .5], [.5, .5], [.5, -.5], [-.5, -.5]] };
/** 모양의 꼭짓점(위도·경도). 시계 방향으로 turn도 돌린다 */
export function points(s) { const a = (s.turn ?? 0) * DEG, c = Math.cos(a), n = Math.sin(a), l = s.type === 'poly' ? s.pts : (UNIT[s.type] ?? UNIT.rect).map(([x, y]) => [x * s.w, y * s.h]); return l.map(([x, y]) => away(s, x * c + y * n, y * c - x * n)); }
/** 꼭짓점들로 자유 모양을 만든다 */
export function polyFrom(list, more = {}) { const lat = (Math.min(...list.map(p => p.lat)) + Math.max(...list.map(p => p.lat))) / 2, lng = (Math.min(...list.map(p => p.lng)) + Math.max(...list.map(p => p.lng))) / 2, o = { lat, lng }, pts = list.map(p => local(o, p).map(v => Math.round(v * 10) / 10)); return { ...more, type: 'poly', ...o, turn: 0, pts, w: Math.max(...pts.map(p => p[0])) * 2, h: Math.max(...pts.map(p => p[1])) * 2 }; }
/** 모양 바꾸기 */
export function morph(s, type) { if (type === s.type) return s; if (type === 'poly') return polyFrom(s.type === 'oval' ? points(s).filter((_, i) => i % 4 === 0) : points(s), s); const { pts, ...o } = s; return { ...o, type, w: Math.max(2, s.w), h: Math.max(2, s.h) }; }
export function grow(s, k) { const f = v => Math.max(1, Math.min(20000, v * k)); return { ...s, w: f(s.w), h: f(s.h), ...(s.pts && { pts: s.pts.map(p => p.map(v => v * k)) }) }; }
/** 모서리를 끌어 크기 바꾸기. 맞은편 모서리는 그대로 둔다. sx, sy: 끄는 모서리(-1, 0, 1) */
export function resize(s, sx, sy, p) {
  const [x, y] = unturn(s, p), a = (s.turn ?? 0) * DEG, fx = -sx * s.w / 2, fy = -sy * s.h / 2, w = sx ? Math.max(1, (x - fx) * sx) : s.w, hh = sy ? Math.max(1, (y - fy) * sy) : s.h, mx = sx ? fx + sx * w / 2 : 0, my = sy ? fy + sy * hh / 2 : 0; return { ...s, ...away(s, mx * Math.cos(a) + my * Math.sin(a), my * Math.cos(a) - mx * Math.sin(a)), w, h: hh };
}
/** 모양 안에 있는가 */
export function inside(s, p) { const [x, y] = local(s, p), l = points(s).map(q => local(s, q)); let hit = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < (l[j][0] - l[i][0]) * (y - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) hit = !hit; return hit; }
/** 테두리까지 몇 미터 */
export function edgeFar(s, p) { const [x, y] = local(s, p), l = points(s).map(q => local(s, q)); let best = Infinity; for (let i = 0; i < l.length; i++) { const [ax, ay] = l[i], [bx, by] = l[(i + 1) % l.length], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t)); } return best; }
/** 지도에 그릴 것 */
export function features(list) {
  return list.flatMap(s => { const l = points(s).map(p => [p.lng, p.lat]), props = { id: s.id, name: s.fence ? s.name || '지오펜스' : s.name || '', color: s.fence ? FENCE : s.color ?? COLORS[0], fence: !!s.fence }, line = { type: 'Feature', properties: { ...props, part: 'line' }, geometry: { type: 'LineString', coordinates: isOpen(s) ? l : [...l, l[0]] } }, top = s.fence ? l.reduce((a, b) => b[1] > a[1] ? b : a) : [s.lng, s.lat];
    return [...(noFill(s) ? [] : [{ type: 'Feature', properties: { ...props, part: 'fill' }, geometry: { type: 'Polygon', coordinates: [[...l, l[0]]] } }]), ...(s.type === 'text' ? [] : [line]), ...(props.name ? [{ type: 'Feature', properties: { ...props, part: 'name' }, geometry: { type: 'Point', coordinates: top } }] : [])]; });
}
/** 누른 자리의 모양. 위에 그린 것부터 */
export const hit = (list, p, near) => list.findLast(s => !noFill(s) && !s.fence && inside(s, p)) ?? list.findLast(s => (s.type === 'line' ? lineFar(s, p) : edgeFar(s, p)) < near || s.type === 'text' && inside(s, p));
const lineFar = (s, p) => { const [x, y] = unturn(s, p), t = Math.max(-s.w / 2, Math.min(s.w / 2, x)); return Math.hypot(x - t, y); };
/** 지오펜스: 안에 있던 사람이 선 밖으로 나갔는지. 위치가 흔들려도 헛알림이 없게 선에서 10m 넘게, 8초 넘게 벗어나야 알린다 */
export function fenceWatch({ out = 10, hold = 8000 } = {}) {
  const of = new Map(); return { clear(id) { id ? of.delete(id) : of.clear(); }, isOut: id => !!of.get(id)?.out,
    /** 'left'(막 나감) | 'back'(막 돌아옴) | null */
    go(id, pos, fences, t) { if (!fences.length || !pos) { of.delete(id); return null; } const sig = fences.map(f => `${f.id}${f.lat}${f.w}${f.turn ?? 0}${f.type}${f.pts?.length ?? ''}`).join(), v = of.get(id)?.sig === sig ? of.get(id) : { sig, in: false, out: false, since: 0 }; of.set(id, v); if (fences.some(f => inside(f, pos))) { const back = v.out; v.in = true; v.out = false; v.since = 0; return back ? 'back' : null; } if (!v.in || v.out) return null; if (Math.min(...fences.map(f => edgeFar(f, pos))) < out) { v.since = 0; return null; } v.since ||= t; if (t - v.since < hold) return null; v.out = true; return 'left'; } };
}
