// 연습 앱: 축제장으로 들어오는 가짜 차들. 서이천로 853번길 통제 자리에서 한 대씩 확인하고, 관계자·하나로마트·입주민만 들여보내고 나머지는 임시 주차장으로 보낸다
const P = l => l.map(([x, y]) => ({ lng: 127.38 + x / 1e5, lat: 37.28 + y / 1e5 }));
/** 지도 자료의 진짜 길. in: 통제 자리까지, park: 임시 주차장, mart: 하나로마트, staff: 관계자 주차장, home: 마을 안 */
export const WAYS = {
  in: P([[75, 900], [92, 910], [104, 915], [132, 921], [168, 924], [191, 929], [212, 937], [254, 956], [273, 961], [312, 964], [376, 964]]),
  park: P([[376, 964], [441, 964], [457, 967], [471, 973], [484, 986], [496, 1006], [507, 1033], [521, 1076], [531, 1098], [545, 1117], [566, 1139], [578, 1153], [598, 1196], [604, 1204], [622, 1221], [639, 1236], [610, 1256], [585, 1248]]),
  mart: P([[376, 964], [385, 965], [386, 1031], [384, 1081], [389, 1109], [394, 1131], [395, 1145], [390, 1189], [387, 1230], [396, 1258]]),
  staff: P([[376, 964], [385, 965], [386, 1012], [402, 1006]]),
  home: P([[376, 964], [385, 965], [386, 1031], [347, 1031], [316, 1034], [294, 1036], [202, 1067], [127, 1083], [85, 1094]]),
};
export const KINDS = [
  { to: 'park', say: '축제 보러 왔어요', reply: '이쪽은 통제 중입니다. 임시 주차장으로 가 주세요', color: '#64748b' }, { to: 'staff', say: '축제 관계자예요', reply: '관계자 확인했습니다. 들어가세요', color: '#0b7a4b' }, { to: 'park', say: '주차장이 어디예요?', reply: '곧장 가시면 임시 주차장이 있습니다', color: '#64748b' },
  { to: 'mart', say: '하나로마트에 가요', reply: '하나로마트 확인했습니다. 들어가세요', color: '#1d4ed8' }, { to: 'park', say: '들어가면 안 되나요?', reply: '죄송합니다. 임시 주차장을 이용해 주세요', color: '#64748b' }, { to: 'home', say: '여기 사는 주민이에요', reply: '입주민 확인했습니다. 들어가세요', color: '#7c3aed' }];
const KX = 111320 * Math.cos(37.29 * Math.PI / 180), KY = 110540, GAP = 11, ASK = 2200, REPLY = 2300;
const far = (a, b) => Math.hypot((a.lng - b.lng) * KX, (a.lat - b.lat) * KY), long = Object.fromEntries(Object.entries(WAYS).map(([k, l]) => [k, l.slice(1).reduce((n, p, i) => n + far(l[i], p), 0)]));
/** 길을 m미터 간 자리와 보는 쪽(북쪽에서 오른쪽으로, 도) */
export function along(way, m) { const l = WAYS[way]; let left = Math.max(0, m); for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], d = far(a, b); if (left <= d || i === l.length - 1) { const k = d ? Math.min(1, left / d) : 0; return { lng: a.lng + (b.lng - a.lng) * k, lat: a.lat + (b.lat - a.lat) * k, deg: Math.atan2((b.lng - a.lng) * KX, (b.lat - a.lat) * KY) * 180 / Math.PI }; } left -= d; } }
/** 차들의 흐름. step(ms)을 부르면 그만큼 지난다 → { cars: [{ lng, lat, deg, color }], ask: null | { say, reply, kind } } */
export function carLine({ most = 7, every = 6500 } = {}) {
  let n = 0, wait = 0; const l = []; for (let i = 0; i < 3; i++) l.push({ kind: KINDS[n++ % KINDS.length], way: 'in', m: long.in - i * 60 - 30, stop: 0 });
  return { step(ms) {
    const s = ms / 1000; wait += ms; const line = l.filter(c => c.way === 'in').sort((a, b) => b.m - a.m); if (wait > every && line.length < most) { wait = 0; l.push({ kind: KINDS[n++ % KINDS.length], way: 'in', m: 0, stop: 0 }); }
    line.forEach((c, i) => { const end = i ? line[i - 1].m - GAP : long.in; if (c.m < end) c.m = Math.min(end, c.m + 8 * s); if (!i && c.m >= long.in) { c.stop += ms; if (c.stop > ASK + REPLY) { c.way = c.kind.to; c.m = 0; } } });
    for (const c of l) if (c.way !== 'in' && !line.includes(c)) c.m += (c.way === 'park' ? 10 : 5) * s; for (let i = l.length - 1; i >= 0; i--) if (l[i].way !== 'in' && l[i].m > long[l[i].way]) l.splice(i, 1);
    const f = l.find(c => c.way === 'in' && c.stop > 0); return { cars: l.map(c => ({ ...along(c.way, c.m), color: c.way === 'in' ? '#e2e8f0' : c.kind.color })), ask: f ? { say: f.kind.say, reply: f.stop > ASK ? f.kind.reply : '', ok: f.kind.to !== 'park' } : null };
  } };
}
/** 지도에 세울 작은 차 모양. 멀리서 보면 크게(big배) */
export function carBoxes(cars, big = 1) { const out = []; for (const c of cars) { const a = c.deg * Math.PI / 180, box = (f, b, w, base, top, color) => { const at = (y, x) => [c.lng + (x * Math.cos(a) + y * Math.sin(a)) * big / KX, c.lat + (y * Math.cos(a) - x * Math.sin(a)) * big / KY], r = [at(f, -w), at(f, w), at(b, w), at(b, -w)]; out.push({ type: 'Feature', properties: { base: base * big, top: top * big, color }, geometry: { type: 'Polygon', coordinates: [[...r, r[0]]] } }); }; box(2.3, -2.3, .95, .2, 1, '#334155'); box(1.2, -1.8, .85, 1, 1.6, c.color === '#e2e8f0' ? '#f59e0b' : c.color); } return { type: 'FeatureCollection', features: out }; }
