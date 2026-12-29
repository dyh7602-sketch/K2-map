// 따라 하기 연습의 안내 칸: 무전을 들려주고, 누를 단추를 깜빡이게 하고, 해내면 다음으로 간다. 연습 앱에서만 쓴다
import { TOWER, WORKER, lines, who } from '../lib/practice.js'; import { TOWER_STORY, WORKER_STORY, cast, lasts, missing } from '../lib/scenes.js';
export function coacher(d) {
  const { h, nap } = d, box = h('section', { id: 'coach', hidden: true, ariaLabel: '따라 하기 연습' }); box.setAttribute('role', 'status'); document.body.append(box);
  /** 끌어 옮기기: 단추가 아닌 곳을 잡고 끌면 따라온다. 화면 밖으로는 안 나가고, 옮긴 자리는 연습하는 동안 그대로 */ let spot = null, drag = null, tiny = false; const put = () => { if (!spot || box.hidden) return; const w = box.offsetWidth, t = box.offsetHeight; box.classList.add('moved'); box.style.left = `${Math.max(4, Math.min(innerWidth - w - 4, spot.x))}px`; box.style.top = `${Math.max(4, Math.min(innerHeight - t - 4, spot.y))}px`; };
  box.addEventListener('pointerdown', e => { if (e.button || e.target.closest('button')) return; const r = box.getBoundingClientRect(); drag = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top }; box.setPointerCapture?.(e.pointerId); e.preventDefault(); });
  box.addEventListener('pointermove', e => { if (drag?.id !== e.pointerId) return; spot = { x: e.clientX - drag.dx, y: e.clientY - drag.dy }; put(); }); for (const k of ['pointerup', 'pointercancel']) box.addEventListener(k, e => { if (drag?.id === e.pointerId) { drag = null; if (spot) { const r = box.getBoundingClientRect(); spot = { x: r.left, y: r.top }; } } }); addEventListener('resize', put);
  const passed = new Set(); let mode2 = '', run = 0, lit = null, tapped = false, step = null, mode = '', of = '';
  const btn = (t, f, cls = '') => h('button', { type: 'button', className: cls, textContent: t, onclick: e => { e.stopPropagation(); f(); } }), show = (small, title, text, ...b) => { box.classList.toggle('tiny', tiny); box.replaceChildren(h('i', { className: 'grip', ariaLabel: '끌어서 옮기기' }), h('button', { type: 'button', className: 'fold1', textContent: tiny ? '＋' : '－', ariaLabel: tiny ? '설명 펴기' : '작게 접기', onclick: e => { e.stopPropagation(); tiny = !tiny; box.classList.toggle('tiny', tiny); e.currentTarget.textContent = tiny ? '＋' : '－'; put(); } }), h('small', { textContent: small }), h('b', { textContent: title }), h('p', { textContent: text }), h('div', {}, ...b)); box.hidden = false; put(); };
  /* 보이는 것 가운데 다른 것에 가려지지 않은 것부터 */ const seen = q => { const l = [...document.querySelectorAll(q)].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden'; }); return l.find(e => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), pin = e.closest('.w'); return t && (e.contains(t) || pin && pin.contains(t)); }) ?? l[0] ?? null; }, find = () => { for (const q of step?.glow ?? []) { const e = seen(q); if (e) return e; } return null; };
  const light = e => { if (lit === e && (!e || e.classList.contains('coachGlow'))) return; lit?.classList.remove('coachGlow'); lit = e; e?.classList.add('coachGlow'); };
  addEventListener('click', e => { if (step?.wait === 'tap' && step.glow.some(q => e.target.closest?.(q))) tapped = true; }, true);
  /** 안내 칸이 누를 단추를 가리면 위아래를 바꾼다(한 단계에 한 번) */ let turned = null; const dodge = e => { if (!e || !step || spot || turned === step || e.offsetHeight > 200) return; const a = e.getBoundingClientRect(), k = box.getBoundingClientRect(); if (k.right > a.left && k.left < a.right && k.bottom > a.top && k.top < a.bottom) { turned = step; box.classList.toggle('low'); } };
  function stop(text = '') { run++; mode = ''; step = null; light(null); box.hidden = true; d.mark(null); d.quit(); if (text) { show(mode2 === 'play' ? '교육용 이야기' : '따라 하기 연습', '수고하셨어요!', text, btn('처음부터 다시', () => mode2 === 'play' ? play() : start()), btn('닫기', () => { box.hidden = true; mode = ''; }, 'main')); mode = 'end'; } }
  async function radio(list, my) { const crew = d.crewOf(); for (const e of lines(list, crew)) { while (my === run && d.busy()) await nap(300); if (my !== run) return; await d.airSay(e, crew, () => my === run); await nap(500); } }
  async function start() {
    const my = ++run, me1 = d.side(); mode2 = 'try'; d.mark(null); of = me1; mode = 'on'; passed.add(me1); d.begin(); const all = me1 === 'worker' ? WORKER : TOWER;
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
  /** 교육용 이야기: 가상 근무자가 먼저 묻고, 내 말을 알아들은 만큼 대답하고 움직인다. 빠진 것이 있으면 되묻는다 */
  async function play() {
    const my = ++run, me1 = d.side(), w1 = me1 === 'worker', all = w1 ? WORKER_STORY : TOWER_STORY, ok1 = () => my === run; mode2 = 'play'; of = me1; mode = 'on'; passed.add(me1); d.begin(true); let missed = 0, done = 0;
    const air = async (tag, t, used, skip) => { const crew = d.crewOf(), p = cast(tag, crew, d.posts(), tag[0] === '@' ? used.filter(i => i !== used[tag]) : []); if (p && tag[0] === '@') used[tag] = p.id; if (p) used.push(p.id); while (ok1() && !skip() && d.busy()) await nap(250); if (!ok1() || skip()) return p; await d.airSay({ id: p?.id ?? null, name: p?.name ?? '상황실', text: t }, crew, () => ok1() && !skip()); await nap(350); return p; };
    for (const [i, s] of all.entries()) {
      let skip = false; const used = [], gone = () => skip || !ok1(), no = `교육용 이야기 ${i + 1} / ${all.length}`, next = btn('다음 상황', () => { skip = true; window.speechSynthesis?.cancel(); }), out = btn('끝내기', () => stop()), hear = t => show(no, s.title, t, next, out); let cars = null;
      d.clear(); d.mark(s.mark ?? null); box.classList.remove('low'); hear('무전을 들어 보세요.'); await nap(700);
      const fill = t => t.replace(/\{cars\}/g, (cars ?? []).join(', ')).replace(/\{car1\}/g, cars?.[0] ?? '첫 번째');
      for (const b of s.beats) {
        if (gone()) break; box.classList.toggle('low', !!b.low); for (const [k, t] of b.say ?? []) if (!gone()) { hear('무전을 들어 보세요.'); await air(k, fill(t), used, () => skip); }
        if (b.wait) { /* 단추 눌러 보기 */ let ok = false; if (!b.keep) d.clear(); const t0 = Date.now() - 1; if (b.act) d.act[b.act]?.(b.who ? cast(b.who, d.crewOf(), d.posts())?.id : null); step = b; tapped = false; show(no, s.title, b.tell, ...(b.ok ? [btn(b.ok, () => { ok = true; }, 'main')] : []), next, out); while (!gone() && !ok) { light(find()); dodge(lit); if (b.wait === 'tap' ? tapped : b.wait !== 'ok' && Date.now() - t0 > 700 && d.seen[b.wait](t0)) break; await nap(200); } step = null; light(null); if (skip || b.done) d.act.calm(); if (!gone()) { done++; await nap(b.wait === 'tap' ? 2500 : 900); } continue; }
        if (!b.eg) continue; let said = '', since = Date.now(), tries = 0, sent = false, egOn = false, blind = false, asker = b.ask ?? b.say?.at(-1) ?? ['t', '']; if (b.ask) { hear('무전을 들어 보세요.'); await air(b.ask[0], fill(b.ask[1]), used, () => skip); since = Date.now(); }
        /* 답을 기다린다 */ const draw = () => { const left = missing(b.need, said), t = `${b.tell}${said && left.length ? ` 아직 빠진 것: ${left.map(n => n.name).join(', ')}` : ''}${egOn ? ` 보기: “${b.eg}”` : ''}`; show(no, s.title, t, egOn ? btn('이 말로 보내기', () => { if (!sent) { sent = true; d.sayMe(b.eg); } }, 'main') : btn('보기 말 보기', () => { egOn = true; draw(); }), next, out); };
        step = { ...b, glow: w1 ? ['.pttOff', '#pttMe'] : ['.pttOff', '#pttAll'] }; draw();
        while (!gone()) {
          light(find()); dodge(lit); const got = d.heardMe(since); if (!got.length) { const f = b.plates ? d.fileMe(since) : null; if (f) { since = f.at + 1; const l = await d.platesOf(f); if (gone()) break; if (l.length) { cars = l; said += ` ${l.join(' ')} 0000`; break; } hear('파일을 받았어요.'); await air(asker[0], '파일은 받았습니다. 번호가 안 읽힙니다. 말로 불러 주십시오.', used, () => skip); since = Math.max(since, f.at + 1); draw(); } await nap(200); continue; }
          since = Math.max(...got.map(m => m.at)); const now1 = got.map(m => m.text).join(' '); said += ` ${b.plates ? `${now1} ${d.plates(now1).map(x => x.slice(-4)).join(' ')}` : now1}`; if (b.plates && !w1) { const l = d.plates(said); if (l.length) cars = l; } step = null; light(null); if (w1) d.act.calm(); hear('대답을 들어 보세요.');
          if (d.blind(now1)) blind = true; /* 이름을 불러 시킨 일은 그대로 한다 */ const ob = w1 ? [] : d.obey(now1); if (ob.length) for (const o of ob.slice(0, 3)) if (!gone()) { while (d.busy() && !gone()) await nap(250); await d.airSay(o, d.crewOf(), () => !gone()); }
          const left = blind ? [] : missing(b.need, said); if (!left.length || gone()) break; if (++tries >= 3) { egOn = true; missed++; }
          await air(asker[0], left[0].back, used, () => skip); step = { ...b, glow: w1 ? ['.pttOff', '#pttMe'] : ['.pttOff', '#pttAll'] }; sent = false; draw();
        }
        step = null; light(null); if (gone()) break; done++; /* ‘쓰러졌다’ 같은 말은 저절로 긴급이 된다. 답을 들었으니 끈다 */ d.act.calm(); d.tidy(); if (b.give) cars = b.give; hear(blind ? '목소리는 갔는데 글로 안 바뀌어서, 맞는지는 못 봤어요. 다음으로 넘어갈게요.' : '잘하셨어요! 대답을 들어 보세요.'); if (b.plates && !w1 && cars) d.addCars(cars); if (b.give) d.addCars(b.give); if (b.carIn && cars) d.carIn(cars[0]);
        for (const [k, p] of b.go ?? []) { const c = cast(k, d.crewOf(), d.posts(), k[0] === '@' ? used : []); if (c) { if (k[0] === '@') { used[k] = c.id; used.push(c.id); } d.send(c.id, p); } }
        for (const [k, t] of b.then ?? []) { if (gone()) break; if (k[0] === '@' && used[k]) { const t0 = Date.now(); while (!gone() && d.walking(used[k]) && Date.now() - t0 < 15000) await nap(300); } await air(k, fill(t), used, () => skip); } await nap(500);
      }
      step = null; light(null); if (!ok1()) return; if (skip) d.act.calm(); if (s.id !== 'open') d.noCars(); d.home();
    }
    d.clear(); d.mark(null); stop(`오늘 이야기를 모두 해 봤어요. ${done}가지를 해냈어요${missed ? `. ${missed}번은 보기 말이 필요했어요. 그 상황을 한 번 더 해 보세요` : ''}.`);
  }
  const off = () => { try { return localStorage.getItem('on2t-coach') === 'off'; } catch { return false; } };
  /* 들어오면 먼저 묻는다. 화면(상황실·근무자)을 바꾸면 그쪽 연습을 다시 묻는다 */ setInterval(() => { const w = d.side(); if (mode === 'on' && w !== of) return stop(); if (mode === 'ask' && (w !== of || !d.ready())) { mode = ''; box.hidden = true; } if (mode || passed.has(w) || off() || !d.ready() || document.querySelector('dialog[open]')) return; of = w; mode = 'ask'; box.classList.remove('low');
    show('연습용 앱', '따라 하기 연습을 할까요?', `가상 근무자 ${d.crewOf().filter(x => x.id !== d.me().id).length}명이 진짜처럼 무전하고 긴급도 눌러요. 깜빡이는 단추를 따라 누르면 기능을 하나씩 배울 수 있어요. [교육용 이야기]는 축제 하루를 겪어 보는 ${Math.round(lasts(w === 'worker' ? WORKER_STORY : TOWER_STORY) / 60)}분쯤의 연습이에요.`, btn('혼자 볼게요', () => { passed.add(w); mode = ''; box.hidden = true; }), btn('연습 시작', () => start(), 'main'), btn('교육용 이야기', () => play())); }, 500);
  return { start, play, stop, get on() { return mode === 'on'; }, get story() { return mode === 'on' && mode2 === 'play'; } };
}
