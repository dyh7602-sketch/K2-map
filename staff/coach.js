// 따라 하기 연습의 안내 칸: 무전을 들려주고, 누를 단추를 깜빡이게 하고, 해내면 다음으로 간다. 연습 앱에서만 쓴다
import { TOWER, WORKER, lines, who } from '../lib/practice.js';
export function coacher(d) {
  const { h, nap } = d, box = h('section', { id: 'coach', hidden: true, ariaLabel: '따라 하기 연습' }); box.setAttribute('role', 'status'); document.body.append(box);
  const passed = new Set(); let run = 0, lit = null, tapped = false, step = null, mode = '', of = '';
  const btn = (t, f, cls = '') => h('button', { type: 'button', className: cls, textContent: t, onclick: e => { e.stopPropagation(); f(); } }), show = (small, title, text, ...b) => { box.replaceChildren(h('small', { textContent: small }), h('b', { textContent: title }), h('p', { textContent: text }), h('div', {}, ...b)); box.hidden = false; };
  /* 보이는 것 가운데 다른 것에 가려지지 않은 것부터 */ const seen = q => { const l = [...document.querySelectorAll(q)].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden'; }); return l.find(e => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), pin = e.closest('.w'); return t && (e.contains(t) || pin && pin.contains(t)); }) ?? l[0] ?? null; }, find = () => { for (const q of step?.glow ?? []) { const e = seen(q); if (e) return e; } return null; };
  const light = e => { if (lit === e && (!e || e.classList.contains('coachGlow'))) return; lit?.classList.remove('coachGlow'); lit = e; e?.classList.add('coachGlow'); };
  addEventListener('click', e => { if (step?.wait === 'tap' && step.glow.some(q => e.target.closest?.(q))) tapped = true; }, true);
  /** 안내 칸이 누를 단추를 가리면 위아래를 바꾼다(한 단계에 한 번) */ let turned = null; const dodge = e => { if (!e || !step || turned === step || e.offsetHeight > 200) return; const a = e.getBoundingClientRect(), k = box.getBoundingClientRect(); if (k.right > a.left && k.left < a.right && k.bottom > a.top && k.top < a.bottom) { turned = step; box.classList.toggle('low'); } };
  function stop(text = '') { run++; mode = ''; step = null; light(null); box.hidden = true; d.quit(); if (text) { show('따라 하기 연습', '수고하셨어요!', text, btn('처음부터 다시', () => start()), btn('닫기', () => { box.hidden = true; mode = ''; }, 'main')); mode = 'end'; } }
  async function radio(list, my) { const crew = d.crewOf(); for (const e of lines(list, crew)) { while (my === run && d.busy()) await nap(300); if (my !== run) return; await d.airSay(e, crew, () => my === run); await nap(500); } }
  async function start() {
    const my = ++run, me1 = d.side(); of = me1; mode = 'on'; passed.add(me1); d.begin(); const all = me1 === 'worker' ? WORKER : TOWER;
    for (const [i, s] of all.entries()) {
      const no = `${i + 1} / ${all.length}`; let skip = false, ok = false, again = false, t0 = 0; step = null; tapped = false; light(null); if (!s.keep) d.clear(); box.classList.toggle('low', !!s.low); const cut = btn('건너뛰기', () => { skip = true; }), out = btn('연습 끝', () => stop());
      do { again = false; if (s.say) { show(no, s.title, '가상 근무자가 무전하고 있어요. 들어 보세요.', cut, out); const r = radio(s.say, my); let over = false; r.then(() => { over = true; }); while (!over && !skip && my === run) await nap(150); if (skip && !over) { window.speechSynthesis?.cancel(); await r; } if (my !== run) return; if (skip) break; }
        if (s.act) d.act[s.act]?.(s.who ? who(s.who, d.crewOf())?.id : null); t0 = Date.now() - 1; step = s; tapped = false;
        show(no, s.title, s.tell, ...(s.ok ? [btn(s.ok, () => { ok = true; }, 'main')] : []), ...(s.say ? [btn('다시 듣기', () => { again = true; })] : []), cut, out);
        while (my === run && !skip && !ok && !again) { light(find()); dodge(lit); if (s.wait === 'tap' ? tapped : s.wait !== 'ok' && Date.now() - t0 > 700 && d.seen[s.wait](t0)) break; await nap(200); }
      } while (again && my === run);
      if (my !== run) return; if (skip) { if (s.act === 'sos' || s.wait === 'myCalm' || s.done) d.act.calm(); step = null; continue; }
      if (s.done) d.act[s.done](); light(null); show(no, `${s.title} · 잘하셨어요`, s.after ? '대답을 들어 보세요.' : '다음으로 넘어갈게요.', cut, out); await nap(s.wait === 'ok' ? 300 : s.stay || s.wait === 'tap' || s.wait === 'again' ? 3500 : 1200); if (my !== run) return; step = null; if (s.after) await radio(s.after, my); if (my !== run) return;
    }
    d.clear(); stop('기능을 모두 눌러 봤어요. 이제 마음대로 눌러 보거나 처음부터 다시 해 보세요.');
  }
  const off = () => { try { return localStorage.getItem('onj-coach') === 'off'; } catch { return false; } };
  /* 들어오면 먼저 묻는다. 화면(상황실·근무자)을 바꾸면 그쪽 연습을 다시 묻는다 */ setInterval(() => { const w = d.side(); if (mode === 'on' && w !== of) return stop(); if (mode === 'ask' && (w !== of || !d.ready())) { mode = ''; box.hidden = true; } if (mode || passed.has(w) || off() || !d.ready() || document.querySelector('dialog[open]')) return; of = w; mode = 'ask'; box.classList.remove('low');
    show('연습용 앱', '따라 하기 연습을 할까요?', `가상 근무자 ${d.crewOf().filter(x => x.id !== d.me().id).length}명이 진짜처럼 무전하고 긴급도 눌러요. 깜빡이는 단추를 따라 누르면 기능을 하나씩 배울 수 있어요.`, btn('혼자 볼게요', () => { passed.add(w); mode = ''; box.hidden = true; }), btn('연습 시작', () => start(), 'main')); }, 500);
  return { start, stop, get on() { return mode === 'on'; } };
}
