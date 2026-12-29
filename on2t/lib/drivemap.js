// 달리는 길의 제한속도와 앞에 있는 고정 단속 카메라. OpenStreetMap 자료를 Overpass(무료, 함께 쓰는 서비스)에서 받는다
// 내 위치를 그대로 보내지 않고 약 4km 네모 칸으로만 묻고, 받은 칸은 30일 동안 다시 묻지 않는다. 봉사자들이 적은 지도라 빠지거나 옛것일 수 있다
import { distance } from './geo.js';
const KEEP = 30 * 864e5, CELL = .04, DAY_MAX = 80, BOX = 'on2t-road', KEY = 'on2t-road';
const cell = v => Math.floor(v / CELL + 1e-9), rad = Math.PI / 180, turn = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
export const roadCell = p => `${cell(p.lat)}/${cell(p.lng)}`;
export function bearing(a, b) { const k = Math.cos(a.lat * rad); return (Math.atan2((b.lng - a.lng) * k, b.lat - a.lat) / rad + 360) % 360; }
/** 앞으로 m미터 간 자리 */
export const ahead = (p, dir, m) => ({ lat: p.lat + Math.cos(dir * rad) * m / 111320, lng: p.lng + Math.sin(dir * rad) * m / (111320 * Math.cos(p.lat * rad)) });
export function roadAsk(key) { const [a, b] = key.split('/').map(Number), q = `(${(a * CELL).toFixed(3)},${(b * CELL).toFixed(3)},${((a + 1) * CELL).toFixed(3)},${((b + 1) * CELL).toFixed(3)})`; return `[out:json][timeout:20];(node["highway"="speed_camera"]${q};relation["type"="enforcement"]${q};);out geom qt 500;way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified)(_link)?$"][~"^maxspeed(:forward|:backward)?$"~"^[0-9]"]${q};out geom qt 4000;`; }
const kmh = v => { const m = /^(\d{2,3})(?:\s*km\/h)?$/.exec(String(v ?? '').trim()), n = m ? +m[1] : 0; return n >= 20 && n <= 120 ? n : 0; }, at5 = v => +v.toFixed(5);
/** 저장소의 답 → { ways: [{ f 가는 쪽 제한, b 오는 쪽 제한, one, p: [[위도, 경도]] }], cams: [{ lat, lng, v 제한속도 | 0, s 신호 단속 }] } */
export function roads(json) {
  const ways = [], cams = []; for (const e of json?.elements ?? []) { const t = e.tags ?? {};
    if (e.type === 'way' && e.geometry) { const v = kmh(t.maxspeed), f = kmh(t['maxspeed:forward']) || v, b = kmh(t['maxspeed:backward']) || v; if (f || b) ways.push({ f, b, one: t.oneway === 'yes' || /^motorway/.test(t.highway ?? '') ? 1 : 0, p: e.geometry.filter(Boolean).map(g => [at5(g.lat), at5(g.lon)]) }); continue; }
    const signal = /traffic_signals/.test(t.enforcement ?? ''); if (e.type === 'node' && t.highway === 'speed_camera') add({ lat: at5(e.lat), lng: at5(e.lon), v: kmh(t.maxspeed), s: signal ? 1 : 0 });
    else if (e.type === 'relation' && /maxspeed|traffic_signals|average_speed/.test(t.enforcement ?? '')) for (const m of e.members ?? []) if (m.role === 'device' && m.lat != null) add({ lat: at5(m.lat), lng: at5(m.lon), v: kmh(t.maxspeed), s: signal ? 1 : 0 }); }
  function add(c) { const o = cams.find(o => distance(o, c) < 15); if (o) { o.v ||= c.v; o.s ||= c.s; } else cams.push(c); }
  return { ways, cams };
}
/** 지금 달리는 길의 제한속도. 가는 쪽이 같은 길 가운데 가장 가까운 것. 25m 안에 없으면 0. 나란한 두 길의 제한이 다르고 거리가 비슷하면 앞의 값(was)을 지킨다 */
export function limitAt(ways, p, dir, was = 0) {
  const k = Math.cos(p.lat * rad) * 111320, near = new Map();
  for (const w of ways) for (let i = 1; i < w.p.length; i++) { const a = w.p[i - 1], b = w.p[i], ax = (a[1] - p.lng) * k, ay = (a[0] - p.lat) * 111320, bx = (b[1] - p.lng) * k, by = (b[0] - p.lat) * 111320; if (Math.min(ax, bx) > 25 || Math.max(ax, bx) < -25 || Math.min(ay, by) > 25 || Math.max(ay, by) < -25) continue; const dx = bx - ax, dy = by - ay, q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / q)) : 0, off = Math.hypot(ax + dx * t, ay + dy * t); if (off > 25) continue;
    const go = turn((Math.atan2(dx, dy) / rad + 360) % 360, dir), v = go <= 35 ? w.f : go >= 145 && !w.one ? w.b : 0; if (v && off < (near.get(v) ?? 99)) near.set(v, off); }
  if (!near.size) return 0; const [v, off] = [...near].sort((a, b) => a[1] - b[1])[0]; return near.has(was) && near.get(was) < off + 8 ? was : v;
}
/** 앞쪽 길 옆(30m 안)에 있는 가장 가까운 카메라 { c, m } | null. 굽은 길은 멀리까지 알 수 없다 */
export function camAhead(cams, p, dir, reach = 600) { let best = null; for (const c of cams) { const m = distance(p, c); if (m > reach || m < 8) continue; const d = turn(bearing(p, c), dir) * rad; if (d > Math.PI / 5 || Math.sin(d) * m > 30 + m * .04) continue; if (!best || m < best.m) best = { c, m }; } return best; }
/** 처음 다가갈 때 한 번 읽어 줄 말 */
export const camSay = (c, m, limit) => `${Math.max(100, Math.round(m / 100) * 100)}미터 앞 ${c.s ? '신호 단속' : '속도 단속'} 카메라${c.v || limit ? `, 제한속도 ${c.v || limit}킬로미터` : ''}입니다.`;
const mem = new Map(), busy = new Set(); let rest = 0;
const quota = now => { let q; try { q = JSON.parse(localStorage.getItem(KEY)); } catch { /* 새로 센다 */ } const d = new Date(now).toDateString(); if (q?.d !== d) q = { d, n: 0 }; if (q.n >= DAY_MAX) return false; q.n++; try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* 이번만 */ } return true; };
async function need(key, now) {
  if (mem.has(key) || busy.has(key)) return; busy.add(key); const url = `https://onj.local/road/${key}`; try { const box = await globalThis.caches?.open(BOX).catch(() => null), old = await box?.match(url).then(r => r?.json()).catch(() => null); if (old && now - old.t < KEEP) return void mem.set(key, old);
    if (rest > now || !quota(now)) return; const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: roadAsk(key) }), signal: AbortSignal.timeout(25000) }); if (!r.ok) throw new Error(`road ${r.status}`); const j = await r.json(); if (j.remark) throw new Error('road 답이 다 오지 않음'); const got = { t: now, ...roads(j) }; mem.set(key, got); if (mem.size > 12) mem.delete(mem.keys().next().value); await box?.put(url, new Response(JSON.stringify(got))).catch(() => {});
  } catch (e) { rest = now + 12e4; console.warn('road', e?.message ?? e); } finally { busy.delete(key); }
}
/** 달리는 동안의 길 안내판: fix로 자리를 넣으면 now에 { limit, cam, m, say } */
export function roadWatch(load = need, get = k => mem.get(k)) {
  let last = null, dir = null, limit = 0, cam = null, miss = 0; const told = new Map();
  return { fix(p, t, fast) { if (last && t - last.t > 20000) { last = null; dir = null; limit = 0; cam = null; } if (!last) { last = { ...p, t }; return null; } if (distance(last, p) < 12) return null; dir = bearing(last, p); last = { ...p, t }; if (!fast) { cam = null; return null; }
      const here = roadCell(p), next = roadCell(ahead(p, dir, 1800)); void load(here, t); if (next !== here) void load(next, t); const l = [...new Set([here, roadCell(ahead(p, dir, 700))])].map(get).filter(Boolean); if (!l.length) { limit = 0; cam = null; return null; }
      const v = limitAt(l.flatMap(x => x.ways), p, dir, limit); if (v) { limit = v; miss = 0; } else if (++miss > 3) limit = 0;
      cam = camAhead(l.flatMap(x => x.cams), p, dir); if (!cam) return null; const id = `${cam.c.lat}/${cam.c.lng}`, first = !(t - told.get(id) < 6e5); told.set(id, t); return first ? camSay(cam.c, cam.m, limit) : null; },
    now: () => ({ limit: cam?.c.v || limit, cam: cam && { m: cam.m, s: cam.c.s } }) };
}
