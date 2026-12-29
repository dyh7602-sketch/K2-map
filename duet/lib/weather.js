// 날씨: 노르웨이 기상청(MET Norway, CC BY 4.0). 행사장 자리를 1km쯤으로 뭉뚱그려 묻고, 세 시간 동안 다시 묻지 않는다
const SKY = [[/thunder/, '천둥번개'], [/sleet/, '진눈깨비'], [/heavysnow/, '많은 눈'], [/snow/, '눈'], [/heavyrain/, '많은 비'], [/lightrain/, '약한 비'], [/rain/, '비'], [/fog/, '안개'], [/partlycloudy/, '구름 조금'], [/cloudy/, '흐림'], [/fair/, '대체로 맑음'], [/clearsky/, '맑음']];
export const skyOf = code => SKY.find(([re]) => re.test(code ?? ''))?.[1] ?? '';
export const weatherUrl = p => `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${p.lat.toFixed(2)}&lon=${p.lng.toFixed(2)}`;
const day = t => new Date(t).toDateString(), hour = t => { const h = new Date(t).getHours(); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시`; };
/** when: 0 오늘, 1 내일, 2 모레 */
export function weatherText(json, when, now, place = '') {
  const list = (json?.properties?.timeseries ?? []).map(x => ({ t: Date.parse(x.time), d: x.data?.instant?.details ?? {}, n: x.data?.next_1_hours ?? x.data?.next_6_hours })).filter(x => x.t); if (!list.length) return null;
  const cur = list.findLast(x => x.t <= now) ?? list[0], target = day(now + when * 864e5), part = list.filter(x => day(x.t) === target && (when || x.t >= now - 36e5)); if (!part.length) return null;
  const temps = part.map(x => x.d.air_temperature).filter(Number.isFinite), wind = Math.max(...part.map(x => x.d.wind_speed ?? 0)), wet = part.filter(x => (x.n?.details?.precipitation_amount ?? 0) >= .2), snow = wet.some(x => /snow|sleet/.test(x.n?.summary?.symbol_code)), lo = Math.round(Math.min(...temps)), hi = Math.round(Math.max(...temps)), r = Math.round;
  const mid = part.find(x => new Date(x.t).getHours() >= 12) ?? part[0], name = ['오늘', '내일', '모레'][when], out = [];
  if (!when) out.push(`${place ? `${place}은 ` : ''}지금 ${skyOf(cur.n?.summary?.symbol_code)}, ${r(cur.d.air_temperature)}도예요.`); else out.push(`${place ? `${place} ` : ''}${name}${when === 2 ? '는' : '은'} ${skyOf(mid.n?.summary?.symbol_code)}이에요.`.replace('맑음이에요', '맑아요').replace('흐림이에요', '흐려요').replace('구름 조금이에요', '구름이 조금 있어요'));
  if (temps.length) out.push(lo === hi ? `${name} 기온은 ${lo}도쯤이에요.` : `${name} 기온은 ${lo}도에서 ${hi}도예요.`); out.push(wet.length ? `${hour(wet[0].t)}쯤부터 ${snow ? '눈' : '비'} 소식이 있어요.` : '비나 눈 소식은 없어요.');
  const tip = wet.length ? snow ? '바닥이 미끄러우니 천천히 걸으세요!' : '우의를 챙기고 전기 장비를 덮어 주세요!' : wind >= 9 ? '바람이 세니 천막과 간판 고정을 꼭 확인하세요!' : hi >= 33 ? '많이 더우니 물을 자주 마시고 그늘에서 쉬세요!' : lo <= -5 ? '많이 추우니 따뜻하게 입고 손난로를 챙기세요!' : ''; if (tip) out.push(tip); return out.join(' ');
}
