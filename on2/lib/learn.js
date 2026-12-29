// 현장에서 배우기: 근무자가 알린 일과 상황실이 처리한 방법을 짝지어 익힌다. 이 회사 안에서만 쓰고 밖으로 보내지 않는다
const tidy = s => s.toLowerCase().replace(/[\s?!.,~“”"'·()]/g, ''), pairs = s => { const o = new Set(); for (let i = 0; i < s.length - 1; i++) o.add(s.slice(i, i + 2)); return o; };
const alike = (a, b) => { const x = pairs(tidy(a)), y = pairs(tidy(b)); if (!x.size || !y.size) return 0; let n = 0; for (const p of x) if (y.has(p)) n++; return 2 * n / (x.size + y.size); };
const EMPTY = /^(네|예|확인|알겠|수고|감사|ok|오케이|넵|좋아)[^가-힣]*(했어요|습니다|했습니다|요)?[.!~]*$/i, SKIP = ['도착', '갈게요', '해제', '차량', '차량취소', '전파', '일정', '일정취소', '포지션삭제', '이름', '차량추가', '차량수정', '차량삭제', '말삭제', '계약서명'];
/** 이름과 전화번호는 지운다 */
const clean = (s, names) => names.reduce((t, n) => n.length > 1 ? t.split(n).join('○○') : t, s).replace(/01[016789][\s.-]?\d{3,4}[\s.-]?\d{4}/g, '(번호)').trim();
/** → [{ key, ask, did, n, mins, at, site, hot }] 자주 있던 일부터 */
export function lessons(log, { names = [], siteOf = m => m.site, forget = [] } = {}) {
  const mine = [...log].sort((a, b) => a.at - b.at), out = [], order = [...names].sort((a, b) => b.length - a.length);
  mine.forEach((m, i) => {
    if (m.from === 'tower' || !m.text || SKIP.includes(m.kind) || m.media && /^(사진|영상)을 보냈어요$/.test(m.text)) return; const did = []; if (m.reply?.text && !EMPTY.test(m.reply.text.trim())) did.push(m.reply.text);
    for (let k = i + 1; k < mine.length && mine[k].at < m.at + 3e5 && did.length < 2; k++) if (mine[k].from === 'tower' && mine[k].worker === m.worker && !EMPTY.test(mine[k].text.trim()) && !did.includes(mine[k].text)) did.push(mine[k].text); if (!did.length) return;
    const ask = clean(m.text, order), way = did.map(t => clean(t, order)).join(' → '), site = siteOf(m), mins = m.resolvedAt ? Math.max(1, Math.round((m.resolvedAt - m.at) / 6e4)) : null, old = out.find(x => x.site === site && alike(x.ask, ask) >= .6); if (old) { old.n++; old.did = way; old.at = m.at; old.mins = mins ?? old.mins; old.hot ||= !!m.urgent; } else out.push({ key: `${site}/${tidy(ask).slice(0, 40)}`, ask, did: way, n: 1, mins, at: m.at, site, hot: !!m.urgent });
  });
  return out.filter(x => !forget.includes(x.key)).sort((a, b) => b.n - a.n || b.at - a.at);
}
/** 물음과 비슷한 일을 찾는다 */
export function similar(q, list) { const words = q.replace(/(어떻게|어떡해|전에|지난번|하면|했어|했지|해야|처리|비슷한|일|경우|때|있었|생기면|나면|\?)/g, ' '), best = list.map(x => { const a = pairs(tidy(words)), b = pairs(tidy(x.ask)); let n = 0; for (const p of a) if (b.has(p)) n++; return { x, v: a.size ? n / Math.min(a.size, b.size || 1) : 0 }; }).sort((a, b) => b.v - a.v || b.x.n - a.x.n)[0]; return best?.v >= .5 ? best.x : null; }
export const lessonText = x => `전에 비슷한 일이 ${x.n > 1 ? `${x.n}번 ` : ''}있었어요. “${x.ask}” → 상황실은 “${x.did}”(으)로 처리했어요.${x.mins ? ` ${x.mins}분쯤 뒤에 끝났어요.` : ''}`;
