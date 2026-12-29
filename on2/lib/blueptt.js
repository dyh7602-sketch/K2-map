// ON-지기2: 무선 PTT 단추(HB-6B 같은 것)를 앱 안에서 블루투스로 직접 찾아 연결한다.
// 휴대폰 블루투스 목록에 안 뜨는 단추도 크롬(안드로이드·노트북)은 찾을 수 있다. 아이폰 사파리는 안 된다.
// 단추마다 신호가 달라서, 처음 한 번 눌러 보면 그 신호를 배운다: 누를 때·뗄 때 다른 신호면 누르는 동안 말하기, 한 가지면 한 번 누르면 켜고 다시 누르면 끈다
/* 단추 회사마다 쓰는 칸이 달라서, 이름 붙은 칸(0xFExx·0xFFxx 전부)과 흔한 칸을 모두 열어 달라고 한다. 브라우저가 막는 칸(키보드 칸 등)은 저절로 빠진다 */
const SVCS = [...Array.from({ length: 512 }, (_, i) => 0xfe00 + i), 0xae00, 0xae30, 0x1910, 0x180f, 0x180a, '6e400001-b5a3-f393-e0a9-e50e24dcca9e', '0000ae00-0000-1000-8000-00805f9b34fb'];
const short = u => /^0000([0-9a-f]{4})-0000-1000-8000-00805f9b34fb$/.test(u) ? u.slice(4, 8).toUpperCase() : u.slice(0, 8);
const KEY = 'on2-blueptt', hex = dv => [...new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength)].map(b => b.toString(16).padStart(2, '0')).join('');
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; } }, save = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* 이 휴대폰에만 */ } };
/** 블루투스로 단추를 찾을 수 있는 브라우저인가 */
export const blueCan = () => !!globalThis.navigator?.bluetooth?.requestDevice;
/** 받은 신호 묶음 → 단추의 방식. 2.5초 안에 다른 두 신호(누름·뗌)면 hold, 한 가지면 tap */
export function blueLearn(vals) { const l = vals.filter((v, i) => i === 0 || v !== vals[i - 1]); if (!l.length) return null; return l.length >= 2 && l[0] !== l[1] ? { mode: 'hold', down: l[0], up: l[1] } : { mode: 'tap', tap: l[0] }; }
/** 배운 방식으로 신호 하나를 읽는다 → 'down' | 'up' | 'tap' | null */
export function blueRead(map, v) { if (!map) return null; if (map.mode === 'hold') return v === map.down ? 'down' : v === map.up ? 'up' : null; return v === map.tap ? 'tap' : null; }
/** 연결 관리. on: { down, up, tap, state(글, 연결됨?) } */
export function bluePtt(on) {
  let dev = null, map = load()?.map ?? null, learn = null, joined = false, tries = 0, diag = '', lastSig = null;
  const say = (t, ok = joined) => on.state?.(t, ok), name = () => dev?.name || load()?.name || '무선 단추';
  const got = (v, from) => { lastSig = { v, at: Date.now(), from }; if (!map && !learn) learn = []; on.seen?.(v); if (learn) { learn.push(v); if (learn.length === 1) setTimeout(() => { const m = blueLearn(learn); learn = null; if (!m) return; map = m; save({ map, name: name(), id: dev?.id }); say(m.mode === 'hold' ? `${name()}: 누르고 있는 동안 말하고, 떼면 보내요. 이제 써 보세요.` : `${name()}: 한 번 누르면 말하기가 켜지고, 다시 누르거나 5초 동안 말이 없으면 꺼져요. 이제 써 보세요.`); }, 2500); return; } const k = blueRead(map, v); if (k) on[k]?.(); else say(`${name()}에서 모르는 신호가 왔어요(${v.slice(0, 16)}). [다시 배우기]를 눌러 주세요.`); };
  async function join() {
    const s = await dev.gatt.connect(); let n = 0, all = 0, svcs = []; try { svcs = await s.getPrimaryServices(); } catch { /* 아는 칸이 없다 */ }
    for (const sv of svcs) { let chs = []; try { chs = await sv.getCharacteristics(); } catch { continue; } all += chs.length; for (const c of chs) if (c.properties.notify || c.properties.indicate) { try { await c.startNotifications(); const from = `${short(sv.uuid)}/${short(c.uuid)}`; c.addEventListener('characteristicvaluechanged', e => got(hex(e.target.value), from)); n++; } catch { /* 이 칸은 못 듣는다 */ } } }
    diag = `칸 ${svcs.length}개(${svcs.map(x => short(x.uuid)).join(', ') || '없음'}) · 신호 받는 칸 ${n}개/${all}개`; joined = n > 0; tries = 0; if (!n) { say(`${name()}에 연결은 됐는데 단추 신호를 받을 칸이 없어요. 이 단추는 전용 무전기·전용 앱에서만 쓰는 방식이라 ON-지기에서는 못 쓸 수 있어요.`, false); try { dev.gatt.disconnect(); } catch { /* 이미 끊김 */ } return false; }
    save({ map, name: name(), id: dev.id }); say(map ? `${name()} 연결됐어요. 단추를 누르고 말하세요.` : `${name()} 연결됐어요. 이제 단추를 한 번 눌렀다 떼 주세요. 신호를 배울게요.`, true); if (!map) learn = []; return true;
  }
  const lost = () => { joined = false; say(`${name()} 연결이 끊겼어요. 다시 잇는 중이에요.`, false); if (tries++ < 20) setTimeout(() => dev && join().catch(lost), Math.min(30000, 2000 * tries)); else say(`${name()}이 꺼졌거나 멀어요. 단추를 켜고 [무선 PTT 찾기]를 다시 눌러 주세요.`, false); };
  return {
    get on() { return joined; }, /** 진단: 찾은 칸과 마지막 신호 */ get diag() { return diag + (lastSig ? ` · 마지막 신호 ${lastSig.v.slice(0, 16)} (${lastSig.from}, ${Math.round((Date.now() - lastSig.at) / 1000)}초 전)` : joined ? ' · 아직 받은 신호 없음' : ''); }, get name() { return name(); }, get learned() { return !!map; },
    /** 버튼을 눌러서 부른다(브라우저가 기기 고르는 창을 띄운다) */
    async find() { if (!blueCan()) return say('이 휴대폰 브라우저는 블루투스 단추를 직접 찾을 수 없어요. 안드로이드 크롬에서 열어 주세요(아이폰은 안 돼요).', false);
      try { dev = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SVCS }); } catch (e) { return say(e?.name === 'NotFoundError' ? '단추를 고르지 않았어요. 단추를 켜고(불빛이 깜빡이게) 다시 찾아 주세요. 목록에 안 나오면 이 단추는 휴대폰과 짝지을 수 없는 종류예요.' : '블루투스를 켜고 위치 권한을 허락한 뒤 다시 찾아 주세요.', false); }
      dev.addEventListener('gattserverdisconnected', lost); say(`${name()}에 연결하는 중…`, false); try { await join(); } catch { say(`${name()}에 연결하지 못했어요. 단추를 껐다 켜고 다시 찾아 주세요.`, false); } },
    /** 앱을 다시 열었을 때: 전에 허락한 단추면 저절로 잇는다(되는 크롬에서만) */
    async again() { const was = load(); if (!was?.id || !navigator.bluetooth?.getDevices) return false; try { dev = (await navigator.bluetooth.getDevices()).find(d => d.id === was.id) ?? null; if (!dev) return false; dev.addEventListener('gattserverdisconnected', lost); return await join(); } catch { return false; } },
    relearn() { map = null; learn = joined ? [] : null; save({ map: null, name: name(), id: dev?.id }); say(joined ? '단추를 한 번 눌렀다 떼 주세요. 신호를 배울게요.' : '먼저 [무선 PTT 찾기]로 단추를 연결해 주세요.'); },
    forget() { map = null; learn = null; joined = false; try { dev?.removeEventListener('gattserverdisconnected', lost); dev?.gatt?.disconnect(); } catch { /* 이미 끊김 */ } dev = null; try { localStorage.removeItem(KEY); } catch { /* 없음 */ } say('무선 PTT 단추를 쓰지 않아요.', false); },
  };
}
