// 움직이는 사람을 지도 위의 길에 올려놓는다. 휴대폰 위치는 몇 미터씩 벗어나므로, 가는 방향과 맞는 가장 가까운 길을 고른다
const K = Math.PI / 180, M = 111195;
const NOCAR = /^(rail|transit|ferry|path|pier|raceway|busway_construction)/, NOWALK = /^(rail|transit|ferry|motorway|trunk)/;
/** 지도 조각의 길 → [{ ax, ay, bx, by, deg, id, oneway }] (p에서 잰 미터). near 안쪽만 */
export function lines(features, p, { near = 500, car = true } = {}) {
  const c = Math.cos(p.lat * K) * M, out = []; features.forEach((f, id) => { const k = String(f.properties?.class ?? ''); if ((car ? NOCAR : NOWALK).test(k)) return; const g = f.geometry, all = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [], name = f.properties?.name ?? f.id ?? id;
    for (const l of all) for (let i = 1; i < l.length; i++) { const ax = (l[i - 1][0] - p.lng) * c, ay = (l[i - 1][1] - p.lat) * M, bx = (l[i][0] - p.lng) * c, by = (l[i][1] - p.lat) * M; if (Math.min(ax, bx) > near || Math.max(ax, bx) < -near || Math.min(ay, by) > near || Math.max(ay, by) < -near) continue; if (ax === bx && ay === by) continue; out.push({ ax, ay, bx, by, deg: (Math.atan2(bx - ax, by - ay) / K + 360) % 360, id: `${k}/${name}`, oneway: Number(f.properties?.oneway) || 0 }); } }); return { list: out, at: { lat: p.lat, lng: p.lng }, car };
}
const apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
/** 길 위의 자리 → { lat, lng, id, off } | null. reach: 이만큼(미터) 안에 있는 길만 */
export function onRoad(net, p, deg, { reach = 25, last = null } = {}) {
  if (!net?.list.length || !Number.isFinite(deg)) return null; const c = Math.cos(net.at.lat * K) * M, x = (p.lng - net.at.lng) * c, y = (p.lat - net.at.lat) * M; let best = null;
  for (const s of net.list) { const dx = s.bx - s.ax, dy = s.by - s.ay, k = Math.max(0, Math.min(1, ((x - s.ax) * dx + (y - s.ay) * dy) / (dx * dx + dy * dy))), qx = s.ax + dx * k, qy = s.ay + dy * k, d = Math.hypot(qx - x, qy - y); if (d > reach) continue;
    /* 방향이 다른 길(교차로, 고가 아래)은 고르지 않는다. 일방통행은 거꾸로도 안 된다 */ let turn = apart(s.deg, deg); if (!s.oneway) turn = Math.min(turn, 180 - turn); else if (s.oneway < 0) turn = 180 - turn; if (turn > 38) continue; /* 달리던 길을 이어서 고른다: 나란한 길 사이를 오가지 않는다 */ const n = d + turn * .25 - (last === s.id ? 6 : 0); if (!best || n < best.n) best = { n, qx, qy, id: s.id, off: d }; }
  return best && { lat: net.at.lat + best.qy / M, lng: net.at.lng + best.qx / c, id: best.id, off: best.off };
}
