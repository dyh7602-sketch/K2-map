// 한 행사장에 든 포지션이 서로 다른 동네에 흩어져 있는지 보고, 도면을 진짜 건물에 맞춰 돌린다
import { distance } from './geo.js';
/** 이보다 멀면 다른 곳으로 본다(미터) */ export const FAR = 1500;
/** 가까운 것끼리 묶는다. 많은 묶음이 앞 */
export function clusters(points, gap = FAR) { const left = points.filter(p => p.lat != null), out = []; while (left.length) { const g = [left.shift()]; for (let i = 0; i < g.length; i++) for (let j = left.length - 1; j >= 0; j--) if (distance(g[i], left[j]) <= gap) g.push(...left.splice(j, 1)); out.push(g); } return out.sort((a, b) => b.length - a.length); }
export const middle = l => { const m = k => (Math.min(...l.map(p => p[k])) + Math.max(...l.map(p => p[k]))) / 2; return { lat: m('lat'), lng: m('lng') }; };
/** 여기에 찍으면 이 행사장에서 너무 먼가 → 미터 | 0 */
export function farFrom(site, posts, p) { const all = [...posts.filter(q => q.lat != null), ...(site.center ? [site.center] : [])]; if (!posts.some(q => q.lat != null)) return 0; const d = Math.min(...all.map(q => distance(q, p))); return d > FAR ? d : 0; }
/** 행사장을 열 때 볼 곳과, 거기서 멀리 떨어진 묶음들 */
export function homeOf(site, posts) { const g = clusters(posts); if (!g.length) return { center: site.center ?? null, away: [] }; const near = site.center && g.find(l => l.some(p => distance(p, site.center) <= FAR)), home = near ?? g[0]; return { center: near ? site.center : middle(home), away: g.filter(l => l !== home) }; }
// ---- 건물 윤곽(점들의 고리)에서 벽이 뻗은 방향 ----
const xy = (o, p) => [(p[0] - o.lng) * 111195 * Math.cos(o.lat * Math.PI / 180), (p[1] - o.lat) * 111195];
/** rings: [[lng, lat], …]의 목록, at: 행사장 자리 → { turn(도, 반시계), center, wide, tall } | null */
export function boxOf(rings, at, reach = 260) {
  const near = rings.map(r => r.map(p => xy(at, p))).filter(r => r.length > 3 && r.some(([x, y]) => Math.hypot(x, y) < reach)); if (!near.length) return null;
  const area = r => Math.abs(r.reduce((s, [x, y], i) => { const [a, b] = r[(i + 1) % r.length]; return s + x * b - a * y; }, 0) / 2), inside = r => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > 0) !== (r[j][1] > 0) && 0 < (r[j][0] - r[i][0]) * -r[i][1] / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
  const hold = near.filter(inside).sort((a, b) => area(b) - area(a))[0], big = hold && area(hold) > 900 ? hold : near.sort((a, b) => area(b) - area(a))[0]; if (area(big) < 900) return null;
  const bins = Array(90).fill(0); for (let i = 0; i < big.length; i++) { const [a, b] = big[i], [c, d] = big[(i + 1) % big.length], len = Math.hypot(c - a, d - b); if (len < 4) continue; const t = ((Math.atan2(d - b, c - a) * 180 / Math.PI) % 90 + 90) % 90; for (let k = -2; k <= 2; k++) bins[(Math.round(t) + k + 90) % 90] += len * (3 - Math.abs(k)); }
  let turn = bins.indexOf(Math.max(...bins)); const size = deg => { const a = -deg * Math.PI / 180, q = big.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]), X = q.map(p => p[0]), Y = q.map(p => p[1]), w = Math.max(...X) - Math.min(...X), h = Math.max(...Y) - Math.min(...Y), cx = (Math.max(...X) + Math.min(...X)) / 2, cy = (Math.max(...Y) + Math.min(...Y)) / 2, b = deg * Math.PI / 180, ex = cx * Math.cos(b) - cy * Math.sin(b), ey = cx * Math.sin(b) + cy * Math.cos(b); return { wide: w, tall: h, center: { lat: at.lat + ey / 111195, lng: at.lng + ex / (111195 * Math.cos(at.lat * Math.PI / 180)) } }; };
  if (turn > 45) turn -= 90; return { turn, ...size(turn) };
}
/** 도면(wide × tall 미터)을 건물에 놓는 법. 건물 크기가 비슷하면 가운데도 맞춘다 */
export function layOn(plan, at, box) { if (!box) return { ...at, wide: plan.wide, turn: 0, op: .8, sure: false }; const flip = (plan.wide > plan.tall) !== (box.wide > box.tall) && Math.abs(Math.log(box.wide / box.tall)) > .15 && Math.abs(Math.log(plan.wide / plan.tall)) > .15, [w, t] = flip ? [box.tall, box.wide] : [box.wide, box.tall], like = plan.wide / w > .55 && plan.wide / w < 1.7 && plan.tall / t > .5 && plan.tall / t < 1.9; return { ...(like ? box.center : { lat: at.lat, lng: at.lng }), wide: plan.wide, turn: ((box.turn + (flip ? 90 : 0)) % 360 + 360) % 360, op: .8, sure: like }; }
/** 도면 속 자리(가운데에서 x 오른쪽, y 위쪽 미터) → 지도 자리 */
export function onLay(lay, x, y) { const a = lay.turn * Math.PI / 180, u = x * Math.cos(a) - y * Math.sin(a), v = x * Math.sin(a) + y * Math.cos(a); return { lat: lay.lat + v / 111195, lng: lay.lng + u / (111195 * Math.cos(lay.lat * Math.PI / 180)) }; }
/** 도면을 찾아 달라는 말인가 → 찾을 곳 이름 | null */
export function planWanted(t) { const s = t.replace(/[.?!~“”"]/g, ' ').trim(); if (!/(도면|약도|배치도|평면도|안내도)/.test(s) || !/(찾|보여|열어|가져|띄워|깔아|겹쳐|포개|올려|맞춰|불러|줘|주세요|만들|넣어|있어|있나)/.test(s) || /(파일|사진)|내가\s*(올린|그린)|합쳐|합치|등록해|빼|지워|삭제/.test(s)) return null; return s.replace(/^(?:온이야?|오니야?)\s*/, '').replace(/(을|를|의|에|좀|이|가)?\s*(도면|약도|배치도|평면도|안내도)[\s\S]*$/, '').replace(/(내\s*위치|지금\s*(내\s*)?위치|여기|지도\s*(위)?)(에|에다가?|랑|와|하고)?\s*/g, ' ').replace(/\s+/g, ' ').trim().replace(/\s*(?:다\s*)?(?:같이|함께|하나로)?\s*(?:합친|합한|이은|붙인|연결한|연결된|이어진)\s*(?:거|것|걸)?$/, '').trim(); }

/** 행사장 테두리 안인가: 포지션이 있는 네모에서 120m 넓힌 곳. 포지션이 없으면 가운데에서 300m. 들락날락하며 바뀌지 않게, 나올 때는 40m 더 나가야 나간 것이다 */
export function inVenue(site, posts, p, was = false) { const l = homeIn(site, posts), more = was ? 40 : 0; if (!l.length) return !site.center || distance(site.center, p) <= 300 + more; const up = (120 + more) / 111195, side = up / Math.cos(p.lat * Math.PI / 180), a = l.map(q => q.lat), b = l.map(q => q.lng); return p.lat >= Math.min(...a) - up && p.lat <= Math.max(...a) + up && p.lng >= Math.min(...b) - side && p.lng <= Math.max(...b) + side; }
const homeIn = (site, posts) => { const far = new Set(homeOf(site, posts).away.flat()); return posts.filter(q => q.lat != null && !far.has(q)); };
/** onLay의 거꾸로: 지도의 자리 → 도면 위의 자리(미터) */
export function offLay(lay, p) { const a = lay.turn * Math.PI / 180, u = (p.lng - lay.lng) * 111195 * Math.cos(lay.lat * Math.PI / 180), v = (p.lat - lay.lat) * 111195; return { x: u * Math.cos(a) + v * Math.sin(a), y: -u * Math.sin(a) + v * Math.cos(a) }; }
