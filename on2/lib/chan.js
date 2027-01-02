// 무전방: 지정한 사람들끼리 쓰는 채널. 이름은 경호 1팀·1구역처럼 자유롭게 (사용자 말, 2027-01-01)
/** 이름에서 무전 머리(▸)와 섞이는 글자와 끝의 ‘방’을 뺀다 */
export const chanName = s => String(s ?? '').replace(/[▸,:→\n]/g, ' ').replace(/\s+/g, ' ').trim().replace(/\s*(무전)?방$/, '').trim().slice(0, 16);
export const chanFull = c => /채널$/.test(c.name) ? c.name : `${c.name}방`;
/** 방에 있는 사람: 초대받은 사람(m)과 잠시 들른 사람(v) */ export const inChan = (c, id) => !!c && (c.m.includes(id) || c.v.includes(id));
/** 방 목록에 한 가지 일을 한다. who: 누른 사람 · boss: 상황실인가. 할 수 없으면 null. 본래 목록은 건드리지 않는다 */
export function chanDo(list, op, who, boss = false, now = Date.now()) {
  const old = list.find(c => c.id === op.id), ids = l => [...new Set((l ?? []).filter(x => typeof x === 'string' && x))].slice(0, 100), put = c => list.map(x => x.id === c.id ? c : x), lead = old && (boss || old.by === who);
  if (op.do === 'make') { const name = chanName(op.name); if (old || !name || !op.id || list.length >= 30) return null; let n = name; for (let i = 2; list.some(c => c.name === n); i++) n = `${name} ${i}`; return [...list, { id: op.id, name: n, by: who, m: ids([who, ...(op.m ?? [])]), v: [], at: now }]; }
  if (!old) return null; const c = { ...old, m: [...old.m], v: [...old.v] };
  if (op.do === 'add') { if (!lead && !inChan(old, who)) return null; c.m = ids([...c.m, ...(op.m ?? [])]); c.v = c.v.filter(x => !c.m.includes(x)); return put(c); }
  if (op.do === 'in') { if (inChan(c, who)) return null; /* 카톡 초대 링크로 온 사람(inv)은 들른 사람이 아니라 채널 사람이 된다 */ if (op.inv) c.m = ids([...c.m, who]); else c.v = ids([...c.v, who]); return put(c); }
  if (op.do === 'out') { if (!c.v.includes(who)) return null; c.v = c.v.filter(x => x !== who); return put(c); }
  if (op.do === 'cut' && !lead) return null; if (op.do === 'drop') return lead ? list.filter(x => x !== old) : null;
  if (op.do === 'cut' || op.do === 'leave') { const u = op.do === 'cut' ? op.u : who; if (!inChan(c, u)) return null; c.m = c.m.filter(x => x !== u); c.v = c.v.filter(x => x !== u); if (!c.m.length) return list.filter(x => x !== old); /* 팀장이 나가면 다음 사람이 팀장 */ if (c.by === u) c.by = c.m[0]; return put(c); }
  return null;
}
