import { distance } from './geo.js';

const areaParts = a => [...new Set([a.borough || a.city || a.county || a.province, a.borough ? a.suburb || a.quarter : a.town || a.suburb || a.quarter || a.village].filter(Boolean))];

/** 주소 응답을 { area: '강남구 삼성1동', near: '테헤란로87길 근처' }로 바꾼다 */
export function placeName(json) {
  const a = json?.address;
  if (!a) return null;
  const parts = areaParts(a), spot = a.road || a.village || a.quarter || a.neighbourhood;
  return parts.length ? { area: parts.join(' '), near: spot && !parts.includes(spot) ? `${spot} 근처` : '' } : null;
}
/** 영문 주소 응답을 'Samseong 1-dong, Gangnam-gu'로 바꾼다 */
export const englishArea = json => json?.address ? areaParts(json.address).reverse().join(', ') : '';
/** 무료 서비스를 아껴 쓰기: 100m 넘게 움직였고 10초가 지났을 때만 */
export const shouldLookup = (last, here, now) => !last || (now - last.at >= 10000 && distance(last, here) > 100);
