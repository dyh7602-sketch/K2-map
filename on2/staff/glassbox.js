// [기능]을 누르면 나오는 칸: 주위 농도, 건물 하나·원·네모로 고르기, 고른 건물 농도와 크기, 보는 방향
import { MOST } from '../lib/bigger.js';
const h = (t, o = {}, ...k) => { const e = Object.assign(document.createElement(t), o); e.append(...k); return e; };
/** 두 지도가 같이 쓰는 보기 값. 이 기기에만 남는다 */
export const view = { wall: .42, dim: .4, body: .25, k: 1, hand: false, info: true };
try { const o = JSON.parse(localStorage.getItem('on2-seethru') ?? '{}'); for (const k of ['wall', 'dim', 'body']) if (o[k] >= 0 && o[k] <= 1) view[k] = o[k]; } catch { /* 처음 값 */ }
const keep = () => { try { localStorage.setItem('on2-seethru', JSON.stringify({ wall: view.wall, dim: view.dim, body: view.body })); } catch { /* 이번만 */ } };
/** o: { boss(고를 수 있는가), one(), glass(), setGlass(on), paint(), size(k), pick(), draw(kind), all(), look(pitch|null, 도는 각) } */
export function glassBox(o) {
  const b = (text, onclick, className = '') => h('button', { type: 'button', textContent: text, onclick, className }), bar = (label, min, max, step, get, set) => { const v = h('output'), i = h('input', { type: 'range', min, max, step }), e = h('label', { className: 'thinBar' }, h('span', { textContent: label }), i, v); i.setAttribute('aria-label', label); i.oninput = () => set(+i.value); e.put = (text, name) => { if (name) e.firstChild.textContent = name; if (document.activeElement !== i || +i.value !== get()) i.value = get(); v.textContent = text; }; return e; };
  const pct = v => `${Math.round(v * 100)}%`, near = b('주위 건물 투명하게', () => { o.setGlass(!o.glass()); draw(); }), one = b('건물 하나만', () => { shut(); o.pick(); }), ring = b('원으로 고르기', () => { shut(); o.draw('circle'); }), rect = b('네모로 고르기', () => { shut(); o.draw('rect'); }), cutting = b('층별로 갈라 보기', () => { shut(); o.floors(); }, 'all'), all = b('전체 보기', () => { o.all(); draw(); }, 'all');
  const thin = bar('주위 농도', 0, 1, .02, () => o.one() ? view.dim : view.wall, v => { if (o.one()) view.dim = v; else { view.wall = v; if (!o.glass()) o.setGlass(true); } keep(); o.paint(); draw(); }), body = bar('고른 건물 농도', 0, 1, .02, () => o.one()?.flat ? view.wall : view.body, v => { if (o.one()?.flat) view.wall = v; else view.body = v; keep(); o.paint(); draw(); }), big = bar('건물 크기', 1, MOST, .1, () => view.k, v => { o.size(v); draw(); });
  const turn = (t, name, by) => { const x = b(t, () => o.look(null, by)); x.setAttribute('aria-label', name); return x; }, hand = b('손으로 키우기', () => { view.hand = !view.hand; draw(); }), looks = h('div', { className: 'thinRow' }, b('위', () => o.look(0, 0)), b('45도', () => o.look(45, 0)), b('옆', () => o.look(78, 0)), turn('↺', '왼쪽으로 돌리기', -45), turn('↻', '오른쪽으로 돌리기', 45));
  const picks = h('div', { className: 'thinRow' }, one, ring, rect), tip = h('small'), box = h('div', { className: 'glassBox', hidden: true }, h('div', { className: 'thinHead' }, h('b', { textContent: '기능' }), b('✕', () => shut())), picks, cutting, near, thin, body, big, hand, tip, looks, all); box.setAttribute('role', 'group'); box.setAttribute('aria-label', '기능'); box.querySelector('.thinHead button').setAttribute('aria-label', '닫기');
  for (const n of ['pointerdown', 'click', 'dblclick', 'touchstart', 'wheel']) box.addEventListener(n, e => e.stopPropagation(), { passive: true });
  function draw() { if (box.hidden) return; const x = o.one(), house = !!x && !x.flat; near.hidden = !!x; near.setAttribute('aria-pressed', o.glass()); thin.put(pct(x ? view.dim : o.glass() ? view.wall : .95), x ? '주위 농도' : '건물 농도'); ring.hidden = rect.hidden = !o.boss; cutting.hidden = !house; body.hidden = !x; body.put(pct(x?.flat ? view.wall : view.body), x?.flat ? '안쪽 건물 농도' : '고른 건물 농도'); big.hidden = hand.hidden = !house; big.put(`${view.k.toFixed(1)}배`); hand.setAttribute('aria-pressed', view.hand); tip.hidden = !house || !view.hand; tip.textContent = '지도는 멈춰 있어요. 두 손가락(컴퓨터는 마우스 바퀴)으로 건물만 키우세요. 한 손가락으로 밀면 옆을 볼 수 있어요.'; all.hidden = !x || !o.boss; }
  const shut = () => { box.hidden = true; }; return { box, draw, shut, open() { box.hidden = !box.hidden; draw(); } };
}
/** 손으로 건물만 키우기: 켜 있는 동안 두 손가락과 바퀴는 지도가 아니라 건물을 키운다 */
export function handGrow(el, on, size) {
  let d0 = 0, k0 = 1; const far = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), stop = e => { e.preventDefault(); e.stopPropagation(); };
  el.addEventListener('touchstart', e => { if (!on() || e.touches.length < 2) return; stop(e); d0 = far(e.touches); k0 = view.k; }, { capture: true, passive: false });
  el.addEventListener('touchmove', e => { if (!on() || e.touches.length < 2 || !d0) return; stop(e); size(k0 * far(e.touches) / d0); }, { capture: true, passive: false });
  el.addEventListener('touchend', () => { d0 = 0; }, true); el.addEventListener('wheel', e => { if (!on()) return; stop(e); size(view.k * Math.exp(-e.deltaY / 500)); }, { capture: true, passive: false });
}
/** 지도 위에 끌어서 원·네모 그리기 → 끝나면 done(누른 자리, 놓은 자리). 지도는 그동안 멈춘다 */
export function dragDraw(el, kind, done, no) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), m = document.createElementNS(NS, kind === 'rect' ? 'rect' : 'circle'), pad = h('div', { className: 'dragPad' }); s.append(m); pad.append(s, h('b', { textContent: kind === 'rect' ? '손가락으로 끌어서 네모를 그리세요' : '가운데를 누르고 끌어서 원을 그리세요' }), h('button', { type: 'button', textContent: '그만두기', onclick: () => { pad.remove(); no?.(); } })); let a = null; const at = e => { const r = pad.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }, set = o => { for (const [k, v] of Object.entries(o)) m.setAttribute(k, v); };
  pad.onpointerdown = e => { if (e.target.tagName === 'BUTTON') return; a = at(e); pad.setPointerCapture(e.pointerId); }; pad.onpointermove = e => { if (!a) return; const b = at(e); if (kind === 'rect') set({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) }); else set({ cx: a.x, cy: a.y, r: Math.hypot(b.x - a.x, b.y - a.y) }); };
  pad.onpointerup = e => { if (!a) return; const b = at(e), s0 = a; a = null; if (Math.hypot(b.x - s0.x, b.y - s0.y) < 20) return; pad.remove(); done(s0, b); }; pad.onpointercancel = () => { a = null; }; el.after(pad); return () => pad.remove();
}
