// [말하기] → [무전 다시 듣기]: 최근 무전 세 개를 다시 듣는다. 가장 새 것이 맨 위
const SKIP = ['갈게요', '해제', '도착', '출동', '이동', '일정', '일정취소', '포지션삭제', '이름', '차량추가', '차량수정', '차량삭제', '말삭제', '계약서명', 'AI'];
export const heardOne = (m, w, inScope) => m.kind !== '파일' && !m.media && m.from !== 'tower' && !!w && inScope(m.site ?? w.site) && !SKIP.includes(m.kind) && !!(m.text ?? '').trim() && !/^(사진|영상)을 보냈어요$/.test(m.text);
/** 근무자마다 최근 n개씩. 방금 무전한 사람이 맨 위 → [{ id, name, w, at, list }] */
export function byCrew(log, { find, inScope = () => true, n = 3 } = {}) { const of = new Map(); for (const m of [...log].sort((a, b) => b.at - a.at)) { const w = find(m.worker); if (!heardOne(m, w, inScope)) continue; let g = of.get(m.worker); if (!g) of.set(m.worker, g = { id: m.worker, name: w.name, w, at: m.at, list: [] }); if (g.list.length < n) g.list.push({ id: m.id, who: w.name, text: m.text, at: m.at, log: m }); } return [...of.values()]; }
/** 근무자별 무전 묶음에 그 사람이 보낸 사진·영상·파일을 더한다. files: [{ id, key, name, w, at, … }] → 묶음마다 files(새 것부터 n개). 파일만 보낸 사람도 나온다 */
export function withFiles(groups, files, n = 5) { const of = new Map(groups.map(g => [g.id, { ...g, files: [] }])); for (const f of [...files].sort((a, b) => b.at - a.at)) { let g = of.get(f.key); if (!g) of.set(f.key, g = { id: f.key, name: f.name, w: f.w ?? {}, at: f.at, list: [], files: [] }); g.at = Math.max(g.at, f.at); if (g.files.length < n) g.files.push(f); } return [...of.values()].sort((a, b) => b.at - a.at); }
/** 세 개만, 새 것부터 */
export const last3 = (list, n = 3) => [...list].sort((a, b) => b.at - a.at).slice(0, n);
