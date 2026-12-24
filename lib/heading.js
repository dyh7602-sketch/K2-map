const turn = d => ((d % 360) + 360) % 360;
const NAMES = [['북쪽', 'North'], ['북동쪽', 'Northeast'], ['동쪽', 'East'], ['남동쪽', 'Southeast'], ['남쪽', 'South'], ['남서쪽', 'Southwest'], ['서쪽', 'West'], ['북서쪽', 'Northwest']];

/** 휴대폰 방향 신호를 북쪽 기준 0~360도로 바꾼다. 진짜 북쪽을 모르는 신호면 null */
export function headingFrom(event, screenAngle = 0) {
  if (Number.isFinite(event.webkitCompassHeading)) return turn(event.webkitCompassHeading + screenAngle); // 아이폰
  if (event.absolute && Number.isFinite(event.alpha)) return turn(360 - event.alpha + screenAngle);     // 안드로이드
  return null;
}
export const directionName = h => { const [ko, en] = NAMES[Math.round(turn(h) / 45) % 8]; return { ko, en }; };
/** 바늘이 떨리지 않게 새 방향으로 조금씩, 가까운 쪽으로 돈다 */
export const smooth = (from, to, k = .25) => from === null ? to : turn(from + (turn(to - from + 180) - 180) * k);
