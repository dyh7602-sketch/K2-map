// 가까운 병원·소방서·경찰서 찾기. 지도 자료(OpenStreetMap·Overture, OpenFreeMap이 나눠 주는 무료 조각)를 가까운 곳부터 넓혀 가며 읽는다. 가입도 열쇠도 없다
import { distance } from './geo.js';
const META = 'https://tiles.openfreemap.org/planet', Z = 14;
/** 지도 조각(pbf)에서 poi만 꺼낸다 */
export function poiIn(bytes) {
  const td = new TextDecoder(), out = [], rd = (b, i = 0) => ({ b, i, v() { let x = 0, s = 1, c; do { c = this.b[this.i++]; x += (c & 127) * s; s *= 128; } while (c & 128); return x; }, bytes() { const n = this.v(), r = this.b.subarray(this.i, this.i + n); this.i += n; return r; }, skip(t) { if (t === 0) this.v(); else if (t === 1) this.i += 8; else if (t === 2) this.bytes(); else if (t === 5) this.i += 4; else throw new Error('pbf'); } });
  const each = (b, f) => { const r = rd(b); while (r.i < b.length) { const k = r.v(), n = Math.floor(k / 8), t = k & 7; if (f(n, t, r) !== true) r.skip(t); } };
  each(bytes, (n, t, r) => { if (n !== 3) return; const layer = r.bytes(); let name = '', extent = 4096; const keys = [], vals = [], feats = [];
    each(layer, (m, u, q) => { if (m === 1) name = td.decode(q.bytes()); else if (m === 2) feats.push(q.bytes()); else if (m === 3) keys.push(td.decode(q.bytes())); else if (m === 4) { let v = null; each(q.bytes(), (a, c, s) => { if (a === 1) { v = td.decode(s.bytes()); return true; } }); vals.push(v); } else if (m === 5) extent = q.v(); else return; return true; });
    if (name !== 'poi') return true;
    for (const f of feats) { let tags = [], geo = null, type = 0; each(f, (m, u, q) => { if (m === 2) { const p = rd(q.bytes()); while (p.i < p.b.length) tags.push(p.v()); } else if (m === 3) type = q.v(); else if (m === 4) geo = q.bytes(); else return; return true; }); if (type !== 1 || !geo) continue; const g = rd(geo); g.v(); const z = x => x % 2 ? -(x + 1) / 2 : x / 2, x = z(g.v()) / extent, y = z(g.v()) / extent, props = {}; for (let i = 0; i < tags.length; i += 2) props[keys[tags[i]]] = vals[tags[i + 1]]; out.push({ x, y, props }); }
    return true; });
  return out;
}
/* 다친 사람을 데려갈 수 없는 곳: 치과, 요양병원, 한의원, 동물병원 등 */
const NOT = /암센터|헬스케어|강남센터|요양|노인|실버|치과|한방|한의|동물|수의|정신|재활|안과|피부|성형|비뇨|항문|이비인후|척추|관절|정형|통증|산부인과|여성병원|소아|아동병원|의원|클리닉|보건|검진|장례|약국|주차|별관|연구/, /* 응급실이 있을 가능성이 큰 이름. 확인한 것이 아니라서 화면에도 그렇게 적는다 */ BIG = /(대학교?|대병원|의료원|백병원|성모|세브란스|삼성서울|삼성창원|강북삼성|아산병원|적십자|보훈병원|종합병원|가천|을지병원|을지대|순천향|제생병원|명지병원)/;
export const KIND = {
  er: { word: '병원', test: p => p.class === 'hospital' && p.subclass !== 'nursing_home', name: n => /병원|의료원|메디컬|센터/.test(n) && !NOT.test(n) },
  fire: { word: '소방서', test: p => p.class === 'fire_station' || p.subclass === 'fire_station', name: () => true },
  police: { word: '경찰서', test: p => p.class === 'police' || p.subclass === 'police', name: () => true },
};
/** 무엇을 찾는 말인가 → 'er' | 'fire' | 'police' | null */
export function sosKind(said) {
  const t = said.replace(/\s/g, ''); if (!/(가까운|가까이|근처|주변|제일|어디|찾아|찾기|알려|어떻게가|가는길|있어|있나|보여|위치)/.test(t) && !/^(병원|응급실|소방서|경찰서|파출소|지구대)[?.!]*$/.test(t)) return null; if (/(동물병원|치과|한의원|보내|전해|올려|등록|넣어|지워)/.test(t)) return null;
  return /응급실|병원|응급의료/.test(t) ? 'er' : /소방서|안전센터|119센터/.test(t) ? 'fire' : /경찰서|파출소|지구대|치안센터|경찰/.test(t) ? 'police' : null;
}
export function pick(list, kind, here, limit = 3) {
  const k = KIND[kind], seen = [], all = []; for (const { lat, lng, props: p } of list) { const name = (p['name:ko'] || p.name || '').trim(); if (!name || !k.test(p) || !k.name(name)) continue; const at = { name, lat, lng, meters: distance(here, { lat, lng }), big: kind === 'er' && BIG.test(name) }; if (seen.some(s => s.name === name && distance(s, at) < 700 || distance(s, at) < 60)) continue; seen.push(at); all.push(at); }
  all.sort((a, b) => a.meters - b.meters); if (kind !== 'er') return all.slice(0, limit); const big = all.filter(x => x.big).slice(0, 2); return [...big, ...all.filter(x => !x.big).slice(0, Math.max(1, limit - big.length))];
}
let meta = null; const got = new Map();
/** 가까운 곳부터 넓혀 가며 찾는다(약 3km → 6km → 10km). 다 못 받으면 있는 것만 */
export async function findSos(kind, here, { limit = 3, get = fetch } = {}) {
  meta ??= get(META, { signal: AbortSignal.timeout(8000) }).then(r => { if (!r.ok) throw new Error(`meta ${r.status}`); return r.json(); }).then(j => j.tiles[0]); let url; try { url = await meta; } catch (e) { meta = null; throw e; }
  const n = 2 ** Z, fx = (here.lng + 180) / 360 * n, s = Math.sin(here.lat * Math.PI / 180), fy = (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n, cx = Math.floor(fx), cy = Math.floor(fy), side = 40075016 * Math.cos(here.lat * Math.PI / 180) / n, list = []; let lost = 0, best = [];
  for (const ring of [1, 3, 5]) { const from = ring === 1 ? -1 : ring === 3 ? 1 : 3, want = []; for (let x = -ring; x <= ring; x++) for (let y = -ring; y <= ring; y++) if (Math.max(Math.abs(x), Math.abs(y)) > from) want.push([cx + x, cy + y]);
    const one = async ([x, y]) => { const k = `${x}/${y}`; try { if (!got.has(k)) { const r = await get(url.replace('{z}', Z).replace('{x}', x).replace('{y}', y), { signal: AbortSignal.timeout(12000) }); if (!r.ok && r.status !== 404 && r.status !== 204) throw new Error(r.status); got.set(k, r.ok && r.status !== 204 ? poiIn(new Uint8Array(await r.arrayBuffer())).filter(p => /hospital|fire_station|police/.test(`${p.props.class} ${p.props.subclass}`)) : []); } for (const p of got.get(k)) { const lng = (x + p.x) / n * 360 - 180, lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + p.y) / n))) * 180 / Math.PI; list.push({ lat, lng, props: p.props }); } } catch (e) { lost++; } };
    for (let i = 0; i < want.length; i += 12) await Promise.all(want.slice(i, i + 12).map(one)); best = pick(list, kind, here, limit); const sure = Math.min(fx - cx, cx + 1 - fx, fy - cy, cy + 1 - fy) * side + ring * side; if (kind === 'er' ? best.filter(x => x.big && x.meters < sure).length > (ring < 3 ? 1 : 0) : best.length >= limit && best.at(-1).meters < sure || ring >= 3 && best.length && best[0].meters < sure) break; }
  return { list: best, lost };
}
