// 온지기 화면이 찾는 위치를 앱이 대신 준다. 화면을 꺼도 끊기지 않는다
(() => {
  if (!window.OnjigiApp || window.top !== window) return;
  const app = window.OnjigiApp, say = m => app.postMessage(JSON.stringify(m));
  const watches = new Map(), once = new Set();
  let seq = 0, last = null, on = false;
  const sync = () => { const want = watches.size > 0 || once.size > 0; if (want !== on) { on = want; say({ do: 'geo', on }); } };
  const give = (f, v) => { if (typeof f === 'function') try { f(v); } catch (e) { setTimeout(() => { throw e; }); } };
  const end = o => { clearTimeout(o.timer); once.delete(o); };
  const fix = p => {
    last = { coords: { latitude: p.lat, longitude: p.lng, accuracy: p.acc, altitude: p.alt ?? null, altitudeAccuracy: p.altAcc ?? null, heading: p.head ?? null, speed: p.speed ?? null }, timestamp: p.at };
    for (const o of [...once]) { end(o); give(o.ok, last); }
    for (const w of [...watches.values()]) give(w.ok, last);
    sync();
  };
  const fail = code => {
    const e = { code, message: '', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 };
    for (const o of [...once]) { end(o); give(o.no, e); }
    for (const w of [...watches.values()]) give(w.no, e);
    if (code === 1) { on = false; if (watches.size) setTimeout(sync, 30000); } else sync();
  };
  const geo = {
    getCurrentPosition(ok, no, opt = {}) {
      if (last && Date.now() - last.timestamp <= (opt.maximumAge ?? 0)) return void setTimeout(() => give(ok, last));
      const o = { ok, no }; if (Number.isFinite(opt.timeout)) o.timer = setTimeout(() => { once.delete(o); give(no, { code: 3, message: '', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }); sync(); }, opt.timeout);
      once.add(o); sync();
    },
    watchPosition(ok, no, opt = {}) {
      const id = ++seq; watches.set(id, { ok, no });
      if (last && Date.now() - last.timestamp <= Math.max(opt.maximumAge ?? 0, 2000)) setTimeout(() => { if (watches.has(id)) give(ok, last); });
      sync(); return id;
    },
    // 다시 켜려고 잠깐 끄는 일이 잦다. 바로 끄지 않고 조금 기다린다
    clearWatch(id) { if (watches.delete(id)) setTimeout(sync, 1500); },
  };
  Object.defineProperty(navigator, 'geolocation', { configurable: true, get: () => geo });
  // 내려받을 파일의 이름을 적어 둔다
  let name = ''; const keep = a => { if (a?.hasAttribute?.('download')) name = a.getAttribute('download') || ''; };
  const click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { keep(this); return click.call(this); };
  addEventListener('click', e => keep(e.target?.closest?.('a[download]')), true);
  window.onjigiSave = async url => {
    const n = name; name = '';
    try { const b = await (await fetch(url)).blob(), r = new FileReader(); r.onload = () => say({ do: 'save', name: n, type: b.type, data: String(r.result).split(',')[1] ?? '' }); r.readAsDataURL(b); } catch { say({ do: 'saveFail' }); }
  };
  // 앱의 새 무전이 켜져 있으면 화면 안의 옛 PTT 단추만 감춘다 (소리 단추는 두고, PTT는 그대로 있고 안 보이기만 한다)
  const radio = on => {
    if (!document.head) return void addEventListener('DOMContentLoaded', () => radio(on), { once: true });
    let s = document.getElementById('onjigiAppStyle'); if (!s) { s = document.createElement('style'); s.id = 'onjigiAppStyle'; document.head.append(s); }
    s.textContent = on ? '#pttAll,#pttMe{display:none!important}' : '';
  };
  app.onmessage = e => { const m = JSON.parse(e.data); if (m.fix) fix(m.fix); else if (m.fail) fail(m.fail); else if ('radio' in m) radio(m.radio); };
  window.onjigiApp = true;
  say({ do: 'hello' });
})();
