'use strict';
// 컴퓨터용 무전. 규칙은 휴대폰 앱과 같다: 누르기 전 소리는 보내지 않고, 한 번에 한 사람만 말한다
const $ = id => document.getElementById(id), L = LivekitClient, now = () => performance.now();
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const mem = { get: k => localStorage.getItem('onj.' + k) ?? '', set: (k, v) => localStorage.setItem('onj.' + k, v) };
const device = mem.get('device') || (mem.set('device', crypto.randomUUID()), mem.get('device'));
let run = false, room = null, mic = null, pub = null, me = '', hub = '', boss = false, owner = false, makes = false, linked = false, channel = +mem.get('channel') || 1, lastCh = 25, note = '';
let floor = '', floorBoss = false, floorAt = 0, speaker = null, granted = false, tail = false, log = [], unread = 0, micBad = false, pip = null, link = 0;
const slots = new Map();

// ── 소리 ──
let ac = null; const tones = {};
function tone(notes, gain) { const n = Math.round(notes.reduce((a, x) => a + x[1], 0) * ac.sampleRate), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let k = 0; for (const [hz, s] of notes) { const m = Math.round(s * ac.sampleRate); for (let i = 0; i < m && k < n; i++, k++) d[k] = hz ? Math.sin(2 * Math.PI * hz * i / ac.sampleRate) * gain * Math.min(1, i / (ac.sampleRate * .004), (m - i) / (ac.sampleRate * .006)) : 0; } return b; }
function play(k) { if (!ac) return; const s = ac.createBufferSource(); s.buffer = tones[k]; s.connect(ac.destination); s.start(); }
async function openSound() { ac ??= new AudioContext({ latencyHint: 'interactive' }); await ac.resume(); tones.start ??= tone([[1100, .026], [1450, .026], [1900, .03], [0, .02], [1100, .026], [1450, .026], [1900, .03]], .35); tones.end ??= tone([[1500, .05], [0, .03], [1500, .08]], .3); tones.lost ??= tone([[420, .2], [0, .08], [420, .2]], .4); tones.busy ??= tone([[620, .13], [0, .09], [620, .13]], .4); }
let level = null, box = null;
async function openMic() {
  const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  mic?.stop(); mic = s.getAudioTracks()[0];
  const an = ac.createAnalyser(); an.fftSize = 2048; ac.createMediaStreamSource(s).connect(an); box = new Float32Array(an.fftSize);
  level = () => { an.getFloatTimeDomainData(box); let q = 0; for (const v of box) q += v * v; return Math.sqrt(q / box.length); };
  // 이어폰을 뽑았으면 켜져 있던 말을 끄고 남은 마이크로 바꾼다
  mic.onended = async () => { talkOff(); if (!run) return; try { await openMic(); if (pub?.track) await pub.track.replaceTrack(mic, { userProvidedTrack: true }); micBad = false; } catch { micBad = true; } draw(); };
}

// ── PTT: 누르고 있으면 뗄 때, 톡 누르면 다시 누르거나 2초 조용할 때 끝난다 ──
let by = '', held = false, startedNow = false, downAt = 0, loudAt = 0, spoke = false, onAt = 0, noise = .003;
const begin = (w, t) => { by = w; onAt = loudAt = t; spoke = false; voiceOn(); };
function talkOff() { held = false; if (by) { by = ''; voiceOff(); } }
function press() { const t = now(); downAt = t; held = true; startedNow = !by; if (!by) begin('screen', t); }
function release() { if (!held) return; held = false; if (!by) return; const t = now(); if (!startedNow || t - downAt >= 350) talkOff(); else loudAt = t; }
let keyAt = 0; function ear() { const t = now(); if (t - keyAt < 250) return; keyAt = t; if (by) talkOff(); else begin('ear', t); }
setInterval(() => {
  const t = now();
  if (floor && floor !== me && t - floorAt > 7000) onFloor('', '', false);
  if (!by) return;
  const r = level ? level() : 0;
  if (r > Math.max(.008, noise * 3)) { loudAt = t; spoke = true; } else noise += (r - noise) * .1;
  if (t - onAt > 300000) return talkOff();
  if (!held && t - loudAt > (by === 'ear' ? 5000 : spoke ? 2000 : 4000)) talkOff();
}, 50);

