// 목소리만 온 무전을 글로 바꾼다: 상황실 컴퓨터의 크롬이 담긴 목소리를 듣고 적는다(135부터). 마이크는 켜지 않는다
/** 담긴 소리를 글로 바꿀 수 있는 브라우저인가. 옛 브라우저와 휴대폰은 소리 대신 마이크를 켜 버리므로 쓰지 않는다 */
export const canText = (ua = navigator.userAgent, touch = matchMedia('(pointer: coarse)').matches) => !touch && !/Android|iPhone|iPad|Mobile/.test(ua) && Number(/Chrome\/(\d+)/.exec(ua)?.[1] ?? 0) >= 135;
/** 목소리(data:) → 글. Rec: 말을 글로 바꾸는 것 · stop: 그만두라는 신호(AbortSignal) */
export async function textOf(url, { Rec, stop = null, limit = 50000 }) {
  const ctx = new AudioContext(); try {
    if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise(ok => setTimeout(ok, 800))]); if (ctx.state !== 'running') throw new Error('소리 길이 잠들어 있음');
    const buf = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer()), out = ctx.createMediaStreamDestination(), src = ctx.createBufferSource(); src.buffer = buf; src.connect(out);
    return await new Promise((ok, no) => { const r = new Rec(); let text = '', done = false; const end = () => { if (done) return; done = true; clearTimeout(timer); try { src.stop(); } catch { /* 이미 끝났다 */ } stop?.aborted ? no(new Error('그만')) : ok(text.trim()); }, timer = setTimeout(() => { try { r.abort(); } catch { /* 끝났다 */ } end(); }, Math.min(limit, buf.duration * 1000 + 8000));
      stop?.addEventListener('abort', () => { try { r.abort(); } catch { /* 끝났다 */ } end(); }); r.lang = 'ko-KR'; r.continuous = true; r.interimResults = true; r.onresult = e => { text = [...e.results].map(x => x[0]?.transcript ?? '').join(' ').replace(/\s+/g, ' '); }; r.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') console.warn('글로 바꾸기', e.error); }; r.onend = end;
      src.onended = () => setTimeout(() => { try { r.stop(); } catch { end(); } setTimeout(end, 3000); }, 900); try { r.start(out.stream.getAudioTracks()[0]); src.start(ctx.currentTime + .4); } catch (e) { done = true; clearTimeout(timer); no(e); } });
  } finally { ctx.close().catch(() => {}); }
}
