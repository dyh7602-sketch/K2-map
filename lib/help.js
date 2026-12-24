import { distanceText } from './geo.js';

export const mapUrl = ({ lat, lng }) => `https://map.kakao.com/link/map/${encodeURIComponent('내 위치')},${lat.toFixed(5)},${lng.toFixed(5)}`;
/** 문자나 메신저로 보낼 내 위치 글 */
export const helpText = (here, place) => [
  place ? `지금 제 위치예요: ${place}` : '지금 제 위치예요.',
  mapUrl(here),
  `좌표 ${here.lat.toFixed(5)}, ${here.lng.toFixed(5)}${here.accuracy > 100 ? ` (약 ${distanceText(here.accuracy)} 오차)` : ''}`,
].join('\n');
