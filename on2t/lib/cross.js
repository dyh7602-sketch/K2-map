// 걷는 길 위의 횡단보도와 신호등 자리: OpenStreetMap 자료를 Overpass(무료, 함께 쓰는 서비스)에서 받는다. 지금 무슨 불인지는 알 수 없다
const KEEP = 30 * 864e5, DAY_MAX = 15, CELL = .02, KEY = 'on2t-cross';
const cell = v => Math.floor(v / CELL + 1e-9);
/** 길이 지나는 네모 칸(약 2km). 내 위치를 그대로 보내지 않고 칸으로만 묻는다 */
export const cellsOn = points => [...new Set(points.map(p => `${cell(p.lat)}/${cell(p.lng)}`))];
export const ask = keys => `[out:json][timeout:20];(${keys.map(k => { const [a, b] = k.split('/').map(Number); return `node["highway"~"^(crossing|traffic_signals)$"](${(a * CELL).toFixed(3)},${(b * CELL).toFixed(3)},${((a + 1) * CELL).toFixed(3)},${((b + 1) * CELL).toFixed(3)});`; }).join('')});out body qt 4000;`;
/** 저장소의 답 → [{ lat, lng, s: 1 신호등 | 0 }] */
export function crossings(json) { const l = new Map(); for (const e of json?.elements ?? []) { if (e.type !== 'node' || e.lat == null) continue; const t = e.tags ?? {}, s = t.highway === 'traffic_signals' || /traffic_signals/.test(t.crossing ?? '') || t['crossing:signals'] === 'yes'; if (t.crossing === 'no') continue; l.set(e.id, { lat: +e.lat.toFixed(6), lng: +e.lon.toFixed(6), s: s ? 1 : 0, c: t.highway === 'crossing' ? 1 : 0 }); } return [...l.values()]; }
/** 길 바로 위(9m 안)의 것만 길 순서로. 15m 안에 붙은 것은 하나로 */
export function onRoute(points, list) {
  const out = []; for (const c of list) { let best = null; for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i], k = Math.cos(a.lat * Math.PI / 180) * 111320, bx = (b.lng - a.lng) * k, by = (b.lat - a.lat) * 111320, px = (c.lng - a.lng) * k, py = (c.lat - a.lat) * 111320, q = bx * bx + by * by, t = q ? Math.max(0, Math.min(1, (px * bx + py * by) / q)) : 0, off = Math.hypot(px - bx * t, py - by * t); if (!best || off < best.off) best = { off, m: a.m + (b.m - a.m) * t }; } if (best && best.off <= (c.c ? 9 : 14)) out.push({ ...c, m: best.m }); }
  out.sort((a, b) => a.m - b.m); const one = []; for (const c of out) { const l = one.at(-1); if (l && c.m - l.m < 18) { l.s ||= c.s; l.c ||= c.c; } else one.push({ ...c }); } return one.filter(c => c.c || c.s);
}
let mem = null; const load = () => { if (mem) return mem; try { mem = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { mem = {}; } mem.at ??= {}; return mem; }, save = () => { try { const e = Object.entries(mem.at).sort((a, b) => b[1].t - a[1].t).slice(0, 40); mem.at = Object.fromEntries(e); localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* 이번만 쓴다 */ } };
/** 한 번 받은 칸은 30일 동안 다시 묻지 않고, 한 휴대폰이 하루 15번까지만 묻는다. 안 되면 조용히 없이 간다 */
export async function crossingsFor(points, now = Date.now()) {
  const m = load(), want = cellsOn(points), today = new Date(now).toDateString(), miss = want.filter(k => !m.at[k] || now - m.at[k].t > KEEP); if (m.day !== today) { m.day = today; m.n = 0; }
  if (miss.length && miss.length <= 6 && m.n < DAY_MAX && !(m.rest > now)) { m.n++; try { const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: ask(miss) }), signal: AbortSignal.timeout(22000) }); if (!r.ok) throw new Error(`cross ${r.status}`); const all = crossings(await r.json()); for (const k of miss) m.at[k] = { t: now, l: all.filter(c => `${cell(c.lat)}/${cell(c.lng)}` === k) }; } catch (e) { m.rest = now + 6e5; console.warn('cross', e?.message ?? e); } save(); }
  return onRoute(points, want.flatMap(k => m.at[k]?.l ?? []));
}
/** 30m쯤 앞에서 한 번 알린다 */
export function crossCue(list, done, told, ahead = 32) { const c = list.find(c => c.m > done + 2 && c.m - done <= ahead && !told.has(c.m)); if (!c) return null; told.add(c.m); const n = Math.max(10, Math.round((c.m - done) / 10) * 10); return c.s ? `${n}미터 앞 횡단보도에 신호등이 있어요. 신호를 꼭 확인하세요.` : `${n}미터 앞에 횡단보도가 있어요. 신호등이 없을 수 있으니 차를 살피고 건너세요.`; }
export const crossSum = list => { if (!list.length) return ''; const s = list.filter(c => c.s).length; return `횡단보도 ${list.length}곳${s ? `(신호등 ${s}곳)` : ''}`; };
