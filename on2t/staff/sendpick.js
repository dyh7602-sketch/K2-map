// 보낼 곳 고르기: 업무 일지 · 카카오톡 · 문자 · 메일. 휴대폰은 [공유] 창으로, 노트북은 글을 복사하거나 파일을 내려받아 붙여 넣게 한다
import { smsGo, canSms } from './smsdesk.js';
export function sendPicker(h) {
  const box = h('dialog', { id: 'sendPick' }); document.body.append(box); const phone = () => canSms() || matchMedia('(pointer:coarse)').matches; /* 펜이 있는 휴대폰은 손가락이 아니라고 답하기도 한다 */
  const down = f => { const u = URL.createObjectURL(f); h('a', { href: u, download: f.name }).click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); };
  /** o: { title, text, file(만드는 함수 또는 File), log(일지로 보내기), say(알림), voice(목소리 파일이면 [목소리]와 [글] 가운데 고르게) } */
  return function open(o) {
    const msg = h('p', { className: 'hint', role: 'status' }), tell = t => { msg.textContent = t; }, shut = () => box.close(); let ready = null, words = false; const file = () => ready ??= Promise.resolve(typeof o.file === 'function' ? o.file(tell) : o.file).catch(() => null); if (o.file) file();
    const share = async (app, f) => { const d = f ? { files: [f] } : { text: o.text, title: o.title }; if (!navigator.share || f && !navigator.canShare?.(d)) return false; try { await navigator.share(d); shut(); } catch (e) { if (e.name !== 'AbortError') { why = e.name; return false; } if (o.now) shut(); } return true; }; let why = '';
    const copy = async t => { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } };
    const say = { kakao: '카카오톡을', sms: '[메시지]를', mail: '메일을' }, next = h('div', { className: 'sendNext' }), offer = (...l) => next.replaceChildren(...l), kakaoApp = () => { location.href = /Android/i.test(navigator.userAgent) ? 'intent://launch#Intent;scheme=kakaotalk;package=com.kakao.talk;end' : 'kakaotalk://launch'; };
    /** 휴대폰: 파일을 붙인 채로 앱 고르기가 바로 열린다. 웹에서 카카오톡 하나만 골라 파일을 넘기는 길은 없다. 막히면 내려받지 않고 한 번 더 누르게 한다 */
    const fromPhone = async (kind, app, f) => {
      const cls = `${{ kakao: 'toKakao', sms: 'toSms', mail: 'toMail' }[kind]} big`, open = `${app} 목록 열기`, live = () => navigator.userActivation?.isActive ?? true; tell(`나오는 목록에서 ${say[kind]} 누르세요. 받을 사람을 바로 고를 수 있어요.`);
      if (!navigator.share || !navigator.canShare?.({ files: [f] })) return hand(kind, app, f); const pressed = live(); if (await share(app, f)) return;
      /* 파일을 만드는 동안 시간이 지나 휴대폰이 막은 것: 한 번 더 누르면 열린다. 방금 눌렀는데도 막히면 이 휴대폰이 그 파일 종류를 안 받는 것: 흔한 소리 파일로, 그다음은 글로 */
      const offerOne = g => { tell('준비됐어요. 아래 단추를 누르면 바로 열려요.'); offer(b(cls, open, async () => { if (!await share(app, g)) refused(g); })); }, refused = async g => { const p = g.plain && await g.plain().catch(() => null); if (p) { ready = Promise.resolve(p); return offerOne(p); } if (o.voice && o.text) { hand(kind, app, g); next.append(b(cls, '파일 대신 글로 보내기', () => { words = true; paint(); go(kind); })); return; } hand(kind, app, g); };
      return pressed && f.plain && why === 'NotAllowedError' ? refused(f) : offerOne(f);
    };
    /** 이 파일은 휴대폰이 바로 넘기지 못한다: 내려받고 그 앱을 연다 */ const hand = (kind, app, f) => { down(f); tell(`이 휴대폰은 이 파일을 바로 넘기지 못해서 내려받았어요. ${app}을 열고 ＋에서 “${f.name}”을 고르세요.`.replace('문자을', '문자를')); offer(...(kind === 'kakao' ? [b('toKakao big', '카카오톡 열기', kakaoApp)] : kind === 'sms' ? [b('toSms big', '문자 열기', () => smsGo('sms:'))] : [])); };
    /** 노트북: 사진은 복사해서 Ctrl+V 한 번이면 붙는다. 영상과 다른 파일은 복사할 수 없어 내려받는다 */
    const fromDesk = async (kind, app, f) => {
      const web = kind === 'sms' ? [h('a', { className: 'toSms big', href: 'https://messages.google.com/web/', target: '_blank', rel: 'noopener', textContent: '구글 메시지(문자) 열기' })] : [], other = navigator.canShare?.({ files: [f] }) ? [b('toMail', '다른 앱으로 보내기', () => share(app, f))] : [], save = b('toMail', '파일로 내려받기', () => down(f));
      if (/^image\//.test(f.type) && kind !== 'mail' && window.ClipboardItem) try { const png = f.type === 'image/png' ? f : createImageBitmap(f).then(i => { const c = h('canvas', { width: i.width, height: i.height }); c.getContext('2d').drawImage(i, 0, 0); return new Promise(ok => c.toBlob(ok, 'image/png')); }); await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]); offer(...web, ...other, save); return tell(kind === 'sms' ? '사진을 복사했어요. 문자 창에서 받는 사람을 고르고 Ctrl+V를 누르세요. 노트북에는 문자 기능이 없어 휴대폰의 구글 메시지와 이어 둔 경우에만 돼요.' : '사진을 복사했어요. 카카오톡 대화창에서 Ctrl+V를 누르면 바로 붙어요.'); } catch (e) { console.warn('사진 복사', e?.name); }
      if (kind === 'kakao') { /* 웹은 노트북 카카오톡에 파일을 바로 넣을 수 없다. 끌어다 놓기 한 번으로 줄인다 */
        const url = await new Promise(ok => { const q = new FileReader(); q.onload = () => ok(q.result); q.onerror = () => ok(''); q.readAsDataURL(f); }), chip = h('div', { className: 'dragFile', draggable: true }, h('b', { textContent: f.name }), h('span', { textContent: '이것을 카카오톡 대화창으로 끌어다 놓으세요' })); chip.ondragstart = e => { e.dataTransfer.effectAllowed = 'copy'; if (url.length < 2.5e6) e.dataTransfer.setData('DownloadURL', `${f.type}:${f.name}:${url}`); };
        down(f); offer(...(url.length < 2.5e6 ? [chip] : []), b('toKakao big', '카카오톡 열기', kakaoApp), ...other); return tell('파일도 내려받아 두었어요. 끌어서 안 들어가면 크롬 오른쪽 위 ↓(내려받기)에 있는 파일을 카카오톡 창으로 끌어다 놓으세요.'); }
      down(f); offer(...web, ...other); if (kind === 'mail') location.href = `mailto:?subject=${encodeURIComponent(o.title)}&body=${encodeURIComponent('내려받은 파일을 붙여 주세요.')}`; tell(`파일을 내려받았어요. ${app} 창에 그 파일을 끌어다 놓으세요.`);
    };
    const go = async kind => { offer();
      if (o.file && !words) tell('파일을 준비하고 있어요'); const f = o.file && !words ? await file() : null; if (f) tell(''); if (o.file && !f && !o.text) return tell('파일을 만들지 못했어요. 다시 해 주세요.'); const app = { kakao: '카카오톡', sms: '문자', mail: '메일' }[kind];
      if (f) return phone() ? fromPhone(kind, app, f) : fromDesk(kind, app, f);
      const long = o.text.length > 1500; if (kind === 'sms' && phone()) { if (long) await copy(o.text); smsGo(`sms:?body=${encodeURIComponent(o.text.slice(0, 1500))}`); return long ? tell('글이 길어서 전체를 복사해 두었어요. 문자 칸에 붙여 넣어도 돼요.') : shut(); }
      if (kind === 'mail') { if (long) await copy(o.text); location.href = `mailto:?subject=${encodeURIComponent(o.title)}&body=${encodeURIComponent(o.text.slice(0, 1500))}`; return long ? tell('글이 길어서 전체를 복사해 두었어요. 메일에 붙여 넣으세요.') : shut(); }
      tell(`나오는 목록에서 ${app}을 누르세요`.replace('문자을', '문자를')); if (phone() && await share(app)) return; tell(await copy(o.text) ? `글을 복사했어요. ${app} 창에 붙여 넣으세요(Ctrl+V).` : '복사하지 못했어요. 글을 길게 눌러 복사해 주세요.');
    };
    const b = (cls, t, f) => h('button', { type: 'button', className: cls, textContent: t, onclick: f });
    const what = h('p', { className: 'what' }), paint = () => { what.textContent = o.file && !words && !o.voice ? o.title : o.text.slice(0, 160) + (o.text.length > 160 ? '…' : ''); for (const q of box.querySelectorAll('.voiceOr button')) q.setAttribute('aria-pressed', q._v === words); };
    box.replaceChildren(h('div', { className: 'preHead' }, h('b', { textContent: o.now ? { kakao: '카카오톡으로 보내기', sms: '문자로 보내기' }[o.now] : '어디로 보낼까요?' }), b('', '✕', shut)), ...(o.voice && o.text ? [h('div', { className: 'voiceOr', role: 'group', ariaLabel: '무엇을 보낼까요' }, ...[['목소리 파일', false], ['글', true]].map(([t, v]) => { const q = b('', t, () => { words = v; tell(''); offer(); paint(); }); q._v = v; return q; }))] : []), what, ...(o.log ? [b('toJournal', '업무 일지', () => { shut(); o.log(); })] : []), b('toKakao', '카카오톡', () => go('kakao')), b('toSms', '문자', () => go('sms')), b('toMail', '메일', () => go('mail')), msg, next); paint(); box.classList.toggle('now', !!o.now); if (!box.open) box.showModal(); /* 앱을 이미 골랐다 */ if (o.now) go(o.now);
  };
}