let cutting = false, ending = 0, asking = 0, tailing = 0;
const send = topic => room?.localParticipant.publishData(new Uint8Array([1]), { reliable: true, topic, destinationIdentities: [hub] }).catch(() => {});
function quiet() { const mine = boss ? 1 : 0; for (const [n, t] of slots) t.setVolume(by || (tail && n === mine && (!floor || floor === me)) ? 0 : 1); }
function voiceOn() {
  if (!pub || !linked) { play('lost'); note = '아직 연결이 안 돼서 말이 안 나가요'; by = ''; held = false; return draw(); }
  if (floor && floor !== me && (floorBoss || !boss)) { refuse(); send('try'); by = ''; held = false; return; }
  clearTimeout(ending); clearTimeout(tailing); quiet(); pub.unmute(); tape(mic, '나'); granted = false; send('on');
  clearInterval(asking); let n = 0; asking = setInterval(() => { if (!by || granted || ++n > 8) return clearInterval(asking); send('on'); }, 400);
  play('start'); player?.pause(); draw();
}
function voiceOff() {
  cutTape(); if (!cutting) play('end'); tail = true; quiet(); draw(); clearTimeout(ending); clearTimeout(tailing);
  if (cutting) { pub?.mute(); tail = false; quiet(); return; }
  ending = setTimeout(() => { if (!by) { pub?.mute(); send('off'); } tailing = setTimeout(() => { tail = false; quiet(); }, 700); }, 180);
}
function refuse() { play('busy'); $('ptt').animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], 220); }
function cut() { cutting = true; talkOff(); cutting = false; refuse(); }
function jot(name, missed) { if (boss) log = [{ at: Date.now(), name, missed }, ...log].slice(0, 200); }
function onFloor(who, name, b) {
  const old = floor; floor = who; floorBoss = b; floorAt = now(); if (who === me) granted = true;
  if (who && who !== me && by && (b || !boss)) cut();
  if (!who && by && granted) { granted = false; send('on'); }
  if (old === who) return; quiet();
  const other = who && who !== me, before = old && old !== me;
  if (!by) { if (other) { play('start'); player?.pause(); const t = slots.get(b ? 1 : 0); if (t) tape(t.mediaStreamTrack, name); } else if (before) { play('end'); setTimeout(cutTape, 500, rec); } }
  speaker = other ? name : null; if (who) jot(who === me ? '나' : name, false); draw();
}

