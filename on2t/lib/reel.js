// 영상 보관함: 상황실이 본 실시간 영상과 근무자가 보낸 짧은 영상을 이 휴대폰 안에만 담아 둔다. 보관 기간이 지나면 지운다
import { expires } from './keep.js'; import { sendable } from './mp4.js';
export const REEL_MAX = 6e5, CLIP_MAX = 20000, PIECE = 44000, PIECES = 60; // 하나에 10분까지, 보내는 영상은 20초까지
const types = list => globalThis.MediaRecorder ? list.filter(t => MediaRecorder.isTypeSupported(t)) : [];
/** 카카오톡·문자에서도 열리는 mp4(H.264)를 먼저 쓴다. 못 만드는 기기만 webm */
const SOUND = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'], MUTE = ['video/mp4;codecs=avc1.42E01F', 'video/mp4;codecs=avc1', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
/** 보관하는 곳. memory면 아무 데도 남기지 않는다(연습 화면) */
export function reelStore(memory = false) {
  const M = { reels: new Map(), parts: new Map() };
  const open = () => new Promise((ok, no) => { const o = indexedDB.open('on2t-reels', 1); o.onupgradeneeded = () => { o.result.createObjectStore('reels'); o.result.createObjectStore('parts'); }; o.onsuccess = () => ok(o.result); o.onerror = () => no(o.error); });
  let db = null; const run = async (mode, fn) => { const d = await (db ??= open().catch(e => { db = null; throw e; })); return new Promise((ok, no) => { const t = d.transaction(['reels', 'parts'], mode), r = fn(t.objectStore('reels'), t.objectStore('parts')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
  const span = id => IDBKeyRange.bound(`${id}/`, `${id}/\uffff`), name = (id, n) => `${id}/${String(n).padStart(6, '0')}`;
  return {
    save: r => memory ? void M.reels.set(r.id, { ...r }) : run('readwrite', a => a.put(r, r.id)),
    add: (id, n, blob) => memory ? void M.parts.set(name(id, n), blob) : run('readwrite', (_, b) => b.put(blob, name(id, n))),
    list: async () => (memory ? [...M.reels.values()] : await run('readonly', a => a.getAll())).filter(r => r.size > 0).sort((a, b) => b.at - a.at),
    blob: async id => { const p = memory ? [...M.parts].filter(([k]) => k.startsWith(`${id}/`)).sort(([a], [b]) => a < b ? -1 : 1).map(x => x[1]) : await run('readonly', (_, b) => b.getAll(span(id))); return p.length ? new Blob(p, { type: p[0].type.split(';')[0] || 'video/webm' }) : null; },
    drop: async ids => { if (!ids.length) return; if (memory) { for (const id of ids) { M.reels.delete(id); for (const k of M.parts.keys()) if (k.startsWith(`${id}/`)) M.parts.delete(k); } return; } await run('readwrite', (a, b) => { for (const id of ids) { a.delete(id); b.delete(span(id)); } }); },
  };
}
export const tooOld = (reels, now, siteOf = () => null) => reels.filter(r => expires(siteOf(r.site), r.at, 'p') < now).map(r => r.id);
export const lengthText = ms => { const s = Math.max(1, Math.round(ms / 1000)); return s < 60 ? `${s}초` : `${Math.floor(s / 60)}분${s % 60 ? ` ${s % 60}초` : ''}`; };
/** 받고 있는 영상을 담는다. 4초마다 써 두어 앱이 갑자기 꺼져도 그때까지는 남는다 */
/** 실시간 영상은 받는 동안 크기가 바뀐다. mp4는 도중에 크기가 바뀌면 멈추므로 크기가 같은 그림판에 옮겨 담는다 */
function steady(stream) {
  const v = document.createElement('video'), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 640; c.height = 480; g.fillRect(0, 0, 640, 480); v.muted = v.playsInline = true; v.srcObject = new MediaStream(stream.getVideoTracks()); v.play().catch(() => {}); const go = () => { const w = v.videoWidth, h = v.videoHeight; if (!w) return; const k = Math.min(c.width / w, c.height / h), W = w * k, H = h * k; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.drawImage(v, (c.width - W) / 2, (c.height - H) / 2, W, H); }; let t = null;
  /* 첫 장면의 가로세로에 맞춘다 */ const ready = new Promise(ok => { const f = () => { if (v.videoWidth) { const k = 640 / Math.max(v.videoWidth, v.videoHeight); c.width = Math.round(v.videoWidth * k / 2) * 2; c.height = Math.round(v.videoHeight * k / 2) * 2; } go(); t = setInterval(go, 66); ok(); }; v.onloadeddata = f; setTimeout(() => { if (!t) f(); }, 5000); });
  const s = c.captureStream(15); return { ready, stream: new MediaStream([...s.getVideoTracks(), ...stream.getAudioTracks()]), shut: () => { clearInterval(t); t ??= 1; v.srcObject = null; for (const x of s.getVideoTracks()) x.stop(); } };
}
export function recordReel(stream, meta, store, { onsave = () => {}, onerror = () => {} } = {}) {
  const list = types(stream.getAudioTracks().length ? SOUND : MUTE); if (!list.length) return null;
  const reel = { ...meta, size: 0, ms: 0 }, from = Date.now(); let n = 0, chain = Promise.resolve(), end, r = null, over = false, still = null, timer = null; const done = new Promise(f => { end = f; }), finish = () => { clearTimeout(timer); still?.shut(); still = null; chain.then(() => { onsave(); end(reel); }); };
  const stop = () => { if (!over) { over = true; clearTimeout(timer); if (r && r.state !== 'inactive') r.stop(); else finish(); } return done; };
  /** 하나가 안 되면(그 형식을 못 만드는 기기) 다음 형식으로 */ const start = async () => {
    const type = list.shift(); if (over) return; if (!type) { over = true; return finish(); } let mine = null, src = stream; try { if (/mp4;codecs=avc1/.test(type) && stream.getVideoTracks().length) { mine = still = steady(stream); src = mine.stream; await mine.ready; if (over) return; } mine = r = new MediaRecorder(src, { mimeType: type, videoBitsPerSecond: 600000, audioBitsPerSecond: 32000 }); } catch { still?.shut(); still = null; return start(); }
    mine.ondataavailable = e => { if (!e.data.size) return; const no = n++, ms = Date.now() - from; chain = chain.then(async () => { await store.add(reel.id, no, e.data); reel.size += e.data.size; reel.ms = ms; await store.save({ ...reel }); if (!no) onsave(); }).catch(err => { onerror(err); stop(); }); };
    let broke = false; mine.onerror = () => { broke = true; if (mine.state !== 'inactive') mine.stop(); }; mine.onstop = () => { if (broke && !n && !over) { still?.shut(); still = null; return void start(); } over = true; finish(); }; try { mine.start(4000); } catch { still?.shut(); still = null; start(); }
  }; timer = setTimeout(stop, REEL_MAX); start(); return { id: reel.id, stop, get on() { return !over; } };
}
/** 휴대폰으로 찍은 영상을 작게 다시 담는다(최대 20초). 다시 담으면 영상 속 숨은 위치 정보도 빠진다 */
export async function shrink(url, max = CLIP_MAX, only = null) { for (const type of types(SOUND)) { if (only && !only.test(type)) continue; const r = await shrinkAs(url, type, max); if (!r) continue; if (/mp4/.test(type)) r.blob = await sendable(r.blob); return r; } return null; }
/** 빠른 길이 막힌 기기: 영상을 소리 없이 틀면서 mp4로 다시 담는다 */ export async function slowMp4(blob) { const u = URL.createObjectURL(blob); try { return (await shrink(u, REEL_MAX, /mp4/))?.blob ?? null; } finally { URL.revokeObjectURL(u); } }
async function shrinkAs(url, type, max) {
  const v = document.createElement('video'), c = document.createElement('canvas'); let ctx = null, timer = null; v.playsInline = true; v.src = url;
  try {
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; setTimeout(no, 8000); }); const k = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight)); c.width = Math.round(v.videoWidth * k / 2) * 2; c.height = Math.round(v.videoHeight * k / 2) * 2; const g = c.getContext('2d'), s = c.captureStream(15);
    try { ctx = new AudioContext(); if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise(ok => setTimeout(ok, 500))]); if (ctx.state === 'running') { const d = ctx.createMediaStreamDestination(); ctx.createMediaElementSource(v).connect(d); s.addTrack(d.stream.getAudioTracks()[0]); } else v.muted = true; } catch { v.muted = true; }
    const r = new MediaRecorder(s, { mimeType: type, videoBitsPerSecond: 380000, audioBitsPerSecond: 32000 }), parts = []; r.ondataavailable = e => { if (e.data.size) parts.push(e.data); }; const over = new Promise(ok => { r.onstop = ok; }); g.drawImage(v, 0, 0, c.width, c.height); await v.play(); r.start(1000);
    timer = setInterval(() => g.drawImage(v, 0, 0, c.width, c.height), 66); const t0 = Date.now(); await new Promise(ok => { v.onended = ok; setTimeout(ok, max); r.addEventListener('error', ok); }); if (r.state !== 'inactive') r.stop(); await over; return parts.length ? { blob: new Blob(parts, { type: type.split(';')[0] }), ms: Date.now() - t0 } : null;
  } catch { return null; } finally { clearInterval(timer); v.pause(); v.removeAttribute('src'); ctx?.close().catch(() => {}); }
}
/** 저장소 한 칸에 맞게 나눈다. 첫 칸에는 몇 조각인지 적는다 */
export function cut(b64, type, ms) { const p = []; for (let i = 0; i < b64.length; i += PIECE) p.push(b64.slice(i, i + PIECE)); return p.length && p.length <= PIECES ? { head: JSON.stringify({ n: p.length, type, ms }), parts: p } : null; }
/** 다 모이면 { b64, type, ms }, 아직이면 null */
export function glue(ans, id) { let q; try { q = JSON.parse(ans?.[`c${id}`] ?? 'null'); } catch { return null; } if (!(q?.n > 0 && q.n <= PIECES) || !/^video\/(webm|mp4)$/.test(q.type)) return null; const p = Array.from({ length: q.n }, (_, i) => ans[`c${id}_${i}`]); return p.every(x => typeof x === 'string') ? { b64: p.join(''), type: q.type, ms: Math.min(CLIP_MAX, Math.max(0, Number(q.ms) || 0)) } : null; }
