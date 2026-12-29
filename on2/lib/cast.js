// 실시간 영상: 근무자 휴대폰에서 상황실로 바로 보낸다(WebRTC). 가운데 저장소에는 연결 쪽지만 잠깐 남는다. 상황실이 본 것은 상황실 휴대폰의 보관함에만 담는다(lib/reel.js).
// 두 휴대폰이 서로의 주소를 알아내는 데 무료 공개 서버를 쓴다. 통신망이 직접 잇는 것을 막으면, 이미 쓰는 저장소를 거쳐 한 장씩 보낸다(relay)
const ICE = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }], bundlePolicy: 'max-bundle' };
/** 연결할 길을 다 찾을 때까지(길어도 1.5초) 기다린 뒤 쪽지 하나로 보낸다 */
const gathered = pc => pc.iceGatheringState === 'complete' ? Promise.resolve() : new Promise(ok => { let t = setTimeout(ok, 1500); pc.addEventListener('icecandidate', e => { /* 바깥 주소를 하나 알아냈으면 더 기다리지 않는다 */ if (/ typ srflx /.test(e.candidate?.candidate ?? '')) { clearTimeout(t); t = setTimeout(ok, 120); } }); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });
const state = (pc, fn) => pc.addEventListener('connectionstatechange', () => fn(pc.connectionState));

