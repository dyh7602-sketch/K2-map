import { distance } from './geo.js';

const R = Math.PI / 180, flat = (p, o) => [(p.lng - o.lng) * 111195 * Math.cos(o.lat * R), (p.lat - o.lat) * 111195];
const TURN = { left: 'left', 'sharp left': 'left', right: 'right', 'sharp right': 'right', 'slight left': 'slightLeft', 'slight right': 'slightRight', uturn: 'uturn' };

/** 길 계산 결과를 앱이 쓰는 모양으로 바꾼다 */
export function parseRoute(json) {
  const r = json?.routes?.[0];
  if (json?.code !== 'Ok' || !r?.geometry?.coordinates?.length) return null;
  const points = r.geometry.coordinates.map(([lng, lat]) => ({ lat, lng, m: 0 }));
  for (let i = 1; i < points.length; i++) points[i].m = points[i - 1].m + distance(points[i - 1], points[i]);
  const steps = r.legs.flatMap(l => l.steps), scale = points.at(-1).m / (steps.reduce((n, s) => n + s.distance, 0) || 1), turns = [];
  let m = 0;
  for (const s of steps) {
    const turn = TURN[s.maneuver.modifier];
    if (turn && !['depart', 'arrive'].includes(s.maneuver.type)) turns.push({ m, turn, road: s.name || '', lat: s.maneuver.location[1], lng: s.maneuver.location[0] });
    m += s.distance * scale;
  }
  // 몇 걸음 사이에 왼쪽·오른쪽으로 비껴가는 것은 안내하지 않는다
  const side = k => /eft/.test(k) ? -1 : /ight/.test(k) ? 1 : 0;
  for (let i = 0; i + 1 < turns.length;) { if (turns[i + 1].m - turns[i].m < 14 && side(turns[i].turn) * side(turns[i + 1].turn) === -1) turns.splice(i, 2); else i++; }
  return { points, turns, total: points.at(-1).m };
}
/** 찾은 길은 가까운 도로에서 시작하고 끝난다. 실제로 서 있는 곳과 목적지까지 이어 붙인다 */
export function joinEnds(r, a, b) { if (!r) return r; const p = r.points, g = distance(a, p[0]), e = distance(p.at(-1), b), s = g > 2 ? g : 0, points = [...(s ? [{ lat: a.lat, lng: a.lng, m: 0 }] : []), ...p.map(q => ({ ...q, m: q.m + s }))]; if (e > 2) points.push({ lat: b.lat, lng: b.lng, m: points.at(-1).m + e }); return { points, turns: r.turns.map(t => ({ ...t, m: t.m + s })), total: points.at(-1).m }; }
const place = (points, here, from, to) => {
  let best = { off: Infinity, m: from, i: 0 };
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if (b.m < from || a.m > to) continue;
    const [bx, by] = flat(b, a), [hx, hy] = flat(here, a), len = bx * bx + by * by, u = len ? Math.max(0, Math.min(1, (hx * bx + hy * by) / len)) : 0, off = Math.hypot(hx - u * bx, hy - u * by);
    if (off < best.off) best = { off, m: a.m + u * (b.m - a.m), i };
  }
  return best;
};
/** 걸을 때 안내: 돌고 나면 다음 길을 미리, 60m 앞에서 한 번, 바로 앞에서 한 번 */
export function createGuide(route, near = 15) {
  const told = new Set(); let done = 0, lost = 0, started = false, over = false;
  return {
    get progress() { return done; },
    move(here) {
      const p = place(route.points, here, done - 40, done + (started ? 250 : 80)), slack = 30 + Math.min(40, here.accuracy ?? 0);
      lost = p.off > slack ? lost + 1 : 0;
      if (!lost) done = Math.max(done, p.m);
      const left = route.total - done, next = route.turns.find(t => t.m > done - 4) ?? null, to = next ? next.m - done : left, cues = [];
      const once = (key, cue) => { if (!told.has(key)) { told.add(key); cues.push(cue); } };
      const a = route.points[Math.min(p.i, route.points.length - 1)], b = route.points[Math.max(0, p.i - 1)], [dx, dy] = flat(a, b);
      if (over || lost) return { left, next, to, cues, off: lost >= 3, bearing: null, arrived: over };
      if (left <= near) { over = true; return { left: 0, next: null, to: 0, cues: [{ type: 'arrive' }], off: false, bearing: null, arrived: true }; }
      const key = next ? next.m.toFixed(1) : 'end';
      if (next && to <= near) { told.add(`${key}ahead`); told.add(`${key}soon`); once(`${key}now`, { type: 'now', turn: next.turn, road: next.road }); }
      else if (to > 90) once(`${key}ahead`, { type: 'ahead', turn: next?.turn ?? null, meters: to, road: next?.road ?? '' });
      else if (next && to <= 60) { told.add(`${key}ahead`); once(`${key}soon`, { type: 'soon', turn: next.turn, meters: to, road: next.road }); }
      started = true;
      return { left, next, to, cues, off: false, bearing: (Math.atan2(dx, dy) / R + 360) % 360, arrived: false };
    },
    /** 앞으로 갈 길에서 이 장소가 얼마나 앞에, 얼마나 옆에 있는지 */
    ahead(spot, within = 180) { const p = place(route.points, spot, done, done + within); return { ahead: p.m - done, aside: p.off }; },
  };
}
/** 안내할 때는 10m, 100m 넘으면 50m 단위로 읽는다 */
export const roundMeters = m => m < 100 ? Math.max(10, Math.round(m / 10) * 10) : Math.round(m / 50) * 50;

