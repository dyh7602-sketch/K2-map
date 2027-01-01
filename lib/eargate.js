// 이어폰 PTT의 문지기: 휴대폰의 삑·툭 같은 짧은 소리는 보내지 않고, 0.18초 넘게 이어지는 목소리만 내보낸다.
// 길이는 시계가 아니라 들어온 소리의 양으로 잰다. 잠긴 휴대폰은 느려져 소리 조각이 한꺼번에 몰려오는데,
// 시계로 재면 긴 말도 “아주 짧은 소리”로 보여 말이 통째로 버려졌다 (2027-01-02에 찾음)
import { speech } from './voice.js';
export const PIECE = 100; /* 크기를 한 번 잴 때마다 들어온 소리 길이(0.1초) */
export function earGate({ need = 180, hole = 300, rest = 1200, mute = () => false } = {}) {
  const is = speech(); let t = 1, on = 0, at = -1e9, open = false;
  return { /** 0.1초마다의 소리 크기 */ hear(n) { t += PIECE; if (is(n, t) && !mute()) { if (t - at > hole) on = t; at = t; } },
    /** 지금 보내도 되나 */ get open() { if (t - at > rest) open = false; else if (at - on >= need) open = true; return open; } };
}
