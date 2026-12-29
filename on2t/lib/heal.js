// 연결 지키기: 화면을 끄거나 와이파이가 바뀌면 연결이 끊긴다. 그대로 두면 저장소 도구가 다시 붙는 간격을 5분까지 늘린다. 그동안 온 무전을 놓치므로 바로 다시 붙인다
/** offline(): 끊겼는가 · again(): 다시 붙이기 · ask(): 저장소가 답하면 끝나는 Promise(살아 있는지 확인)
    tick()을 몇 초마다, 화면이 바뀌거나 통신망이 바뀌면 look(true)를 부른다 */
export function healer({ offline, again, ask, net = () => navigator.onLine !== false, clock = Date.now, WAIT = 4000, GAP = 8000, ASK = 25000, DEAD = 7000 }) {
  let down = null, last = -Infinity, asked = -Infinity, open = null; const go = t => { last = t; open = null; again(); };
  const look = (now = false, t = clock()) => {
    if (!net()) { down = null; open = null; return; }
    if (offline()) { open = null; down ??= t; if (t - down >= (now ? 0 : WAIT) && t - last >= GAP) go(t); return; }
    down = null; /* 붙어 있는 것처럼 보여도 죽은 연결일 수 있다: 물어봐서 답이 없으면 다시 붙인다 */ if (open) { if (t - open.t > DEAD && t - last >= GAP) go(t); return; }
    if (now ? t - asked < 1500 : t - asked < ASK) return; asked = t; const mine = open = { t }, done = () => { if (open === mine) open = null; }; Promise.resolve().then(ask).then(done, done);
  };
  return { look, tick: () => look(false) };
}
