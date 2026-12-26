// 근무 시작 시간, 도착 확인, 실제 걷는 속도로 어림한 도착 시간
import { distance } from './geo.js';
export const NEAR = 30, EARLY = 5; // 포지션 둘레 30미터 안이면 도착, 시작 5분 전까지 와야 한다
const pad = n => String(n).padStart(2, '0');
export const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const timeText = hm => { const m = /^(\d{1,2}):(\d{2})$/.exec(hm ?? ''); if (!m) return ''; const h = +m[1]; return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${+m[2] ? ` ${+m[2]}분` : ''}`; };
/** 포지션에 따로 정한 시간이 있으면 그것, 없으면 행사장 전체 시간 */
export const startOf = (site, post) => post?.start || site?.start || '';
/** 지금(t)과 가장 가까운 시작 시각. 자정을 넘는 야간 근무도 맞는다 */
export function startAt(hm, t) { const m = /^(\d{1,2}):(\d{2})$/.exec(hm ?? ''); if (!m) return null; const d = new Date(t); d.setHours(+m[1], +m[2], 0, 0); let at = d.getTime(); if (at - t > 432e5) at -= 864e5; else if (t - at > 432e5) at += 864e5; return at; }
/** 시작 5분 전부터 30분 뒤까지, 아직 안 왔으면 알릴 때 */
export const lateNow = (hm, t, came) => { const at = startAt(hm, t); return at !== null && !came && t >= at - EARLY * 6e4 && t < at + 18e5; };
/** 이 근무의 도착으로 칠 수 있는 때: 시작 4시간 전부터. 시작 시간이 없으면 그날 하루 */
export const cameFor = (hm, t, came) => { const at = startAt(hm, t); return !!came && (at === null ? dayKey(came) === dayKey(t) : came > at - 144e5 && came < at + 432e5); };
export const isNear = (pos, spot, acc = 0) => !!pos && spot?.lat != null && acc <= 60 && distance(pos, spot) <= NEAR;
/** 지난 1분 동안 실제로 움직인 속도(초속 미터). 서 있거나 모르면 null */
export function speedOf(trail, now) { const p = (trail ?? []).filter(x => x.at > now - 6e4); if (p.length < 2) return null; const seg = p.slice(1).map((q, i) => { const d = distance(p[i], q); return { d, v: d / Math.max(.3, (q.at - p[i].at) / 1000) }; }), quick = seg.filter(g => g.v > 5.5); /* 걷거나 서 있다가 한 번 훌쩍 옮겨진 것(손으로 찍어 옮김)은 달린 것이 아니다 */ const leap = quick.length === 1 && quick[0].d > 15 && seg.every(g => g === quick[0] || g.v < 3) ? quick[0] : null; const m = seg.reduce((n, g) => g === leap ? n : n + g.d, 0), s = (now - p[0].at) / 1000, v = s >= 8 ? m / s : 0; return v >= .4 && v < 45 ? v : null; }
/** 남은 거리와 속도로 몇 분. 속도를 모르면 보통 걸음(1분 67미터) */
export const minutes = (m, v = null) => Math.max(1, Math.round(m / ((v ?? 67 / 60) * 60)));
