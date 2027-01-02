// 휴대폰 위치를 더 정확하게: 튀는 값은 버리고, 서 있을 때는 흔들리지 않게, 움직일 때는 바로 따라간다
import { distance } from './geo.js';
const CAR = 45, TRAIN = 110, OLD = 8000; // 차(시속 160km)까지는 바로 믿는다. 더 빠르면(기차) 한 번 더 보고 믿는다. 8초 넘게 끊기면 새로 잡는다
export function steady() {
  let good = 0, sharp = 50, at = 0, pos = null, v = 0, odd = null, pace = 0; const start = (p, t) => { pos = { lat: p.lat, lng: p.lng }; at = t; v = Math.max(3, p.accuracy) ** 2; odd = null; };
  return {
    /** p: { lat, lng, accuracy, speed } → { lat, lng, accuracy } | null(버림) */
    take(p, t) {
      const acc = Math.max(3, p.accuracy ?? 50), out = () => ({ ...pos, accuracy: Math.round(Math.sqrt(v)) }); /* GPS를 놓치면 기지국이나 와이파이로 어림한 자리가 온다(수백 미터 틀린다). 있던 자리가 그 오차 안이면 새로 알려 주는 것이 없으니 그대로 있는다. 10분까지만. 와이파이로 잡은 쓸 만한 자리(150m 안)면 1분 뒤에는 따라간다 */ if (pos && acc > 50 && acc > 1.6 * sharp && t - good < (acc <= 150 ? 6e4 : 6e5) && distance(pos, p) < acc * 1.3) { odd = null; if (t - at > OLD) at = t - OLD; return out(); } if (acc <= Math.max(50, sharp * 1.6)) { good = t; sharp = acc; } if (!pos || t - at > OLD) { start({ ...p, accuracy: acc }, t); return out(); }
      const dt = Math.max(.2, (t - at) / 1000), d = distance(pos, p), had = Math.sqrt(v), moving = p.speed != null && p.speed >= 0 ? p.speed : null;
      /* 건물 옆에서 갑자기 넓게 잡힌 값은 쓰지 않는다 */ if (acc > 60 && acc > had * 2.5) return null;
      /* 갈 수 없는 만큼 튀었다. 다음 위치가 그 자리에서 이어지면 진짜로 간 것이다. 차로 달리는 것을 튄 것으로 보면 안 된다 */
      const lim = Math.max(acc <= 30 ? CAR : 20, (moving ?? 0) * 2, pace * 1.5); if (d > Math.max(25, acc + had) && (d / dt > lim || moving === 0 && d > 120 && pace < 3)) { const o = odd, gap = o && distance(o, p) / Math.max(.2, (t - o.at) / 1000); odd = { lat: p.lat, lng: p.lng, at: t }; if (!o || gap > TRAIN || distance(o, p) > d) return null; pace = gap; start({ ...p, accuracy: acc }, t); return out(); } odd = null; pace = d > acc ? d / dt : pace * .7;
      /* 서 있을 때: 오차 안에서 왔다 갔다 하는 것은 걷는 것이 아니다 */ const calm = moving !== null ? moving < .4 : d / dt < .4; if (calm && d < Math.max(4, acc * (moving === 0 ? 1.6 : .7))) { v += dt * .02; const k = v / (v + acc * acc); /* 처음 몇 번은 가운데를 찾고, 그다음은 거의 움직이지 않는다 */ pos = { lat: pos.lat + (p.lat - pos.lat) * k, lng: pos.lng + (p.lng - pos.lng) * k }; v = Math.max(1, v * (1 - k)); at = t; return out(); }
      const q = Math.max(1.5, moving ?? 0, d > acc * (moving === 0 ? 2 : 1) ? Math.min(d / dt, TRAIN) : 0); v += dt * dt * q * q; const k = v / (v + acc * acc); pos = { lat: pos.lat + (p.lat - pos.lat) * k, lng: pos.lng + (p.lng - pos.lng) * k }; v = Math.max(4, v * (1 - k)); at = t; return out();
    }, reset() { pos = null; sharp = 50; good = 0; },
  };
}
/** 신호 그대로. 정확한 신호를 받은 지 얼마 안 됐는데 기지국·와이파이로 어림한 흐린 신호가 오면 그것만 쓰지 않는다 (사용자 말, 2027-01-02: 신호 자리로만) */
export function signal() {
  let good = -Infinity, sharp = 50, pos = null;
  return { /** p: { lat, lng, accuracy } → { lat, lng, accuracy } | null(흐린 신호: 있던 자리에 그대로) */
    take(p, t) { const acc = Math.max(3, p.accuracy ?? 50); if (pos && acc > 50 && acc > 1.6 * sharp && t - good < 60000 && distance(pos, p) < acc * 1.3) return null; if (acc <= Math.max(50, sharp * 1.6)) { good = t; sharp = acc; } return pos = { lat: p.lat, lng: p.lng, accuracy: acc }; },
    reset() { good = -Infinity; sharp = 50; pos = null; } };
}
