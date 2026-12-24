import { distance } from './geo.js';
import { t, lang } from './i18n.js';

const is = (...names) => p => names.includes(p.class) || names.includes(p.subclass);
export const CATEGORIES = [
  { id: 'food', color: '#d9480f', match: is('restaurant', 'fast_food', 'food_court') },
  { id: 'cafe', color: '#7c4a21', match: is('cafe') },
  { id: 'convenience', color: '#2b8a3e', match: p => p.subclass === 'convenience' },
  { id: 'health', color: '#c2255c', match: is('pharmacy', 'hospital', 'clinic', 'doctors', 'dentist') },
  { id: 'toilets', color: '#1864ab', unnamed: true, match: is('toilets') },
  { id: 'sights', color: '#6741d9', match: is('attraction', 'museum', 'art_gallery', 'gallery', 'viewpoint', 'aquarium', 'zoo', 'theme_park', 'castle', 'monument', 'park') },
  { id: 'guard', color: '#b42318', match: is('police', 'fire_station') },
  { id: 'subway', color: '#0b7285', match: p => p.class === 'railway' && ['subway', 'station'].includes(p.subclass), title: n => /역$/.test(n) ? n : `${n}역` },
  { id: 'parking', color: '#364fc7', unnamed: true, match: p => p.class === 'parking' && p.subclass === 'parking' },
  { id: 'bank', color: '#5c6b1f', match: is('bank', 'atm') },
];

/** 지도 자료에서 한 종류의 장소를 가까운 순서로 고른다 */
export function nearby(features, here, categoryId, limit = 30) {
  const cat = CATEGORIES.find(c => c.id === categoryId), seen = new Set(), out = [];
  for (const { properties: p, geometry: g } of features) {
    if (g.type !== 'Point' || !cat.match(p)) continue;
    const plain = p['name:ko'] || p.name || (cat.unnamed && t(cat.id, {}, 'ko'));
    if (!plain) continue;
    const name = cat.title ? cat.title(plain) : plain; // 한글 이름: 길찾기와 간판 확인에 쓴다
    const en = p['name:en'] || p.name_en || '', l = lang();
    const label = l === 'ko' ? name : !(p['name:ko'] || p.name) ? t(cat.id) : p[`name:${l}`] || en || p['name:latin'] || name;
    const sub = l === 'ko' ? en : name;
    const [lng, lat] = g.coordinates, key = `${name}|${lat.toFixed(4)}|${lng.toFixed(4)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name, label, sub: sub === label ? '' : sub, lat, lng, meters: distance(here, { lat, lng }) });
  }
  return out.sort((a, b) => a.meters - b.meters).slice(0, limit);
}

/** 카카오맵 길찾기 주소. 이름에 든 쉼표와 빗금은 주소를 깨뜨리므로 뺀다 */
export const routeUrl = ({ name, lat, lng }) =>
  `https://map.kakao.com/link/to/${encodeURIComponent(name.replace(/[,/\\]/g, ' '))},${lat},${lng}`;

const VENUES = [
  { name: '코엑스', en: 'COEX', lat: 37.5118, lng: 127.0592, site: 'https://www.coex.co.kr' },
  { name: '킨텍스', en: 'KINTEX', lat: 37.6685, lng: 126.7455, site: 'https://www.kintex.com' },
];
/** 700m 안에 있는 큰 건물 */
export const venueNear = here => VENUES.find(v => distance(here, v) < 700) ?? null;
