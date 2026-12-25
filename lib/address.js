// 공개 지도(오픈스트리트맵)의 답을 우리가 쓰는 주소 순서로: 경기도 이천시 신둔면 경충대로 3150
const uniq = l => l.filter((x, i) => x && l.indexOf(x) === i);
/** → { text, road, near } near: 번지가 없어 그 길 위라는 뜻 | null */
export function addressOf(j) {
  const a = j?.address; if (!a) return null; const area = uniq([a.province || a.state, a.city || a.county, a.borough || a.city_district || a.district, a.town || a.township || a.municipality, a.road ? '' : a.suburb || a.quarter || a.village || a.neighbourhood || a.hamlet]), road = a.road || a.pedestrian || a.footway || '', no = road && a.house_number ? a.house_number : '', name = [j.name, a.building, a.amenity, a.shop, a.tourism].find(n => n && n !== road && !area.includes(n) && !/^\d/.test(n)) ?? '';
  const text = [...area, road, no].filter(Boolean).join(' '); return text ? { text, road, near: !no, name: String(name).slice(0, 30), dong: a.road ? a.suburb || a.quarter || a.village || '' : '' } : null;
}
export async function findAddress(p, get = fetch) { const r = await get(`https://nominatim.openstreetmap.org/reverse?${new URLSearchParams({ lat: p.lat.toFixed(5), lon: p.lng.toFixed(5), format: 'jsonv2', zoom: 18, addressdetails: 1, 'accept-language': 'ko' })}`, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(r.status); return addressOf(await r.json()); }
