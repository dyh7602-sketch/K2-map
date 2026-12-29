// 보관함의 무전 목소리: 상황실 기기 안에만, 정한 보관 기간 동안 둔다. 저장소(인터넷)에는 올리지 않는다. 목록(누가, 언제, 무슨 말)과 소리를 따로 두어 목록만 가볍게 읽는다
import { expires } from './keep.js';
/** memory면 아무 데도 남기지 않는다(연습 화면) */
export function voiceStore(memory = false) {
  const M = { list: new Map(), snd: new Map() }; let db = null;
  const open = () => new Promise((ok, no) => { const o = indexedDB.open('on2t-vault-voices', 1); o.onupgradeneeded = () => { o.result.createObjectStore('list', { keyPath: 'id' }); o.result.createObjectStore('snd'); }; o.onsuccess = () => ok(o.result); o.onerror = () => no(o.error); });
  const run = async (mode, fn) => { const d = await (db ??= open().catch(e => { db = null; throw e; })); return new Promise((ok, no) => { const t = d.transaction(['list', 'snd'], mode), r = fn(t.objectStore('list'), t.objectStore('snd')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
  return {
    /** 소리와 목록을 한꺼번에 쓴다. 하나만 남는 일이 없다 */ save: async (e, url) => memory ? void (M.list.set(e.id, { ...e }), M.snd.set(e.id, url)) : void await run('readwrite', (a, b) => { a.put(e); b.put(url, e.id); }),
    list: async () => (memory ? [...M.list.values()] : await run('readonly', a => a.getAll())).sort((a, b) => a.at - b.at),
    url: async id => (memory ? M.snd.get(id) : await run('readonly', (_, b) => b.get(id))) ?? null,
    drop: async ids => { if (!ids.length) return; if (memory) { for (const id of ids) { M.list.delete(id); M.snd.delete(id); } return; } await run('readwrite', (a, b) => { for (const id of ids) { a.delete(id); b.delete(id); } }); },
  };
}
/** 보관 기간이 지난 목소리 */
export const oldVoices = (list, now, siteOf = () => null) => list.filter(e => expires(siteOf(e.site), e.at, 's') < now).map(e => e.id);
