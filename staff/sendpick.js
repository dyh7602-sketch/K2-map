// 보낼 곳 고르기: 업무 일지 · 카카오톡 · 문자 · 메일. 휴대폰은 [공유] 창으로, 노트북은 글을 복사하거나 파일을 내려받아 붙여 넣게 한다
import { smsGo } from './smsdesk.js';
export function sendPicker(h) {
  const box = h('dialog', { id: 'sendPick' }); document.body.append(box); const phone = () => matchMedia('(pointer:coarse)').matches;
  const down = f => { const u = URL.createObjectURL(f); h('a', { href: u, download: f.name }).click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); };
  /** o: { title, text, file(만드는 함수 또는 File), log(일지로 보내기), say(알림) } */
  return function open(o) {
    const msg = h('p', { className: 'hint', role: 'status' }), tell = t => { msg.textContent = t; }, shut = () => box.close(); let ready = null; const file = () => ready ??= Promise.resolve(typeof o.file === 'function' ? o.file() : o.file).catch(() => null); if (o.file) file();
    const share = async (app, f) => { const d = f ? { files: [f], title: o.title } : { text: o.text, title: o.title }; if (!navigator.share || f && !navigator.canShare?.(d)) return false; try { await navigator.share(d); shut(); } catch (e) { if (e.name !== 'AbortError') return false; } return true; };
    const copy = async t => { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } };
    const go = async kind => {
      const f = o.file ? await file() : null; if (o.file && !f && !o.text) return tell('파일을 만들지 못했어요. 다시 해 주세요.'); const app = { kakao: '카카오톡', sms: '문자', mail: '메일' }[kind];
      if (f) { tell(`나오는 목록에서 ${app}을(를) 누르세요`.replace('카카오톡을(를)', '카카오톡을').replace('문자을(를)', '문자(메시지)를').replace('메일을(를)', '메일을')); if (phone() && await share(app, f)) return; down(f); if (kind === 'mail') location.href = `mailto:?subject=${encodeURIComponent(o.title)}&body=${encodeURIComponent('내려받은 파일을 붙여 주세요.')}`; return tell(`파일을 내려받았어요. ${app}에서 그 파일을 붙여 보내세요.`); }
      const long = o.text.length > 1500; if (kind === 'sms' && phone()) { if (long) await copy(o.text); smsGo(`sms:?body=${encodeURIComponent(o.text.slice(0, 1500))}`); return long ? tell('글이 길어서 전체를 복사해 두었어요. 문자 칸에 붙여 넣어도 돼요.') : shut(); }
      if (kind === 'mail') { if (long) await copy(o.text); location.href = `mailto:?subject=${encodeURIComponent(o.title)}&body=${encodeURIComponent(o.text.slice(0, 1500))}`; return long ? tell('글이 길어서 전체를 복사해 두었어요. 메일에 붙여 넣으세요.') : shut(); }
      tell(`나오는 목록에서 ${app}을 누르세요`.replace('문자을', '문자를')); if (phone() && await share(app)) return; tell(await copy(o.text) ? `글을 복사했어요. ${app} 창에 붙여 넣으세요(Ctrl+V).` : '복사하지 못했어요. 글을 길게 눌러 복사해 주세요.');
    };
    const b = (cls, t, f) => h('button', { type: 'button', className: cls, textContent: t, onclick: f });
    box.replaceChildren(h('div', { className: 'preHead' }, h('b', { textContent: '어디로 보낼까요?' }), b('', '✕', shut)), h('p', { className: 'what', textContent: o.file ? o.title : o.text.slice(0, 160) + (o.text.length > 160 ? '…' : '') }), ...(o.log ? [b('toJournal', '업무 일지', () => { shut(); o.log(); })] : []), b('toKakao', '카카오톡', () => go('kakao')), b('toSms', '문자', () => go('sms')), b('toMail', '메일', () => go('mail')), msg); if (!box.open) box.showModal(); /* 앱을 이미 골랐다 */ if (o.now) go(o.now);
  };
}
