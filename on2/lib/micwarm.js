// ON-지기2: PTT를 누르자마자 목소리를 받게(사용자 말, 2026-12-29).
// 손이 닿는 순간 마이크와 소리 처리 상자를 함께 열고, 그때부터 들어온 소리를 모아 둔다. PTT가 정말 눌리면 모아 둔 소리부터 보낸다.
// 무전이 끝나도 keep(20초) 동안 열어 두어 이어지는 무전은 기다림 없이 바로 잡는다. 열어 둔 동안의 소리는 어디에도 보내지 않고,
// 다음에 누를 때 지운 뒤 그 순간부터 다시 모은다(누르기 전의 말은 나가지 않는다).
const TAP = `registerProcessor('airw', class extends AudioWorkletProcessor { process(i) { const c = i[0][0]; if (c) this.port.postMessage(c.slice()); return true; } })`;
export function micWarm({ open, keep = 20000, armWait = 1500, maxSecs = 2 }) {
  let cur = null, holding = false;
  const ios = () => /iPhone|iPad|Macintosh/.test(globalThis.navigator?.userAgent ?? '') && 'ontouchend' in globalThis;
  const shut = c => { if (!c) return; clearTimeout(c.timer); c.dead = true; if (cur === c) cur = null; c.ready.then(() => { c.stream?.getTracks().forEach(t => t.stop()); c.ctx?.close().catch(() => {}); }, () => { c.ctx?.close?.().catch?.(() => {}); }); };
  const later = (c, ms) => { clearTimeout(c.timer); c.timer = setTimeout(() => { if (c.busy) return; if (holding) return rest(c); shut(c); }, ms); };
  /* 잠긴 동안: 닫지 않고 마이크 줄만 뽑아 둔다. 뽑아 둔 동안의 소리는 들어오지도, 모이지도 않는다 */ const rest = c => { c.idle = true; c.buf.length = 0; c.n = 0; c.keepTill = 0; try { c.src?.disconnect(); } catch { /* 이미 뽑혔다 */ } }, wake = c => { if (!c.idle) return; c.idle = false; c.buf.length = 0; c.n = 0; c.ctx?.resume?.()?.catch?.(() => {}); if (c.src && c.node) c.src.connect(c.node); };
  const build = () => {
    const c = { ctx: null, stream: null, node: null, buf: [], n: 0, src: null, idle: false, fn: null, busy: false, timer: null, dead: false };
    const room = () => Math.round((c.ctx?.sampleRate ?? 48000) * maxSecs);
    const on = x => { if (c.fn) return c.fn(x); if (c.idle) return; c.buf.push(x); c.n += x.length; while (c.n - c.buf[0].length > room()) c.n -= c.buf.shift().length; };
    const kit = () => { const ctx = new AudioContext(), u = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' })); return { ctx, ok: Promise.resolve(ctx.audioWorklet?.addModule(u)).then(() => !!ctx.audioWorklet, () => false).finally(() => URL.revokeObjectURL(u)) }; };
    c.ready = (async () => {
      /* 아이폰은 마이크가 열린 뒤에 만들어야 소리가 맞다. 그 밖에는 마이크를 기다리는 동안 미리 만든다 */ let k = ios() ? null : kit();
      try { c.stream = await open(); } catch (e) { k?.ctx.close().catch(() => {}); throw e; }
      if (c.dead) { c.stream.getTracks().forEach(t => t.stop()); k?.ctx.close().catch(() => {}); throw new Error('closed'); }
      k ??= kit(); c.ctx = k.ctx; c.ctx.resume?.();
      const src = c.src = c.ctx.createMediaStreamSource(c.stream);
      try { if (!await k.ok) throw new Error('no worklet'); c.node = new AudioWorkletNode(c.ctx, 'airw'); c.node.port.onmessage = e => on(e.data); } catch { c.node = c.ctx.createScriptProcessor(2048, 1, 1); c.node.onaudioprocess = e => on(e.inputBuffer.getChannelData(0).slice()); }
      const mute = c.ctx.createGain(); mute.gain.value = 0; c.node.connect(mute).connect(c.ctx.destination); if (!c.idle) src.connect(c.node); c.open = true; return c;
    })();
    c.ready.catch(() => { if (cur === c) cur = null; });
    return c;
  };
  return {
    /** 손이 닿았다: 열어 두었으면 모은 것을 지우고 지금부터 다시 모은다. 아니면 새로 연다. 안 쓰면 armWait 뒤(열어 둔 시간이 남았으면 그때) 닫는다 */
    arm() { const c = cur; if (c && !c.dead) { /* 앞 누르기가 여는 중인 마이크: 새 누르기가 이어받게 지금부터 다시 모은다 */ if (c.busy) { if (!c.open) { c.buf.length = 0; c.n = 0; } return; } wake(c); c.buf.length = 0; c.n = 0; c.armAt = Date.now(); if (!c.keepTill || c.keepTill - Date.now() < armWait) later(c, armWait); return; } cur = build(); cur.armAt = Date.now(); later(cur, armWait); },
    /** PTT가 정말 눌렸다 → { stream, ctx, take(), feed(fn), done() } 또는 null */
    async take() {
      const c = cur; if (!c || c.dead || c.busy && c.open) return null; const own = c.own = {}; clearTimeout(c.timer); wake(c); c.busy = true; /* 받는 동안 다른 데서 못 가져가게. 모으기는 이어 간다 */
      try { await c.ready; } catch { c.busy = false; return null; } if (c.dead || c.own !== own) return null;
      return { stream: c.stream, ctx: c.ctx, /** 누른 순간부터 모은 소리 */ take: () => { const x = c.buf.splice(0); c.n = 0; return x; }, feed: fn => { c.fn = fn; },
        /** 무전이 끝났다: 보내기를 멈추고 keep 동안 열어 둔다 */ done: () => { if (c.dead) return; c.fn = null; c.busy = false; c.buf.length = 0; c.n = 0; c.keepTill = Date.now() + keep; later(c, keep); } };
    },
    /** 화면을 잠갔다: 누르는 순간 새로 만들 것이 없게 미리 만들어 둔다. 화면을 켜면 예전처럼 닫는다 (사용자 말, 2027-01-02) */ hold(v) { if (v === holding) { if (v && !cur) { cur = build(); rest(cur); } return; } holding = v; if (v) { if (!cur) { cur = build(); rest(cur); } } else if (cur?.idle) shut(cur); },
    /** 다른 일이 마이크를 쓰려 한다: 바로 닫는다 */ close() { const c = cur; if (!c || c.busy || c.keepTill > Date.now()) return; if (holding) rest(c); else shut(c); },
    /** 전화가 왔다: 말하는 중이 아니면 열어 둔 것도 닫는다 */ cut() { const c = cur; if (c && !c.busy) shut(c); },
    /** 열어 둔 마이크를 다른 담기에 나눠 준다(복제라서 그쪽이 닫아도 여기는 그대로) */ async clone() { const c = cur; if (!c || c.dead) return null; try { await c.ready; } catch { return null; } if (c.dead) return null; if (!c.busy) later(c, c.keepTill ? Math.max(armWait, c.keepTill - Date.now()) : armWait); return c.stream.clone(); },
    get warm() { return !!cur && !cur.dead; },
  };
}
