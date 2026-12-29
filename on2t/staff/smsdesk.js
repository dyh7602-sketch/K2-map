// 노트북에는 문자 앱이 없다. 그대로 두면 윈도우가 "크롬 / 앱" 고르는 창을 띄우고 문자는 안 간다. 그래서 노트북에서는 글을 보여 주고 복사하게 한다
export const canSms = (ua = navigator.userAgent, touch = navigator.maxTouchPoints ?? 0) => /Android|iPhone|iPad|iPod/i.test(ua) || /Macintosh/.test(ua) && touch > 1;
export const smsParts = href => { const [to, q = ''] = String(href).replace(/^sms:/, '').split('?'), m = /(?:^|&)body=([^&]*)/.exec(q); return { to, text: m ? decodeURIComponent(m[1]) : '' }; };
let box = null;
function show(href) {
  const { to, text } = smsParts(href), el = (t, o) => Object.assign(document.createElement(t), o), copy = async (v, b, done) => { try { await navigator.clipboard.writeText(v); b.textContent = done; } catch { b.textContent = '글을 끌어서 복사해 주세요'; } };
  if (!box) { box = el('dialog', { id: 'smsDesk' }); document.body.append(box); }
  const all = el('button', { type: 'button', className: 'main', textContent: '보낼 글 복사하기' }), num = el('button', { type: 'button', textContent: `번호 복사 (${to})` }), end = el('button', { type: 'button', textContent: '닫기' }), t = el('textarea', { readOnly: true, value: text, rows: 6 }); t.setAttribute('aria-label', '보낼 글');
  all.onclick = () => copy(text, all, '복사했어요. 카톡에 붙여 넣으세요'); num.onclick = () => copy(to, num, '번호를 복사했어요'); end.onclick = () => box.close();
  box.replaceChildren(el('h2', { textContent: '노트북에서는 문자를 보낼 수 없어요' }), el('p', { textContent: '문자는 휴대폰에서 보내 주세요. 휴대폰에서 ON-지기를 열고 같은 단추를 누르면 문자 앱이 열려요.' }), el('p', { textContent: '카카오톡 PC로 보내려면 아래 글을 복사해서 붙여 넣으세요.' }), t, all, ...(to && !to.includes(',') ? [num] : []), end); if (!box.open) box.showModal();
}
/** 문자 앱을 연다. 노트북이면 안내를 띄운다 */ export function smsGo(href) { if (canSms()) location.href = href; else show(href); }
if (typeof document !== 'undefined') document.addEventListener('click', e => { const a = e.target.closest?.('a[href^="sms:"]'); if (!a || canSms()) return; e.preventDefault(); e.stopPropagation(); show(a.getAttribute('href')); }, true);