// ── 이음: 끊기면 저절로 다시 ──
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function ask(path, body) { const r = await fetch(path, { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(6000) }), j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(Error(j.error || '들어가지 못했어요'), { refused: r.status < 500 }); return j; }
async function stay() {
  let wait = 500; const my = ++link;
  while (run && my === link) {
    const was = linked;
    try { await once(my, () => { wait = 500; }); } catch (e) { if (e.refused) { if (my === link) { stop(e.message); } return; } console.warn(e); }
    if (my !== link) return;
    if (was || linked) play('lost'); linked = false; talkOff(); floor = ''; speaker = null; note = '다시 연결하는 중이에요'; draw();
    await sleep(wait); wait = Math.min(wait * 2, 4000);
  }
}
async function once(my, good) {
  const g = await ask('join', { name: mem.get('name'), code: mem.get('code'), device, channel });
  if (my !== link) return;
  ({ me, hub, boss, owner, makes } = g); lastCh = g.channels || 25; slots.clear(); floor = '';
  const r = room = new L.Room({ adaptiveStream: false, dynacast: false, reconnectPolicy: new L.DefaultReconnectPolicy([0, 300, 600, 1200, 2000]) }), gone = new Promise(ok => r.once('disconnected', ok));
  const listen = () => r.remoteParticipants.get(hub)?.trackPublications.forEach(t => t.setSubscribed(true));
  r.on('trackPublished', listen).on('trackSubscribed', (t, p) => { const n = +p.trackName.replace('slot-', ''); if (Number.isNaN(n)) return; slots.set(n, t); t.attach(); quiet(); })
    .on('trackUnsubscribed', t => t.detach().forEach(x => x.remove())).on('reconnecting', () => { linked = false; note = '다시 연결하는 중이에요'; talkOff(); draw(); }).on('reconnected', () => { if (stale()) return void r.disconnect(); linked = true; listen(); draw(); })
    .on('participantConnected', draw).on('participantDisconnected', draw)
    .on('dataReceived', (x, p, _, topic) => { if (p?.identity !== hub) return; let d; try { d = JSON.parse(new TextDecoder().decode(x)); } catch { return; }
      if (topic === 'floor') onFloor(d.who, d.name, d.boss); else if (topic === 'busy') { if (by) cut(); } else if (topic === 'missed') { jot(d.name, true); draw(); }
      else if (topic === 'chat') { if (!$('talks').hidden) news(); else if (d.who !== me) { unread++; draw(); } } else if (topic === 'gone') { if (!$('talks').hidden) news(); } });
  try {
    await r.connect(`ws://${location.hostname}:${g.port}`, g.token, { autoSubscribe: false }); listen();
    if (!mic || mic.readyState !== 'live') await openMic();
    // 끈 채로 올린다
    const t = new L.LocalAudioTrack(mic, undefined, true); await t.mute();
    pub = await r.localParticipant.publishTrack(t, { source: 'microphone', stopMicTrackOnMute: false, dtx: true, red: true, audioPreset: { maxBitrate: 32000 } });
    if (!pub.isMuted) await pub.mute();
    linked = true; note = ''; good(); draw(); await gone;
  } finally { pub = null; if (room === r) room = null; r.disconnect(); }
}
// 크게 끊겼다 이어지면 LiveKit이 마이크를 새로 올린다. 우리가 쥔 옛것을 켜도 말이 안 나가므로 처음부터 다시 잇는다
const stale = () => !!(room && pub && room.localParticipant.getTrackPublication('microphone') !== pub);
// 이어져 있어도 중계의 일꾼이 방에 없으면 아무 말도 오가지 않는다. 4초 넘게 없으면 처음부터 다시 잇는다
let hubLost = 0; setInterval(() => { if (run && linked && stale()) return void room.disconnect(); if (!run || !room || !linked || room.remoteParticipants.has(hub)) return void (hubLost = 0); if (!hubLost) hubLost = now(); else if (now() - hubLost > 4000) { hubLost = 0; console.warn('no hub, relink'); room.disconnect(); } }, 500);
function stop(msg) { run = false; link++; talkOff(); linked = false; room?.disconnect(); room = null; mic?.stop(); mic = null; pip?.close(); show('enter'); $('told').textContent = msg || ''; log = []; }
function tune(by) {
  if (mem.get('locked')) return say('채널이 잠겨 있어요. 가운데를 꾹 누르면 풀려요');
  const c = Math.min(lastCh, Math.max(1, channel + by)); if (c === channel) return; talkOff(); channel = c; unread = 0; mem.set('channel', c); linked = false; note = '채널을 바꾸는 중이에요'; draw(); if (!$('talks').hidden) fresh();
  clearTimeout(tune.t); link++; room?.disconnect(); tune.t = setTimeout(() => { if (run) stay(); }, 500);
}

