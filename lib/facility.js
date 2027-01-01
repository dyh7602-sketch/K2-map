// 시설물 설치: 점을 이은 선의 길이와, 그 선에 필요한 라바콘·휀스 수 (사용자 말, 2027-01-01)
import { distance } from './geo.js';
/** 점을 차례로 이은 전체 거리(m). ring: 처음 점으로 돌아와 한 바퀴 */
export const pathLen = (pts, ring = false) => pts.reduce((s, p, i) => s + (i ? distance(pts[i - 1], p) : 0), 0) + (ring && pts.length > 2 ? distance(pts.at(-1), pts[0]) : 0);
/** 선의 한가운데(길이로 반). 글씨를 놓을 자리 */
export function midOf(pts, ring = false) { const l = ring && pts.length > 2 ? [...pts, pts[0]] : pts; let left = pathLen(l) / 2; for (let i = 1; i < l.length; i++) { const d = distance(l[i - 1], l[i]); if (left <= d) { const k = d ? left / d : 0; return { lat: l[i - 1].lat + (l[i].lat - l[i - 1].lat) * k, lng: l[i - 1].lng + (l[i].lng - l[i - 1].lng) * k }; } left -= d; } return l.at(-1); }
/** 적은 글을 미터로. 쓸 수 없으면 null */
export const metersIn = t => { const m = /^\s*(\d+(?:[.,]\d+)?)\s*(m|미터)?\s*$/i.exec(String(t ?? '')), n = m && Number(m[1].replace(',', '.')); return n && n >= .1 && n <= 1000 ? n : null; };
/* 지도에서 잰 거리의 아주 작은 차이(1cm) 때문에 하나 더 나오지 않게 */ const SLACK = .01;
/** 라바콘: 양 끝에도 하나씩. 간격은 적은 미터를 넘지 않는다. 한 바퀴면 처음과 끝이 같은 자리 */
export const conesFor = (len, gap, ring = false) => !gap || !(len > 0) ? null : Math.max(1, Math.ceil((len - SLACK) / gap)) + (ring ? 0 : 1);
/** 휀스: 가로 크기로 나눈 수. 모자라면 하나 더 */
export const fencesFor = (len, wide) => !wide || !(len > 0) ? null : Math.max(1, Math.ceil((len - SLACK) / wide));
/** 거리 글: 1km 밑은 0.1m까지 */
export const lenText = m => m < 1000 ? `${(Math.round(m * 10) / 10).toLocaleString('ko-KR')}m` : `${Math.round(m).toLocaleString('ko-KR')}m`;
