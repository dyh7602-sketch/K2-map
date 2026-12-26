// 업무 일지 문서로 보기: 만들어질 문서 그대로 보고, 고쳐서 저장하고, 워드(고칠 수 있는 파일)·PDF로 내려받거나 보낸다
export function docViewer(h, d) {
  const box = h('dialog', { id: 'paperBox' }); document.body.append(box); box.addEventListener('cancel', e => { if (dirty()) { e.preventDefault(); shut(); } });
  let j = null, was = null, edit = false, kind = 'docx', sure = '', note = '', made = {}; const KEYS = [['title', '업무명'], ['author', '작성자'], ['day', '주간 근무'], ['night', '야간 근무'], ['orders', '지시사항'], ['work', '업무 내용'], ['special', '특이사항']];
  const text = x => KEYS.map(([k]) => x?.[k] ?? '').join('\u0001'), dirty = () => !!j && text(j) !== was, tell = t => { note = t; const p = box.querySelector('.docNote'); if (p) p.textContent = t; };
  const file = k => { const sig = `${text(j)}/${j.date}/${j.shots.filter(s => s.still).length}`; if (made[k]?.sig !== sig) made[k] = { sig, f: (k === 'docx' ? d.word(j) : d.pdf(j)).catch(e => { console.warn(e); return null; }) }; return made[k].f; };
  const twice = (key, f) => () => { if (sure !== key) { sure = key; draw(); setTimeout(() => { if (sure === key) { sure = ''; if (box.open) draw(); } }, 6000); return; } sure = ''; f(); };
  const shut = () => { if (dirty() && sure !== 'shut') { sure = 'shut'; tell('고친 것을 아직 저장하지 않았어요. 그냥 닫으려면 한 번 더 누르세요.'); setTimeout(() => { if (sure === 'shut') sure = ''; }, 6000); return; } sure = ''; box.close(); };
  const save = () => { d.save(j); was = text(j); edit = false; note = '저장했어요. 문서에도 고친 내용이 들어가요.'; draw(); };
  const down = async k => { tell('파일을 만들고 있어요'); const f = await file(k); if (!f) return tell('파일을 만들지 못했어요. 다시 눌러 주세요.'); d.down(f); tell(`내려받았어요: ${f.name}${k === 'docx' ? '. 휴대폰이나 컴퓨터의 워드, 한글, 구글 문서에서 열어 고칠 수 있어요.' : ''}`); };
  const send = to => async () => { if (to === 'sms') return d.send({ title: `업무 일지 ${j.date}`, text: d.text(j), now: 'sms' }); const f = await file(kind); if (!f) return tell('파일을 만들지 못했어요. 다시 눌러 주세요.'); d.send({ title: f.name, text: '', file: f, now: to }); };
  const b = (cls, t, f, more = {}) => h('button', { type: 'button', className: cls, textContent: t, onclick: f, ...more });
  let big = false; /** A4 종이 그대로 그린다 */ async function sheets(el) { const sig = text(j) + j.shots.filter(s => s.still).length; const l = await d.pages({ ...j, talk: '' }).catch(e => { console.warn(e); return []; }); if (box.contains(el) && sig === text(j) + j.shots.filter(s => s.still).length) el.replaceChildren(...l); }
  function draw() {
    const top = box.scrollTop, field = ([k, name]) => { const long = ['orders', 'work', 'special'].includes(k), num = ['day', 'night'].includes(k), e = h(long ? 'textarea' : 'input', { value: j[k], ...(long ? { rows: 4 } : { maxLength: 60 }), ...(num && { type: 'number', inputMode: 'numeric', min: 0, max: 99999, placeholder: '명' }) }); e.oninput = () => { j[k] = long ? e.value : e.value.trim(); }; return h('label', {}, num ? `${name} 인원` : name, e); }, paper = h('div', { className: `a4s${big ? ' big' : ''}` });
    box.replaceChildren(h('div', { className: 'preHead' }, h('b', { textContent: edit ? '문서 수정' : '문서로 보기' }), h('div', {}, ...(edit ? [] : [b('', big ? '한 장 보기' : '크게 보기', () => { big = !big; draw(); })]), b('', '✕ 닫기', shut))),
      edit ? h('div', { className: 'docEdit' }, ...KEYS.map(field)) : paper,
      h('div', { className: 'docBar' }, h('p', { className: 'docNote', role: 'status', textContent: note }),
        ...(edit ? [h('div', { className: 'pair' }, b('', '고치기 취소', () => { const o = was.split('\u0001'); KEYS.forEach(([k], i) => { j[k] = o[i]; }); edit = false; note = ''; draw(); }), b('main', '저장', save))]
          : [h('div', { className: 'pair' }, b('fix', '수정', () => { edit = true; note = '고친 뒤 [저장]을 누르세요.'; draw(); box.scrollTop = 0; }), b('del', sure === 'del' ? '한 번 더 누르면 지워요' : '지우기', twice('del', () => { box.close(); d.drop(j); }))),
            h('div', { className: 'pair' }, b('main word', '워드로 내려받기', () => down('docx')), b('pdf', 'PDF로 내려받기', () => down('pdf'))), h('p', { className: 'hint', textContent: '워드 파일은 내려받은 뒤에도 휴대폰이나 컴퓨터에서 고칠 수 있어요. PDF는 보기만 돼요.' }),
            h('div', { className: 'docKind', role: 'group', ariaLabel: '보낼 파일' }, h('span', { textContent: '보낼 파일' }), ...[['docx', '워드 (수정용)'], ['pdf', 'PDF (보기용)']].map(([k, t]) => { const x = b('', t, () => { kind = k; draw(); }); x.setAttribute('aria-pressed', kind === k); return x; })),
            h('div', { className: 'three' }, b('toKakao', '카톡으로 보내기', send('kakao')), b('toSms', '문자로 보내기', send('sms')), b('toMail', '메일로 보내기', send('mail')))]))); box.scrollTop = top; if (!edit) { sheets(paper); file(kind); }
  }
  return function open(x, date) { j = { title: '', author: '', day: '', night: '', orders: '', work: '', special: '', ...d.load(x, date) }; was = text(j); edit = false; sure = ''; note = ''; made = {}; draw(); if (!box.open) box.showModal(); box.scrollTop = 0; setTimeout(() => { /* 사진은 조금 늦게 온다 */ if (box.open && !edit && j.date === date) { const n = j.shots.filter(s => s.still).length; for (const s of j.shots) s.still ||= d.still(s.id); if (j.shots.filter(s => s.still).length > n) draw(); } }, 2500); };
}