// ── 다시 듣기: 이 컴퓨터에만 24시간 ──
const DAY = 864e5; let rec = null, missed = new Set(), player = null;
const db = new Promise((ok, no) => { const q = indexedDB.open('onjigi', 1); q.onupgradeneeded = () => q.result.createObjectStore('tape', { keyPath: 'at' }); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const store = async (mode, f) => { const s = (await db).transaction('tape', mode).objectStore('tape'), q = f(s); return new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); };
const sweep = () => store('readwrite', s => s.delete(IDBKeyRange.upperBound(Date.now() - DAY))).catch(() => {}); sweep(); setInterval(sweep, 6e5);
function tape(track, name) { cutTape(); if (!track) return; try { const m = new MediaRecorder(new MediaStream([track]), { audioBitsPerSecond: 32000 }), at = Date.now(), parts = []; m.ondataavailable = e => parts.push(e.data); m.onstop = () => { const secs = (Date.now() - at) / 1000; if (secs > .3) store('readwrite', s => s.put({ at, name, secs: Math.max(1, Math.round(secs)), blob: new Blob(parts, { type: m.mimeType }) })).then(() => { if (!$('replay').hidden) tapes(); }).catch(() => {}); }; m.start(); rec = m; } catch (e) { console.warn(e); } }
function cutTape(only) { if (only && only !== rec) return; if (rec?.state === 'recording') rec.stop(); rec = null; }
const hm = t => new Date(t).toLocaleTimeString('ko', { hour: '2-digit', minute: '2-digit', hour12: false });
async function tapes() {
  const l = (await store('readonly', s => s.getAll())).filter(x => Date.now() - x.at < DAY).reverse();
  $('tapes').replaceChildren(...l.length ? l.map(x => { const b = el('button', { className: 'item' }, el('b', { textContent: '▶ ' + x.name }), el('small', { textContent: `${new Date(x.at).getDate() === new Date().getDate() ? '오늘' : '어제'} ${hm(x.at)} · ${x.secs < 60 ? x.secs + '초' : Math.floor(x.secs / 60) + '분 ' + x.secs % 60 + '초'}` }));
    b.onclick = () => { const on = player?.at === x.at && !player.paused; player?.pause(); if (on || by || speaker) return; const u = URL.createObjectURL(x.blob), p = player = new Audio(u); p.at = x.at; const done = () => { b.firstChild.textContent = '▶ ' + x.name; URL.revokeObjectURL(u); }; p.onpause = p.onended = p.onerror = done; b.firstChild.textContent = '■ ' + x.name; p.play().catch(done); }; return b; }) : [el('div', { textContent: '아직 무전이 없어요' })]);
}

// ── 채팅 ──
let lines = []; const pics = new Map();
const head = (m = {}) => Object.fromEntries(Object.entries({ Name: mem.get('name'), Code: mem.get('code'), Device: device, Channel: channel, ...m }).map(([k, v]) => ['X-' + k, encodeURIComponent(v)]));
const oops = e => { $('told2').textContent = e.message?.startsWith('!') ? e.message.slice(1) : '보내거나 받지 못했어요. 잠깐 뒤에 다시 해 주세요'; };
const call = async (p, o = {}) => { const r = await fetch(p, { ...o, headers: head(o.more) }); if (!r.ok) throw Error('!' + ((await r.json().catch(() => ({}))).error || '하지 못했어요')); return r; };
let reads = [], answerTo = null; const cells = new Map();
async function pull(q, c = channel, seen = 0) { const j = await (await call(`chat?${q}&seen=${seen}`)).json(); if (c !== channel) return []; if (seen) marks(j.reads || [], j.gone || []); return j.lines; }
// 창이 앞에 있을 때만 읽은 것으로 센다
const seenNow = () => document.hasFocus() || pip ? Math.max(1, lines.at(-1)?.id ?? 0) : 0;
async function fresh() { lines = []; cells.clear(); reads = []; answer(null); $('lines').replaceChildren(); $('told2').textContent = ''; try { add(await pull('id=0&before=0', channel, seenNow())); } catch (e) { oops(e); } }
async function news(quiet) { try { add(await pull(`id=${lines.at(-1)?.id ?? 0}&before=0`, channel, seenNow())); } catch (e) { if (!quiet) oops(e); } }
setInterval(() => { if (run && linked && !$('talks').hidden) news(true); }, 15000);
const readers = x => { const n = x.who === me && !x.gone ? Math.max(0, reads.filter(r => r >= x.id).length - 1) : 0; return n ? ` · ${n}명 읽음` : ''; };
const headOf = x => `${x.who === me ? '나' : x.name + (x.boss ? ' · 총괄' : '')} ${hm(x.id)}${readers(x)}`;
function marks(rs, gone) {
  reads = rs; const g = new Set(gone); if (g.has(answerTo?.id)) answer(null);
  for (const x of lines) { const d = cells.get(x.id); let redo = false; if (g.has(x.id) && !x.gone) { Object.assign(x, { gone: true, text: '', file: '', re: null }); pics.delete(x.id); redo = true; } if (x.re && g.has(x.re.id) && x.re.text !== '지운 글') { x.re.text = '지운 글'; redo = true; }
    if (redo) { const n = item(x, false); d.replaceWith(n); } else if (x.who === me) d.querySelector('small').textContent = headOf(x); }
}
const brief = x => x.file ? (PICS.includes(x.type) ? '사진' : x.file) : x.text;
function answer(x) { answerTo = x; $('re').hidden = !x; if (x) { $('re').textContent = `${x.name}님에게 답장 ✕\n${brief(x)}`; $('text').focus(); } }
const blob = async l => { if (!pics.has(l.id)) pics.set(l.id, call('chat/file?id=' + l.id).then(r => r.blob()).then(b => new Blob([b], { type: PICS.includes(l.type) ? l.type : 'application/octet-stream' })).catch(e => { pics.delete(l.id); throw e; })); return pics.get(l.id); };
const PICS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const save = (b, n) => { const u = URL.createObjectURL(b); el('a', { href: u, download: n }).click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); };
// 글 속의 인터넷 주소만 누를 수 있게 한다. 나머지는 모두 글자 그대로
function dress(t) { const out = []; let at = 0; for (const m of t.matchAll(/https?:\/\/[^\s<>"]+/g)) { const u = m[0].replace(/[.,)!?]+$/, ''); out.push(t.slice(at, m.index), el('a', { href: u, textContent: u, target: '_blank', rel: 'noopener noreferrer' })); at = m.index + u.length; } out.push(t.slice(at)); return out; }
function item(x, end) {
  const b = $('lines'), m = x.who === me, d = el('div', { className: 'msg' + (m ? ' me' : '') }, el('small', { textContent: headOf(x) })); cells.set(x.id, d);
  if (!x.gone) { const acts = el('div', { className: 'acts', hidden: true }), go = (t, f) => acts.append(el('button', { type: 'button', textContent: t, onclick: () => { acts.hidden = true; f(); } }));
    go('답장', () => answer(x)); if (x.text) go('복사', () => navigator.clipboard.writeText(x.text).catch(oops)); const pack = () => lines.filter(y => x.pack && y.pack === x.pack && y.who === x.who && !y.gone); if (x.pack) go('묶음 모두 저장', async () => { for (const y of pack()) try { save(await blob(y), y.file); await new Promise(z => setTimeout(z, 300)); } catch (e) { return oops(e); } });
    if (m) go('지우기', async () => { if (!confirm('지울까요? 다른 사람 화면에서도 사라져요.')) return; try { await call('chat/drop?id=' + x.id, { method: 'POST' }); marks(reads, [x.id]); } catch (e) { oops(e); } });
    d.append(el('button', { type: 'button', className: 'dots', textContent: '⋯', ariaLabel: '답장, 복사, 지우기', onclick: () => { acts.hidden = !acts.hidden; } }), acts); }
  if (x.re) d.append(el('div', { className: 'quote', textContent: `${x.re.name}: ${x.re.text}` })); else d.append(el('br'));
  const body = el('div', { className: 'say' + (x.gone ? ' gone' : '') }, ...(x.gone ? ['지운 글이에요'] : dress(x.text || ''))); d.append(body);
  if (x.file) { if (PICS.includes(x.type)) { const i = el('img', { alt: x.file }); body.replaceWith(i); blob(x).then(z => { i.src = URL.createObjectURL(z); if (end) i.onload = () => { b.scrollTop = b.scrollHeight; }; }).catch(() => { i.alt = '사진을 못 받았어요'; }); i.onclick = () => view(x, i.src); } else { const k = el('button', { textContent: `📎 ${x.file} · 저장` }); k.onclick = () => blob(x).then(z => save(z, x.file)).catch(oops); body.replaceWith(k); } }
  return d;
}
function add(l, before) {
  const have = new Set(lines.map(x => x.id)); l = l.filter(x => !have.has(x.id)); if (!l.length) return; lines = [...lines, ...l].sort((a, b) => a.id - b.id);
  const b = $('lines'), end = b.scrollHeight - b.scrollTop - b.clientHeight < 80, high = b.scrollHeight, made = l.map(x => item(x, end));
  if (before) { b.prepend(...made); b.scrollTop = b.scrollHeight - high; } else { b.append(...made); if (end || l.at(-1).who === me) b.scrollTop = b.scrollHeight; }
}
async function view(x, src) { const d = $('big'), z = await blob(x), f = new File([z], x.file, { type: x.type }), share = navigator.canShare?.({ files: [f] }); d.replaceChildren(el('img', { src, alt: x.file }), el('div', { className: 'row' }, ...(share ? [el('button', { textContent: '공유', onclick: () => navigator.share({ files: [f] }).catch(() => {}) })] : []), el('button', { textContent: '저장', onclick: () => save(z, x.file) }), el('button', { textContent: '닫기', onclick: () => d.close() }))); d.showModal(); }
async function shrink(f) { if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return f; try { const i = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(i.width, i.height)), c = new OffscreenCanvas(Math.round(i.width * k), Math.round(i.height * k)), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); return new File([await c.convertToBlob({ type: 'image/jpeg', quality: .85 })], f.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }); } catch { return f; } }
async function give(l) { $('told2').textContent = ''; const pack = l.length > 1 ? `${Date.now()}-${device.slice(0, 8)}` : ''; for (let [i, f] of [...l].slice(0, 30).entries()) { $('told2').textContent = `보내는 중 ${i + 1} / ${Math.min(30, l.length)}`; try { f = await shrink(f); if (f.size > 30 << 20) throw Error('!30MB보다 큰 파일은 못 보내요'); const c = channel, j = await (await call('chat', { method: 'POST', body: f, more: { File: f.name, Type: f.type || 'application/octet-stream', ...(pack && { Pack: pack }) } })).json(); if (c === channel) add([j]); $('told2').textContent = ''; } catch (e) { return oops(e); } } }

// ── 번호 ──
let staff = true, firm = true;
async function nums(q) { $('told3').textContent = ''; $('told3').className = ''; try { const r = await ask('leads', { ...q, code: mem.get('code'), device }); cards(r.leads, r.base); rules(r.policy); return true; } catch (e) { $('told3').textContent = e.refused ? e.message : '중계와 이어지지 않았어요'; } }
function cards(l, base) { l = [...l]; if (base) l.push({ id: 'base', name: '처음 번호', code: base, until: 0, staff: true });
  $('cards').replaceChildren(...l.map(n => { const over = n.until && n.until < Date.now(), t = `ON-지기 무전 ${n.staff ? '근무자' : '총괄'} 번호: ${n.code}`; const b = (x, c, f) => el('button', { textContent: x, className: c, onclick: f });
    return el('div', { className: 'card' }, el('b', { textContent: `${n.staff ? '근무자' : '총괄'} · ${n.name}` }), ...(n.terms ? [el('small', { textContent: `${n.terms.map ? '무전과 지도' : '무전만'} · ${priceLine(n.terms.price)}` })] : []), el('div', { className: 'code', textContent: n.code.replace(/(...)/, '$1 ') }), el('div', { textContent: [n.company ? `다른 회사 · 지금 ${n.now || 0}명${n.seats ? ` / ${n.seats}명까지` : ''}` : '', n.who ? `쓰는 사람: ${n.who}` : ''].filter(Boolean).join('\n') }), el('small', { textContent: n.stop ? '끊었어요 · 지금은 쓸 수 없어요' : over ? '기간이 끝났어요' : n.until ? `${new Date(n.until).toLocaleString('ko', { dateStyle: 'medium', timeStyle: 'short' })}까지` : '기간 없음' }),
      el('div', { className: 'row' }, b('번호 복사', '', async e => { await navigator.clipboard.writeText(t); e.target.textContent = '복사했어요'; }), ...(over || n.id === 'base' ? [] : [b(n.stop ? '다시 쓰게 하기' : '끊기', n.stop ? '' : 'bad', () => { if (n.stop || confirm(`“${n.name}” 을 끊을까요? 들어와 있는 사람이 바로 나가요.`)) nums({ do: n.stop ? 'start' : 'stop', id: n.id }); })]), b('지우기', 'bad', () => { if (confirm(`“${n.name}” 번호를 지울까요? 들어와 있는 사람은 바로 나가게 돼요.`)) nums({ do: 'drop', id: n.id }); }))); })); }
const won = n => n.toLocaleString('ko') + '원', priceLine = p => `한 사람 하루 ${won(p.day)} · 한 달 ${won(p.month)} · 1년 계약 월 ${won(p.year)}`; let policy = null;
function rules(p) { policy = p?.radio ? p : null; $('rule').hidden = !p; if (!p) return; const t = (a, b) => [el('b', { textContent: a }), el('small', { textContent: b })];
  $('ruleText').replaceChildren(...(policy ? [...t('무전만', priceLine(p.radio)), ...t('무전과 지도', priceLine(p.map))] : t(p.map ? '무전과 지도' : '무전만', priceLine(p.price))), el('div', { textContent: p.text || '' })); $('ruleEdit').hidden = !policy; $('ruleForm').hidden = true; kind(firm); }
function form(s) { staff = s; $('form').hidden = false; $('kind').hidden = s; $('nameIs').textContent = s ? '근무자 번호 · 행사 이름' : '총괄 번호 · 회사나 총괄 이름'; kind(true); $('newName').focus(); }
function kind(f) { firm = f; $('seatsBox').hidden = $('useBox').hidden = staff || !f; if (policy) $('cost').textContent = priceLine($('useMap').checked ? policy.map : policy.radio); for (const b of $('kind').children) b.classList.toggle('new', !!b.dataset.firm === f); }

// ── 화면 ──
let hint = 0; function say(t) { note = t; draw(); clearTimeout(hint); hint = setTimeout(() => { note = ''; draw(); }, 2500); }
function show(id) { for (const p of document.querySelectorAll('.page')) p.hidden = p.id !== id; if (id === 'talks') { $('seat').after($('ptt')); document.body.classList.add('talking'); document.body.classList.toggle('tight', innerHeight < 620); } else { $('hear').after($('ptt')); document.body.classList.remove('tight', 'talking'); } if (id !== 'replay') player?.pause(); draw(); }
function draw() {
  const l = $('link'); l.className = 'link' + (linked ? ' ok' : ''); l.textContent = linked ? (boss ? '연결됨 · 총괄' : '연결됨') : note || '연결하는 중이에요';
  $('ch').textContent = String(channel).padStart(2, '0'); $('ch2').textContent = `채팅 · 채널 ${channel}`; $('lock').textContent = mem.get('locked') ? '🔒' : ''; $('less').disabled = channel <= 1; $('more').disabled = channel >= lastCh;
  $('who').textContent = micBad ? '말이 안 나가요\n마이크를 확인해 주세요' : by ? '지금 말하세요' : speaker ? `${speaker}\n말하는 중` : linked ? note : '';
  const p = room && linked ? [...room.remoteParticipants.values()].filter(x => x.identity !== hub).map(x => x.name || '이름 없음').sort() : [];
  $('people').textContent = !linked ? '' : p.length ? `함께 있는 사람 ${p.length}명 · ${p.join(', ')}` : '아직 다른 사람이 없어요';
  $('log').hidden = !boss; $('log').replaceChildren(...log.length ? log.map(x => el('div', { textContent: `${hm(x.at)}  ${x.name}${x.missed ? ' · 누르고 말 못 함' : ''}` })) : ['말한 사람이 여기에 차례로 남아요']);
  for (const b of [$('ptt'), pip?.document.getElementById('ptt2')]) if (b) { b.className = 'ptt' + (by ? ' talk' : linked ? '' : ' off'); b.textContent = by ? '말하는 중' : speaker ? `${speaker}\n말하는 중` : 'PTT'; }
  $('hear').textContent = '무전 다시 듣기'; $('chat').textContent = unread ? `채팅 · 새 글 ${unread}` : '채팅'; $('chat').className = unread ? 'new' : 'pale'; $('set').hidden = !makes; $('addBoss').hidden = !owner;
}
function hold(b, w) { b.onpointerdown = e => { if (e.button) return; e.preventDefault(); b.setPointerCapture(e.pointerId); press(); }; b.onpointerup = b.onpointercancel = release; b.oncontextmenu = e => e.preventDefault(); w.addEventListener('blur', () => { if (held) release(); }); }
function keys(w) { const typing = e => e.target.matches?.('input,textarea'); w.addEventListener('keydown', e => { if (!run || e.code !== 'Space' || typing(e)) return; e.preventDefault(); if (!e.repeat) press(); }, true); w.addEventListener('keyup', e => { if (!run || e.code !== 'Space' || typing(e)) return; e.preventDefault(); release(); }, true); }
hold($('ptt'), window); keys(window);
// 이어폰과 미디어 단추: 무엇을 눌러도 PTT
if (navigator.mediaSession) for (const k of ['play', 'pause', 'stop', 'nexttrack', 'previoustrack', 'seekforward', 'seekbackward']) try { navigator.mediaSession.setActionHandler(k, () => { navigator.mediaSession.playbackState = 'playing'; if (run) ear(); }); } catch {}
$('mini').onclick = async () => {
  if (pip) return pip.close();
  if (!window.documentPictureInPicture) return say('이 브라우저는 PTT만 띄우지 못해요. 크롬이나 엣지로 열어 주세요');
  try { pip = await documentPictureInPicture.requestWindow({ width: 240, height: 130 }); } catch { return; }
  const d = pip.document; d.title = 'ON-지기 무전'; d.documentElement.lang = 'ko'; d.head.append(document.querySelector('style').cloneNode(true)); const b = el('button', { id: 'ptt2' }); b.style.cssText = 'position:fixed;inset:6px;min-height:0;font-size:24px'; d.body.append(b); hold(b, pip); keys(pip);
  $('mini').textContent = 'PTT 창 닫기'; pip.addEventListener('pagehide', () => { if (held) release(); pip = null; $('mini').textContent = '내림 · PTT만 띄우기'; }); draw(); say('PTT가 위에 떴어요. 이 창은 아래로 내려도 돼요');
};
$('less').onclick = () => tune(-1); $('more').onclick = () => tune(1);
{ let t = 0, long = false; const b = $('lcd'); b.onpointerdown = () => { long = false; t = setTimeout(() => { long = true; mem.set('locked', mem.get('locked') ? '' : '1'); say(mem.get('locked') ? `채널 ${channel}번으로 잠갔어요` : '잠금을 풀었어요'); }, 600); }; b.onpointerup = b.onpointerleave = () => clearTimeout(t); b.onclick = () => { if (!long) say(mem.get('locked') ? '꾹 누르면 풀려요' : '꾹 누르면 잠겨요'); }; }
$('hear').onclick = () => { show('replay'); tapes(); }; $('chat').onclick = () => { unread = 0; show('talks'); fresh(); }; $('set').onclick = () => { $('form').hidden = true; show('numbers'); nums({ do: 'list' }); };
for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => show('radio');
$('end').onclick = () => { if (confirm('무전을 끌까요? 끄면 무전이 안 들려요.')) stop(); };
$('lines').onscroll = async () => { if ($('lines').scrollTop || !lines.length || add.busy) return; add.busy = true; try { add(await pull(`id=0&before=${lines[0].id}`), true); } catch {} add.busy = false; };
$('write').onsubmit = async e => { e.preventDefault(); const t = $('text').value.trim(); if (!t) return; const c = channel, to = answerTo; $('told2').textContent = ''; try { const j = await (await call('chat', { method: 'POST', body: t, ...(to && { more: { Re: to.id } }) })).json(); $('text').value = ''; answer(null); if (c === channel) add([j]); } catch (x) { oops(x); } };
$('re').onclick = () => answer(null); $('photo').onclick = () => { $('pick').accept = 'image/*'; $('pick').click(); }; $('file').onclick = () => { $('pick').accept = ''; $('pick').click(); }; $('pick').onchange = e => { const l = [...e.target.files]; e.target.value = ''; give(l); };
$('talks').ondragover = e => e.preventDefault(); $('talks').ondrop = e => { e.preventDefault(); if (e.dataTransfer.files.length) give(e.dataTransfer.files); };
$('addBoss').onclick = () => form(false); $('addStaff').onclick = () => form(true); for (const b of $('kind').children) b.onclick = () => kind(!!b.dataset.firm);
$('useRadio').onchange = $('useMap').onchange = () => kind(firm);
$('ruleEdit').onclick = () => { $('ruleEdit').hidden = true; $('ruleForm').hidden = false; for (const k of ['radio', 'map']) for (const u of ['day', 'month', 'year']) $(`${k}-${u}`).value = policy[k][u]; $('ruleSay').value = policy.text || ''; };
$('ruleForm').onsubmit = async e => { e.preventDefault(); const g = k => Object.fromEntries(['day', 'month', 'year'].map(u => [u, Math.round(+$(`${k}-${u}`).value) || 0])); if (await nums({ do: 'policy', policy: { radio: g('radio'), map: g('map'), text: $('ruleSay').value } })) $('told3').className = 'good', $('told3').textContent = '저장했어요. 이제부터 만드는 회사 번호에 쓰여요'; };
$('form').onsubmit = async e => { e.preventDefault(); const name = $('newName').value.trim(); if (!name) return void ($('told3').textContent = '이름을 적어 주세요'); if (await nums({ do: 'add', name, days: +$('days').value, staff, company: !staff && firm, map: $('useMap').checked, seats: !staff && firm ? +$('seats').value : 0 })) { $('form').hidden = true; $('newName').value = ''; } };
$('name').value = mem.get('name'); $('code').value = mem.get('code');
$('enter').onsubmit = async e => { e.preventDefault(); const n = $('name').value.trim(), c = $('code').value.trim(); if (!n) return void ($('told').textContent = '이름을 적어 주세요'); if (!/^\d{6}$/.test(c)) return void ($('told').textContent = '6자리 번호를 적어 주세요'); mem.set('name', n); mem.set('code', c);
  if (!navigator.mediaDevices) return void ($('told').textContent = '이 주소에서는 마이크를 쓸 수 없어요. 중계가 켜진 컴퓨터에서 http://localhost:7883 으로 열어 주세요');
  $('told').textContent = ''; $('go').disabled = true; try { await openSound(); await openMic(); } catch { $('told').textContent = '마이크를 허용해야 무전을 할 수 있어요. 주소 옆의 자물쇠를 눌러 마이크를 허용해 주세요'; return; } finally { $('go').disabled = false; }
  run = true; micBad = false; note = ''; show('radio'); stay(); };
addEventListener('beforeunload', e => { if (run) e.preventDefault(); }); addEventListener('online', () => { if (run && !linked) { link++; room?.disconnect(); stay(); } }); show('enter');
