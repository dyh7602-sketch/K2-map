// 가상 근무자(미리 배치한 사람)와 나누는 말. 진짜 근무자에게는 아무것도 가지 않고, 총괄만 읽는 칸(crew)에 함께 남는다
import { distance } from './geo.js';
export const KEEP = 30, PACE = 1.4;
const flat = s => String(s ?? '').replace(/[\s.,!?~·]/g, '');
/** 말에 들어 있는 장소. 가장 긴 이름을 고른다 */ export const placeIn = (text, posts) => { const t = flat(text); return posts.filter(p => flat(p.name).length > 1 && t.includes(flat(p.name))).sort((a, b) => flat(b.name).length - flat(a.name).length)[0] ?? null; };
/** 상황실의 말에 가상 근무자가 하는 대답 → { say, go } go: 그 장소로 걸어간다 */
export function answer(text, { posts = [], post = '', job = '', way = false } = {}) {
  const t = flat(text), to = placeIn(text, posts), no = /하지마|말고|말아/.test(t);
  if (to && !no && /이동|가주|가세|가요|가서|가줘|가봐|옮겨|옮기|배치|안내|지원/.test(t)) return { say: `네, ${to.name} 쪽으로 이동하겠습니다`, go: to };
  if (/어디|위치/.test(t)) return { say: post ? `지금 ${post}에 있습니다` : '지금 맡은 자리에 있습니다' };
  if (/들리|들려|응답|나와라|나오세요/.test(t)) return { say: '네, 잘 들립니다' };
  if (/순찰/.test(t)) return { say: way ? '네, 순찰 계속 돌겠습니다' : '네, 순찰하겠습니다. [기능]에서 순찰할 곳을 찍어 주세요' };
  if (/업무|할일|뭐해|뭐하/.test(t)) return { say: job ? `제 업무는 ${job.slice(0, 80)}입니다` : '아직 받은 업무 내용이 없습니다' };
  if (/이상없|이상유무|특이사항|상황어때|괜찮/.test(t)) return { say: '네, 이상 없습니다' };
  if (/쉬|휴식|교대|식사/.test(t)) return { say: '네, 교대하고 쉬겠습니다' };
  if (/수고|고생|고마|감사/.test(t)) return { say: '네, 감사합니다' };
  return { say: '네, 알겠습니다' };
}
/** 말을 하나 더 남긴다. 오래된 것부터 빠진다 */ export const addTalk = (p, ...l) => [...(p.talk ?? []), ...l.map(m => ({ ...m, t: String(m.t).slice(0, 300) }))].slice(-KEEP);
/** 모두에게 한 말과 그 사람에게 한 말을 시간 순서로 */ export const talkOf = (c, p) => [...(p.talk ?? []), ...(c?.all ?? []).filter(m => m.at >= (p.born ?? 0)).flatMap(m => m.who ? /* 이름을 부른 말: 대답은 부른 사람의 말에 따로 있다 */ [{ ...m, me: 1, all: 1 }] : [{ ...m, me: 1, all: 1 }, { t: '네, 알겠습니다', at: m.at + 1 }])].sort((a, b) => a.at - b.at);
/** 길을 보내면 걸어가는 중의 자리. 다 갔으면 null */
export function goingAt(p, t) { const g = p.go; if (!g) return null; const all = distance(g, p), d = Math.max(0, t - g.at) / 1000 * PACE; if (!(all > 1) || d >= all) return null; const k = d / all; return { lat: g.lat + (p.lat - g.lat) * k, lng: g.lng + (p.lng - g.lng) * k, go: true, left: p.lng < g.lng }; }
