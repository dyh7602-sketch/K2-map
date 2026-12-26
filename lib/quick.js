// 기본 답변: 골라서 누르면 바로 보낸다
export const CREW = ['네, 확인했습니다.', '네, 이동하겠습니다.', '확인!', '이동 바랍니다.', 'W.C 메이크업 지원 부탁드립니다.', '근무지 도착 완료', 'C.P에 식사 왔습니다.'];
export const BOSS = ['CP로 이동 바랍니다.', '전달 사항 확인하셨나요?', '식사하세요~', '오늘 하루도 안전사고 없는 하루를 부탁합니다. 수고하세요~'];
/** 저마다 넣고 고친 기본 답변. text: 이 기기에 적어 둔 것, base: 처음 목록 */
export const QUICK_MAX = 30;
export function quickList(text, base) { try { const l = JSON.parse(text ?? 'null'); return Array.isArray(l) ? l.filter(t => typeof t === 'string' && t.trim()).slice(0, QUICK_MAX) : [...base]; } catch { return [...base]; } }
/** at: 고칠 자리(-1이면 새로 넣기). 빈 글이나 똑같은 글은 넣지 않는다 → { list, error } */
export function quickPut(list, at, text) { const t = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 200); if (!t) return { list, error: '보낼 말을 적어 주세요' }; if (list.some((x, i) => x === t && i !== at)) return { list, error: '똑같은 답변이 이미 있어요' }; if (at < 0 && list.length >= QUICK_MAX) return { list, error: `${QUICK_MAX}개까지 넣을 수 있어요` }; return { list: at < 0 ? [...list, t] : list.map((x, i) => i === at ? t : x), error: '' }; }
