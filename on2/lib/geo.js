import { t } from './i18n.js';

const R = 6371008.8, rad = d => d * Math.PI / 180;

/** 두 지점 사이 거리(m) */
export function distance(a, b) {
  const s = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
export const distanceText = m => m < 10 ? t('here') : m < 995 ? `${Math.round(m / 10) * 10}m` : `${(m / 1000).toFixed(1)}km`;
/** 어른 걸음 분속 67m 기준 */
export const walkText = m => t('walk', { n: Math.max(1, Math.round(m / 67)) });