/** 상황실: 받기만 한다. 카메라와 마이크는 켜지 않는다 */
export async function viewer(onStream, onState) {
  const pc = new RTCPeerConnection(ICE), stream = new MediaStream();
  for (const kind of ['video', 'audio']) pc.addTransceiver(kind, { direction: 'recvonly' });
  pc.ontrack = e => { stream.addTrack(e.track); onStream(stream); }; state(pc, onState);
  await pc.setLocalDescription(await pc.createOffer()); await gathered(pc);
  return { sdp: pc.localDescription.sdp, accept: sdp => pc.signalingState === 'have-local-offer' ? pc.setRemoteDescription({ type: 'answer', sdp }) : null, close: () => pc.close() };
}
/** 근무자: 자기가 켠 영상만 보낸다. 받는 쪽에서 보내는 영상이나 소리는 받지 않는다 */
export async function sender(stream, offer, onState) {
  const pc = new RTCPeerConnection(ICE); state(pc, onState);
  await pc.setRemoteDescription({ type: 'offer', sdp: offer });
  for (const t of pc.getTransceivers()) { const track = stream.getTracks().find(x => x.kind === t.receiver.track.kind); if (track) { await t.sender.replaceTrack(track); t.direction = 'sendonly'; } else t.direction = 'inactive'; }
  await pc.setLocalDescription(await pc.createAnswer());
  for (const s of pc.getSenders()) if (s.track?.kind === 'video') { const p = s.getParameters(); if (p.encodings?.[0]) { p.encodings[0].maxBitrate = 800000; p.encodings[0].maxFramerate = 24; /* 통신이 약하면 뚝뚝 끊기는 대신 조금 흐리게 */ p.degradationPreference = 'maintain-framerate'; try { s.track.contentHint = 'motion'; } catch { /* 옛 브라우저 */ } await s.setParameters(p).catch(() => {}); } }
  await gathered(pc);
  return { sdp: pc.localDescription.sdp, swap: track => pc.getSenders().find(s => s.track?.kind === track.kind)?.replaceTrack(track), close: () => pc.close() };
}
// ---- 저장소를 거쳐 보내기: 앞 장을 덮어쓰므로 마지막 한 장만 잠깐 있고, 끝내면 지운다 ----
export const RELAY = 'relay', RELAY_MAX = 6e5; // 무료로 받을 수 있는 양을 아끼려고 한 번에 10분까지
const GAP = 350, LIMIT = 36000, base64 = async blob => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
/** 근무자: 화면 한 장(1초에 두세 번)과 2초짜리 소리를 차례로 올린다. put(이름, 글)은 다 올라가면 끝난다 */
export function relaySender(video, stream, put) {
  let stop = false, n = 0, quality = .5, rec = null, timer = null; const canvas = document.createElement('canvas');
  const frame = async () => {
    if (stop) return; const from = Date.now(); let wait = GAP;
    try { if (video.videoWidth) { const k = Math.min(1, 400 / Math.max(video.videoWidth, video.videoHeight)); canvas.width = Math.round(video.videoWidth * k); canvas.height = Math.round(video.videoHeight * k); canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height); const img = canvas.toDataURL('image/jpeg', quality); if (img.length > LIMIT) quality = Math.max(.15, quality - .1); else await put('', JSON.stringify({ n: ++n, img })); } } catch { wait = 1500; }
    if (!stop) timer = setTimeout(frame, Math.max(60, wait - (Date.now() - from)));
  };
  const sound = () => {
    const mic = stream.getAudioTracks().filter(t => t.readyState === 'live'), type = globalThis.MediaRecorder && ['audio/webm;codecs=opus', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t)); if (stop || !mic.length || !type) return;
    try { const r = rec = new MediaRecorder(new MediaStream(mic), { mimeType: type, audioBitsPerSecond: 24000 }), no = Date.now(); r.ondataavailable = async e => { if (stop || !e.data.size) return; const d = await base64(e.data); if (!stop && d.length < 40000) put('a', JSON.stringify({ n: no, d })).catch(() => {}); }; r.onstop = sound; r.start(); setTimeout(() => { if (r.state === 'recording') r.stop(); }, 2000); } catch { /* 소리를 못 담아도 화면은 보낸다 */ }
  };
  frame(); sound();
  return { on: true, relay: true, swap() {}, close() { if (stop) return; stop = true; clearTimeout(timer); if (rec?.state === 'recording') rec.stop(); for (const x of ['', 'a']) put(x, null).catch(() => {}); } };
}
/** 상황실: 올라온 화면과 소리를 차례로 틀어 준다 */
export function relayViewer(img, isMuted, onBlocked = () => {}) {
  let ctx = null, gain = null, next = 0, seen = 0, heard = 0; const read = s => { try { return typeof s === 'string' ? JSON.parse(s) : null; } catch { return null; } };
  return {
    at: 0,
    take(picture, sound) {
      const p = read(picture), a = read(sound); if (p?.n > seen && /^data:image\/jpeg;base64,/.test(p.img)) { seen = p.n; img.src = p.img; this.at = Date.now(); }
      if (a?.n > heard) { heard = a.n; this.play(a.d).catch(() => {}); }
    },
    async play(d) {
      if (isMuted()) return; if (!ctx) { ctx = new AudioContext(); gain = ctx.createGain(); gain.connect(ctx.destination); } if (ctx.state === 'suspended') await Promise.race([ctx.resume(), new Promise(ok => setTimeout(ok, 300))]); if (ctx.state !== 'running') return onBlocked(); // 화면을 한 번도 안 눌렀으면 휴대폰이 소리를 막는다
      const buf = await ctx.decodeAudioData(Uint8Array.from(atob(d), c => c.charCodeAt(0)).buffer), src = ctx.createBufferSource(); src.buffer = buf; src.connect(gain); if (next < ctx.currentTime || next > ctx.currentTime + 5) next = ctx.currentTime + .15; src.start(next); next += buf.duration; this.sound = (this.sound ?? 0) + 1;
    },
    mute(on) { if (gain) gain.gain.value = on ? 0 : 1; }, close() { ctx?.close(); ctx = null; },
  };
}
/** 저장소에 있는 것에서 지금 켜져 있는 실시간 영상만 뽑는다 */
export const liveCasts = tree => Object.entries(tree ?? {}).flatMap(([site, people]) => Object.entries(people ?? {}).filter(([, c]) => c?.on?.at).map(([id, c]) => ({ site, id, at: c.on.at, ans: c.ans ?? {} })));
