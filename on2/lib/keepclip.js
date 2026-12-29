// 무전한 사람의 실제 목소리를 이 기기 안에 이틀 동안 둔다. 앱을 닫았다 열어도 [무전 다시 듣기]가 그 목소리로 나온다. 저장소(인터넷)에는 두지 않는다
export const DAYS = 1728e5, MOST = 300;
/** 지울 것: 이틀이 지났거나 300개를 넘은 오래된 것 */
export const stale = (list, now) => { const l = [...list].sort((a, b) => b.at - a.at); return l.filter((x, i) => i >= MOST || now - x.at > DAYS).map(x => x.id); };
const run = (mode, fn) => new Promise((ok, no) => { const o = indexedDB.open('on2-voices', 1); o.onupgradeneeded = () => o.result.createObjectStore('v', { keyPath: 'id' }); o.onerror = () => no(o.error); o.onsuccess = () => { const db = o.result, t = db.transaction('v', mode), q = fn(t.objectStore('v')); t.oncomplete = () => { db.close(); ok(q?.result); }; t.onerror = t.onabort = () => { db.close(); no(t.error); }; }; });
export const keepOne = (id, url, at = Date.now()) => run('readwrite', s => s.put({ id, url, at }));
export const dropKept = id => run('readwrite', s => id == null ? s.clear() : s.delete(id));
/** 보관함에 옮겨 담은 것은 여기서 뺀다(같은 목소리를 두 번 두지 않는다) */ export const dropMany = ids => ids.length ? run('readwrite', s => { for (const id of ids) s.delete(id); }) : Promise.resolve();
/** 남아 있는 것을 꺼내고 오래된 것은 지운다 → [{ id, url, at }] 오래된 것부터 */
export async function allKept(now = Date.now()) { const l = await run('readonly', s => s.getAll()) ?? [], gone = new Set(stale(l, now)); if (gone.size) await run('readwrite', s => { for (const id of gone) s.delete(id); }); return l.filter(x => !gone.has(x.id)).sort((a, b) => a.at - b.at); }
