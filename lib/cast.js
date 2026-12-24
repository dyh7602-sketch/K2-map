// 실시간 영상: 근무자 휴대폰에서 상황실로 바로 보낸다(WebRTC). 가운데 저장소에는 연결 쪽지만 잠깐 남고 영상과 소리는 저장하지 않는다.
// 두 휴대폰이 서로의 주소를 알아내는 데 무료 공개 서버를 쓴다. 중계 서버(유료)는 쓰지 않아서 통신망에 따라 연결이 안 될 수 있다
const ICE = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }] };
/** 연결할 길을 다 찾을 때까지(길어도 2.5초) 기다린 뒤 쪽지 하나로 보낸다 */
const gathered = pc => pc.iceGatheringState === 'complete' ? Promise.resolve() : new Promise(ok => { const t = setTimeout(ok, 2500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });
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
  for (const s of pc.getSenders()) if (s.track?.kind === 'video') { const p = s.getParameters(); if (p.encodings?.[0]) { p.encodings[0].maxBitrate = 700000; await s.setParameters(p).catch(() => {}); } }
  await gathered(pc);
  return { sdp: pc.localDescription.sdp, swap: track => pc.getSenders().find(s => s.track?.kind === track.kind)?.replaceTrack(track), close: () => pc.close() };
}
/** 저장소에 있는 것에서 지금 켜져 있는 실시간 영상만 뽑는다 */
export const liveCasts = tree => Object.entries(tree ?? {}).flatMap(([site, people]) => Object.entries(people ?? {}).filter(([, c]) => c?.on?.at).map(([id, c]) => ({ site, id, at: c.on.at, ans: c.ans ?? {} })));
