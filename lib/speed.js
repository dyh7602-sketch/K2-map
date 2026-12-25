// 지도에 보여 줄 지금 속도. 시속 20km를 넘으면 나오고, 17km 아래로 떨어지면 사라진다(20km 언저리에서 깜빡이지 않게)
import { distance } from './geo.js';
export const SHOW = 20, HIDE = 17;
export function speedo() {
  let on = false, last = null, val = null, at = 0;
  return { /** 새 위치. speed: 휴대폰이 잰 빠르기(m/s), 없으면 두 자리 사이로 셈한다 */ fix({ lat, lng, speed, accuracy = 0 }, t) { let v = Number.isFinite(speed) && speed >= 0 ? speed : null; if (v === null && last && t - last.t > 700) { const d = distance(last, { lat, lng }); v = d < Math.max(10, accuracy) ? 0 : d / ((t - last.t) / 1000); } if (!last || t - last.t > 700) last = { lat, lng, t }; if (v === null || v > 100) return; /* 조금씩 부드럽게. 멈출 때는 빨리 */ val = val === null || v < 1 || t - at > 6000 ? v : val * .4 + v * .6; at = t; },
    /** 보여 줄 시속(km) | null. 8초 넘게 소식이 없으면 감춘다 */ now(t) { if (val === null || t - at > 8000) { on = false; return null; } const k = Math.round(val * 3.6); on = k >= (on ? HIDE : SHOW); return on ? k : null; } };
}
