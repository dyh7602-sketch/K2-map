// 무전한 사람의 실제 목소리를 이 기기 안에 사흘 동안 둔다. 앱을 닫았다 열어도 [금일 무전 다시 듣기]가 그 목소리로 나온다. 사흘이 지나면 저절로 지운다. 저장소(인터넷)에는 두지 않는다
export const DAYS = 2592e5, MOST = 3000, HOT = 300;
/** 지울 것: 사흘이 지났거나 3000개를 넘은 오래된 것 */
export const stale = (list, now) => { const l = [...list].sort((a, b) => b.at - a.at); return l.filter((x, i) => i >= MOST || now - x.at > DAYS).map(x => x.id); };
const run = (mode, fn) => new Promise((ok, no) => { const o = indexedDB.open('on2-voices', 1); o.onupgradeneeded = () => o.result.createObjectStore('v', { keyPath: 'id' }); o.onerror = () => no(o.error); o.onsuccess = () => { const db = o.result, t = db.transaction('v', mode), q = fn(t.objectStore('v')); t.oncomplete = () => { db.close(); ok(q?.result); }; t.onerror = t.onabort = () => { db.close(); no(t.error); }; }; });
export const keepOne = (id, url, at = Date.now()) => run('readwrite', s => s.put({ id, url, at }));
export const dropKept = id => run('readwrite', s => id == null ? s.clear() : s.delete(id));
/** 번호와 때만 훑는다. 목소리까지 한꺼번에 꺼내면 많을 때 휴대폰이 버겁다 */
const heads = async () => { const l = []; await run('readonly', s => { const q = s.openCursor(); q.onsuccess = () => { const c = q.result; if (c) { l.push({ id: c.value.id, at: c.value.at }); c.continue(); } }; return q; }); return l; };
/** 사흘 지난 것을 지운다 → 남은 것 [{ id, at }] 오래된 것부터 */
export async function sweepKept(now = Date.now()) { const l = await heads(), gone = new Set(stale(l, now)); if (gone.size) await run('readwrite', s => { for (const id of gone) s.delete(id); }); return l.filter(x => !gone.has(x.id)).sort((a, b) => a.at - b.at); }
/** 하나만 꺼낸다 → 목소리 주소 또는 null */
export const oneKept = id => run('readonly', s => s.get(id)).then(x => x?.url ?? null);
/** 오래된 것은 지우고, 최근 것만 미리 꺼낸다 → { ids: 남은 번호 모두, list: [{ id, url, at }] 오래된 것부터 } */
export async function allKept(now = Date.now()) { const l = await sweepKept(now), list = []; for (const x of l.slice(-HOT)) { const url = await oneKept(x.id); if (url) list.push({ ...x, url }); } return { ids: l.map(x => x.id), list }; }
