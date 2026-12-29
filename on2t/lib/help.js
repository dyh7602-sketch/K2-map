import { t } from './i18n.js';
import { distanceText } from './geo.js';

export const mapUrl = ({ lat, lng }) => `https://map.kakao.com/link/map/${encodeURIComponent('내 위치')},${lat.toFixed(5)},${lng.toFixed(5)}`;
/** 문자나 메신저로 보낼 내 위치 글. 받는 사람이나 112·119가 알아보게 한글 주소를 함께 넣는다 */
export const helpText = (here, place, korean = '') => [
  place ? `${t('imHere')}: ${place}` : t('imHere'),
  ...(korean && korean !== place ? [korean] : []),
  mapUrl(here),
  `${t('coords')} ${here.lat.toFixed(5)}, ${here.lng.toFixed(5)}${here.accuracy > 100 ? ` (${t('error', { far: distanceText(here.accuracy) })})` : ''}`,
].join('\n');