// ---- 취향에 맞는 볼거리 ----
const any = (...n) => p => n.includes(p.class) || n.includes(p.subclass);
export const TASTES = [
  { id: 'art', match: any('museum', 'art_gallery', 'gallery', 'theatre', 'arts_centre') },
  { id: 'history', match: any('castle', 'monument', 'attraction', 'ruins', 'memorial', 'buddhist') },
  { id: 'nature', match: any('park', 'garden', 'viewpoint', 'zoo') },
  { id: 'cafes', match: any('cafe', 'bakery') },
  { id: 'eats', match: any('restaurant', 'fast_food') },
  { id: 'shops', match: any('books', 'marketplace', 'gift', 'art', 'antiques', 'department_store') },
];
const GAP = 180000;
/** 좋아하는 것만, 3분에 한 번까지, 지나가면 덜 권하고 들르면 더 권한다 */
export function createScout(liked, weights = {}) {
  const seen = new Set(); let last = -Infinity;
  const w = id => weights[id] ?? 1;
  return {
    weights,
    find(features, guide, now) {
      if (now - last < GAP) return null;
      let best = null;
      for (const { properties: p, geometry: g } of features) {
        if (g.type !== 'Point') continue;
        const taste = TASTES.find(t => liked.includes(t.id) && w(t.id) >= .3 && t.match(p)), name = p['name:ko'] || p.name;
        if (!taste || !name || seen.has(name)) continue;
        const spot = { lat: g.coordinates[1], lng: g.coordinates[0] }, { ahead, aside } = guide.ahead(spot);
        if (ahead < 25 || ahead > 150 || aside > 60) continue;
        const score = w(taste.id) * (1 - aside / 120) * (1 - ahead / 400);
        if (!best || score > best.score) best = { ...spot, name, names: p, taste: taste.id, meters: ahead, score };
      }
      if (best) { seen.add(best.name); last = now; }
      return best;
    },
    skip(id) { weights[id] = +(w(id) * .7).toFixed(3); },
    visit(id) { weights[id] = +Math.min(3, w(id) * 1.4).toFixed(3); },
  };
}
/** 길을 가며 말로 시키는 것 */
export function command(text) {
  const s = text.replace(/\s+/g, '').toLowerCase();
  if (/그만|종료|끝내|멈춰|stop|cancel|終了|やめ|停止|结束/.test(s)) return 'stop';
  if (/지나|안갈|안가|싫|괜찮|아니|skip|^no|pass|いいえ|通り過ぎ|不用|不去|跳过/.test(s)) return 'skip';
  if (/들르|들를|들러|구경|그래|좋아|응|가자|가볼|yes|sure|visit|はい|寄|行き|好|去看|要/.test(s)) return 'visit';
  if (/얼마나|남았|언제|howfar|howlong|left\?|どのくらい|あと|多远|多久|还有/.test(s)) return 'left';
  if (/다시|다음|어디로|뭐라고|어떻게|repeat|again|next|where|もう一度|次|再说|下一/.test(s)) return 'repeat';
  return null;
}
/** 네이버 지도 앱으로 길 안내 열기(공식 주소 방식). 휴대폰이 아니면 네이버 지도 웹에서 찾기 */
export function naverUrl({ name, lat, lng }, how, agent = '') {
  const path = how === 'drive' ? 'navigation' : how === 'walk' ? 'route/walk' : 'route/public';
  const q = `dlat=${lat}&dlng=${lng}&dname=${encodeURIComponent(name)}&appname=dyh7602-sketch.github.io`;
  if (/android/i.test(agent)) return `intent://${path}?${q}#Intent;scheme=nmap;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;package=com.nhn.android.nmap;end`;
  if (/iphone|ipad|ipod/i.test(agent)) return `nmap://${path}?${q}`;
  /* 노트북: 이름으로 찾으면 엉뚱한 곳이 나온다. 자리(위도, 경도)로 찾는다 */ return `https://map.naver.com/p/search/${encodeURIComponent(`${(+lat).toFixed(6)},${(+lng).toFixed(6)}`)}`;
}
