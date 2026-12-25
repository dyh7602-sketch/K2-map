// 누가 앱에 있고 없는지: 들어오고 나간 것을 상황실에 한 번씩만 알리고, 나가 있는 사람은 지도에서 뺀다
/** 잠깐 전화를 받거나 화면을 껐다 켠 것은 나간 것으로 치지 않는다 */ export const GRACE = 30000;
/** 화면을 꺼 둔 사람을 자리에 그대로 두는 가장 긴 시간. 앱을 아예 닫은 것과 구별되지 않을 때가 있어서 끝을 둔다 */ export const LOCK_MAX = 3 * 36e5;
export const isLocked = (w, now) => ['placed', 'moving', 'rest'].includes(w.status) && !!w.locked && now - w.locked < LOCK_MAX;
const ON = ['placed', 'moving', 'rest'];
export function watchCrew(grace = GRACE) {
  const at = new Map(); let first = true, last = null;
  return {
    /** people: [{ id, status, up }] → [{ id, kind: 'in' | 'back' | 'off' | 'out' }] */
    tick(people, now) {
      const news = [], seen = new Set(); if (last !== null && now - last > 15000) for (const p of at.values()) if (p.from !== null) p.from = now; /* 내 화면이 자고 있던 동안은 세지 않는다 */ last = now;
      for (const { id, status, up } of people) {
        seen.add(id); const here = ON.includes(status) && up, over = !ON.includes(status), p = at.get(id);
        if (!p) { at.set(id, { here, ever: here, from: null }); if (here && !first) news.push({ id, kind: 'in' }); continue; }
        if (here) { p.from = null; if (!p.here) { p.here = true; news.push({ id, kind: p.ever ? 'back' : 'in' }); p.ever = true; } continue; }
        if (!p.here) { if (over) p.ever = false; continue; }
        if (over) { p.here = p.ever = false; p.from = null; news.push({ id, kind: 'out' }); continue; }
        p.from ??= now; if (now - p.from >= grace) { p.here = false; news.push({ id, kind: 'off' }); }
      }
      for (const id of [...at.keys()]) if (!seen.has(id)) at.delete(id);
      first = false; return news;
    },
    /** 지금 나가 있는가. 아직 한 번도 안 본 사람은 모른다 */ gone: id => at.has(id) && !at.get(id).here,
  };
}
export const crewSay = ({ kind }, name) => ({ in: `${name}님이 앱에 들어왔어요`, back: `${name}님이 앱에 다시 들어왔어요`, off: `${name}님이 앱에서 나갔어요 (화면이 꺼졌거나 연결이 끊김)`, out: `${name}님이 근무를 끝내고 나갔어요` })[kind];
