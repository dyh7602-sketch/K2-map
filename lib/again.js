// [말하기] → [무전 다시 듣기]: 최근 무전 세 개를 다시 듣는다. 가장 새 것이 맨 위
const SKIP = ['갈게요', '해제', '도착', '출동', '이동', '일정', '일정취소', '포지션삭제', '이름', '차량추가', '차량수정', '차량삭제', '말삭제', '계약서명', 'AI'];
/** 상황실이 받은 말: 근무자들이 한 말 가운데 새 것부터 */
export function heardBy(log, { find, inScope = () => true, n = 3 } = {}) { const out = []; for (let i = log.length - 1; i >= 0 && out.length < n; i--) { const m = log[i], w = find(m.worker); if (m.from === 'tower' || !w || !inScope(m.site ?? w.site) || SKIP.includes(m.kind) || !(m.text ?? '').trim() || /^(사진|영상)을 보냈어요$/.test(m.text)) continue; out.push({ id: m.id, who: w.name, text: m.text, at: m.at, log: m }); } return out; }
/** 세 개만, 새 것부터 */
export const last3 = (list, n = 3) => [...list].sort((a, b) => b.at - a.at).slice(0, n);
