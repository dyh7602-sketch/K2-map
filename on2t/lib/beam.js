// 누가 어느 쪽으로 가고 있는지 셈한다(지도의 방향 불빛은 2026-12-27에 없앴다)
import { distance } from './geo.js';
const rad = Math.PI / 180;
/** 북쪽이 0도인 방향 */
export function bearing(a, b) { const y = Math.sin((b.lng - a.lng) * rad) * Math.cos(b.lat * rad), x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lng - a.lng) * rad); return (Math.atan2(y, x) / rad + 360) % 360; }
/** 지나온 길에서 지금 가는 방향. 서 있거나 오래된 길이면 null. trail: [{ lat, lng, at }] */
export function course(trail, now, { fresh = 15000, far = 7 } = {}) {
  const last = trail?.at(-1); if (!last || now - last.at > fresh) return null; for (let i = trail.length - 2; i >= 0; i--) { const p = trail[i]; if (last.at - p.at > 60000 || p.f !== last.f) return null; if (distance(p, last) >= far) return bearing(p, last); } return null;
}
/** 내 방향: 달리면 GPS, 걸으면 지나온 길, 길 안내를 받으며 서 있으면 휴대폰이 보는 쪽. 다 없으면 null */
export function myWay({ gps, speed, trail, compass, guiding }, now) { if (Number.isFinite(gps) && speed > 1) return gps; const slow = !(speed > 1.5); if (guiding && slow && Number.isFinite(compass)) return compass; return course(trail, now) ?? (guiding && Number.isFinite(compass) ? compass : null); }
/** 이름 앞에 스텝·스태프·진행이라고 적은 사람 */
export const isStaff = name => /^[\s(\[]*(스[텝탭]|스태프|스테프|진행|staff)/i.test(String(name ?? '').normalize('NFC'));
