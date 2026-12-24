import { t, lang } from './i18n.js';
import { distance } from './geo.js';

const areaParts = a => [...new Set([a.borough || a.city || a.county || a.province, a.borough ? a.suburb || a.quarter : a.town || a.suburb || a.quarter || a.village].filter(Boolean))];

/** 주소 응답을 { area: '강남구 삼성1동', near: '테헤란로87길 근처' }로 바꾼다. 로마자 주소는 작은 곳부터 적는다 */
export function placeName(json, l = lang()) {
  const a = json?.address;
  if (!a) return null;
  const parts = areaParts(a), spot = a.road || a.village || a.quarter || a.neighbourhood;
  if (!parts.length) return null;
  const latin = !/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7a3]/.test(parts.join(''));
  return { area: latin ? [...parts].reverse().join(', ') : parts.join(' '), near: spot && !parts.includes(spot) ? t('near', { spot }, l) : '' };
}
/** 무료 서비스를 아껴 쓰기: 100m 넘게 움직였고 10초가 지났을 때만 */
export const shouldLookup = (last, here, now) => !last || (now - last.at >= 10000 && distance(last, here) > 100);
