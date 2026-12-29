// 지도 위의 글: 그림으로 만들어 지도에 붙인다. 그래서 끌어서 옮기고, 돌리고, 키우고, 색을 섞을 수 있다
import { LIGHT, points } from '../lib/shapes.js';
export const BLENDS = ['#f97316,#db2777', '#0ea5e9,#1d4ed8', '#22c55e,#0f766e', '#a855f7,#ec4899', '#facc15,#ea580c', '#ef4444,#7f1d1d'];
export const HEFT = [['가늘게', 400], ['보통', 600], ['굵게', 800]], heft = s => s?.fw ?? 600;
/* 휴대폰의 한글 글꼴은 보통과 굵은 것 둘뿐이라 600도 굵게 나온다. 보통은 400으로, 가늘게는 테두리를 깎아 더 얇게 그린다 */ const FONT = w => `${w > 700 ? 700 : 400} 96px "Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif`, made = new Map(), pen = document.createElement('canvas').getContext('2d');
/** 글의 가로 ÷ 세로 */ export const ratio = (text, w = 600) => { pen.font = FONT(w); return Math.max(.8, (pen.measureText(text || ' ').width + 44) / 140); };
/** 칸의 크기를 글에 맞춘다: 세로는 그대로, 가로는 글 길이만큼 */ export const fitText = (s, from = 'h') => { const k = ratio(s.name, heft(s)); return from === 'w' ? { ...s, h: s.w / k } : { ...s, w: s.h * k }; };
function picture(s) {
  const w = heft(s), key = `${s.name}|${w}|${s.blend ?? s.color}`, had = made.get(key); if (had) return had; const c = document.createElement('canvas'), k = ratio(s.name, w); c.height = 140; c.width = Math.round(140 * k); const x = c.getContext('2d'); x.font = FONT(w); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = !s.blend && LIGHT.includes(s.color) ? (w > 700 ? 9 : 5) : w > 700 ? 14 : 9; x.strokeStyle = !s.blend && LIGHT.includes(s.color) ? '#131722' : '#fff'; x.strokeText(s.name, c.width / 2, 74);
  if (s.blend) { const [a, b] = s.blend.split(','), g = x.createLinearGradient(16, 0, c.width - 16, 0); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; } else x.fillStyle = s.color ?? '#1d4ed8'; x.fillText(s.name, c.width / 2, 74); if (w < 500 && !(!s.blend && LIGHT.includes(s.color))) { x.lineWidth = 2.6; x.strokeStyle = '#fff'; x.strokeText(s.name, c.width / 2, 74); } const url = c.toDataURL('image/png'); if (made.size > 80) made.clear(); made.set(key, url); return url;
}
/** 새 방식의 글(big)만 지도에 붙인다. 없어진 것은 뗀다 */
export function paintTexts(map, list) {
  if (!map.getSource?.('draw')) return; const want = new Map(list.filter(s => s.type === 'text' && s.big && s.name).map(s => [`tx-${s.id}`, s])), have = map._texts ??= new Map();
  for (const id of [...have.keys()]) if (!want.has(id)) { if (map.getLayer(id)) map.removeLayer(id); if (map.getSource(id)) map.removeSource(id); have.delete(id); }
  for (const [id, s] of want) { const url = picture(s), at = points(s).map(q => [q.lng, q.lat]) /* 왼쪽 위부터 시계 방향 */, sig = JSON.stringify(at), old = have.get(id); if (!map.getSource(id)) { map.addSource(id, { type: 'image', url, coordinates: at }); map.addLayer({ id, type: 'raster', source: id, paint: { 'raster-fade-duration': 0 } }, map.getLayer('spots') ? 'spots' : undefined); } else if (old?.url !== url) map.getSource(id).updateImage({ url, coordinates: at }); else if (old.sig !== sig) map.getSource(id).setCoordinates(at); map.setPaintProperty(id, 'raster-opacity', s.op ?? 1); have.set(id, { url, sig }); }
}
