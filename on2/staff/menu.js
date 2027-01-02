// 처음 메뉴 화면: 무전만 쓸지, 모든 기능을 쓸지 고른다 (사용자 말, 2027-01-01)
import { MENU } from '../lib/menu.js';
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const SUB = { talk: '무전 앱만 사용해요', all: '무전, 행사장 지도, 근무지 위치 확인까지' };
/** 고를 때까지 기다린다. ok(v)가 저장을 끝내면 닫힌다 */
export function pickMenu({ boss, crew = false }) {
  return new Promise(done => {
    const b = (k, n) => h('button', { type: 'button', className: `menuOne ${k}`, onclick: () => { box.remove(); done(k); } }, h('i', { textContent: n }), h('span', {}, h('b', { textContent: MENU[k] }), h('small', { textContent: SUB[k] })));
    const box = h('section', { id: 'menuPick', role: 'dialog', ariaLabel: '메뉴 고르기' }, h('div', {}, h('h2', { textContent: '어떻게 사용할까요?' }), b('talk', '1'), b('all', '2'), h('p', { className: 'hint', textContent: crew ? '무전은 1번과 2번 어느 쪽에서나 그대로 돼요.' : boss ? '관리자는 맨 아래 [1·2번 선택] 단추로 언제든 오갈 수 있어요.' : '고른 메뉴로 근무자를 초대해요. 초대받은 사람도 같은 메뉴로 들어와요. 나중에 바꾸려면 관리자에게 말해 주세요.' })));
    document.body.append(box); box.querySelector('button').focus({ preventScroll: true });
  });
}
