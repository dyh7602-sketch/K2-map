// 휴대폰 위치를 더 정확하게: 튀는 값은 버리고, 서 있을 때는 흔들리지 않게, 움직일 때는 바로 따라간다
import { distance } from './geo.js';
const FAST = 45, OLD = 20000; // 초속 45m(시속 160km)보다 빠른 건 잘못 잡힌 자리다. 20초 넘게 끊기면 새로 잡는다
export function steady() {
  let at = 0, pos = null, v = 0, odd = []; const start = (p, t) => { pos = { lat: p.lat, lng: p.lng }; at = t; v = Math.max(3, p.accuracy) ** 2; odd = []; };
  return {
    /** p: { lat, lng, accuracy, speed } → { lat, lng, accuracy } | null(버림) */
    take(p, t) {
      const acc = Math.max(3, p.accuracy ?? 50), out = () => ({ ...pos, accuracy: Math.round(Math.sqrt(v)) }); if (!pos || t - at > OLD) { start({ ...p, accuracy: acc }, t); return out(); }
      const dt = Math.max(.2, (t - at) / 1000), d = distance(pos, p), had = Math.sqrt(v), moving = p.speed != null && p.speed >= 0 ? p.speed : null;
      /* 건물 옆에서 갑자기 넓게 잡힌 값은 쓰지 않는다 */ if (acc > 60 && acc > had * 2.5) return null;
      /* 갈 수 없는 만큼 튀었다. 그 근처가 세 번 이어지면 진짜로 옮긴 것이다 */ if (d > Math.max(25, acc + had) && d / dt > Math.min(FAST, Math.max(9, (moving ?? 6) * 2.5))) { odd = [...odd.filter(o => distance(o, p) < Math.max(40, acc * 1.5)), { lat: p.lat, lng: p.lng }]; if (odd.length < 3) return null; start({ ...p, accuracy: acc }, t); return out(); } odd = [];
      /* 서 있을 때: 오차 안에서 왔다 갔다 하는 것은 걷는 것이 아니다 */ const calm = moving !== null ? moving < .4 : d / dt < .4; if (calm && d < Math.max(4, acc * .7)) { v += dt * .02; const k = v / (v + acc * acc); /* 처음 몇 번은 가운데를 찾고, 그다음은 거의 움직이지 않는다 */ pos = { lat: pos.lat + (p.lat - pos.lat) * k, lng: pos.lng + (p.lng - pos.lng) * k }; v = Math.max(1, v * (1 - k)); at = t; return out(); }
      const q = Math.max(1.5, moving ?? Math.min(d / dt, 30)); v += dt * dt * q * q; const k = v / (v + acc * acc); pos = { lat: pos.lat + (p.lat - pos.lat) * k, lng: pos.lng + (p.lng - pos.lng) * k }; v = Math.max(4, v * (1 - k)); at = t; return out();
    }, reset() { pos = null; },
  };
}
