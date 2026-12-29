// 근무자 머리 위 말풍선: 새것이 맨 앞, 안 본 것은 뒤에 계단처럼 겹친다. 10초 안에 안 보면 작고 빨갛게 깜빡이고, 5분이 지나면 몇 분 전 것인지 적는다
export const SMALL_AFTER = 10000, OLD_AFTER = 3e5;
export const ago = (at, now) => { const m = Math.floor((now - at) / 6e4); return m < 60 ? `${m}분 전` : `${Math.floor(m / 60)}시간 전`; };
const cut = (t, n) => t.length > n ? `${t.slice(0, n - 1)}…` : t;
/** items: [{ key, id, text, at }], got: 이 기기에서 처음 본 때(Map) → null | { top, n, small, old, text, list } */
export function stack(items, got, now) {
  for (const k of [...got.keys()]) if (!items.some(i => i.key === k)) got.delete(k); for (const i of items) if (!got.has(i.key)) got.set(i.key, now);
  if (!items.length) return null; const list = items.map((i, n) => ({ ...i, n })).sort((a, b) => b.at - a.at || b.n - a.n), top = list[0], n = list.length, small = now - got.get(top.key) >= SMALL_AFTER, old = now - top.at >= OLD_AFTER ? ago(top.at, now) : '';
  return { top, n, small, old, list, text: small ? `${old ? `${old} ` : ''}확인${n > 1 ? ` ${n}` : ''}` : `${old ? `${old} 받은 내용\n` : ''}${cut(top.text, 46)}` };
}
