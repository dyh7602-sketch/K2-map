// 메뉴 둘: 무전만(talk), 모든 기능(all). 총괄이 처음에 고르고, 초대받은 사람은 그 메뉴로 들어간다 (사용자 말, 2027-01-01)
export const MENU = { talk: '무전만 사용하기', all: '모든 기능 사용하기' };
/** both: 관리자가 1번과 2번을 오갈 수 있게 해 준 근무자 (사용자 말, 2027-01-02) */ export const isMenu = v => v === 'talk' || v === 'all' || v === 'both';
export const NAMES = { talk: '무전만', all: '모든 기능', both: '1·2번 오가기' }, nextMenu = v => ({ talk: 'all', all: 'both', both: 'talk' })[v] ?? 'talk';
/** 이 근무자가 1번과 2번을 오갈 수 있는가 */ export const bothFor = w => w?.menu === 'both';
/** 이 근무자가 무전만 쓰는가: 관리자가 그 사람에게 정한 것이 먼저, 없으면 그 행사장의 총괄이 고른 것 */
export const talkFor = (w, x) => (isMenu(w?.menu) ? w.menu : x?.menu) === 'talk';
/** 회사·팀이 통째로 무전만 고른 행사장은 위치를 받지 않는다 */
export const noSpotAt = x => x?.menu === 'talk';
/** 회사 총괄이 고른 메뉴를 모든 행사장에 똑같이. 바뀐 것이 있으면 true */
export function spreadMenu(sites, first = () => true) { const l = sites.filter(x => first(x.id)), v = l.find(x => isMenu(x.menu))?.menu; let hit = false; if (v) for (const x of l) if (!isMenu(x.menu)) { x.menu = v; hit = true; } return hit; }
