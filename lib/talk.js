// on AI가 끝까지 말하게 한다. 긴 글은 문장으로 나누고, 소리가 안 나면 한 번 더 해 보고, 끝난 것을 스스로 확인한다
/** 긴 답을 문장 단위로 나눈다. 크롬은 한 번에 길게 말하면 도중에 멎는 일이 있다 */
export function pieces(text, max = 110) {
  const out = []; for (const s of String(text).split(/(?<=[.!?。])\s+|\n+/).map(x => x.trim()).filter(Boolean)) {
    const last = out.at(-1); if (last && last.length + s.length < max) { out[out.length - 1] = `${last} ${s}`; continue; }
    let r = s; while (r.length > max) { const cut = r.lastIndexOf(' ', max), n = cut > 30 ? cut : max; out.push(r.slice(0, n)); r = r.slice(n).trim(); } if (r) out.push(r);
  } return out;
}
let run = 0, keep = [], at = 0, now = null;
/** 지금 on AI가 말하는 중인가 */
export const talking = () => !!now;
/** 말을 그만둔다. 아직 못 한 문장을 돌려준다 */
export function quit() { run++; const left = now ? now.slice(at) : []; now = null; keep = []; return left; }
export function talk(parts, look, done) {
  quit(); const my = ++run, S = speechSynthesis; now = parts; at = 0; let began = false, tries = 0, idle = 0;
  const over = () => { if (my !== run) return; clearInterval(watch); now = null; keep = []; done?.(); };
  const go = () => { if (my !== run) return; const from = at; tries++; keep = parts.slice(from).map((t, i) => { const u = Object.assign(new SpeechSynthesisUtterance(t), look); u.onstart = () => { if (my === run) { began = true; at = from + i; } }; u.onend = () => { if (my !== run) return; at = from + i + 1; if (at >= parts.length) over(); }; return u; }); keep.forEach(u => S.speak(u)); };
  const watch = setInterval(() => { if (my !== run) return clearInterval(watch); if (S.speaking || S.pending) { idle = 0; return; } if (++idle < 4) return; idle = 0; if (tries < 2) { S.cancel(); setTimeout(go, 80); } else over(); }, 400);
  setTimeout(go, 70); // 앞말을 끊은 바로 뒤에는 새 말이 사라지는 일이 있다
}
/** on AI의 목소리. 기기에 든 한국어 목소리의 높낮이와 빠르기, 첫마디를 바꾼다. who: 기기에 여러 목소리가 있을 때 고를 성별 */
export const STYLES = {
  bright: { name: '밝은 목소리', rate: 1.14, pitch: 1.35, open: ['네!', '좋아요!', '알려 드릴게요!'] },
  kid: { name: '어린이 목소리', rate: 1.12, pitch: 1.9, who: 'f', open: ['네에!', '저요, 저요!', '우와, 제가 알아요!'], re: /어린이|아이|꼬마|아기|애기/ },
  teen: { name: '반항기 10대 목소리', rate: 1.24, pitch: 1.02, who: 'm', open: ['아, 그거요?', '아 알았어요, 말할게요.', '뭐, 별거 아니에요.'], re: /10대|십대|청소년|반항|사춘기|중학생|고등학생/ },
  lady: { name: '여자 목소리', rate: 1.02, pitch: 1.2, who: 'f', open: ['네.', '말씀드릴게요.', '알려 드릴게요.'], re: /여자|여성|누나|언니/ },
  aide: { name: '여자 비서 목소리', rate: .98, pitch: 1.06, who: 'f', open: ['네, 확인했습니다.', '보고드리겠습니다.', '네, 말씀드리겠습니다.'], re: /비서|아나운서/ },
  calm: { name: '차분한 목소리', rate: .9, pitch: .95, open: ['네.', '천천히 말씀드릴게요.', '알려 드릴게요.'], re: /차분|조용한|점잖|느긋/ },
  man: { name: '남자 목소리', rate: 1.02, pitch: .68, who: 'm', open: ['네.', '알려 드리죠.', '말씀드릴게요.'], re: /남자|남성|아저씨|형/ },
};
/** "어린이 목소리로 바꿔 줘" → 'kid', "목소리 바꿔 줘" → 'ask', 아니면 null */
export function styleIn(text) { const t = text.replace(/\s/g, ''); if (!/(목소리|말투|음성)/.test(t) || !/(바꿔|바꾸|해줘|말해|로해|골라|선택|변경|로$)/.test(t) || /(꺼|끄|켜|어떻게)/.test(t)) return null; if (/밝은|신나|원래|처음|기본/.test(t)) return 'bright'; const k = /비서/.test(t) ? 'aide' : Object.keys(STYLES).find(k => STYLES[k].re?.test(t)); return k ?? (/(바꿔|바꾸|골라|선택|변경)/.test(t) ? 'ask' : null); }
const MAN = /injoon|인준|hyunsu|현수|bongjin|gookmin|male(?!.*female)|남성/i, WOMAN = /heami|희미|sunhi|선희|yuna|유나|female|여성|google 한국/i;
/** 기기에 있는 한국어 목소리 가운데 어울리는 것 */
export function voiceOf(style, voices) { const ko = voices.filter(v => /^ko/i.test(v.lang)), who = STYLES[style]?.who; return (who === 'm' ? ko.find(v => MAN.test(v.name) && !/female/i.test(v.name)) : who === 'f' ? ko.find(v => WOMAN.test(v.name)) : null) ?? null; }
