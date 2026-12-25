// 근무자 한 사람과 그날 주고받은 말을 시간 순서로 모은다
import { clock, workDay } from './journal.js';
import { aim } from './relay.js';
/** 이름을 불러 한 사람에게만 간 말은 그 사람의 기록에만 */ const aimed = (m, board) => { const S = board.state, from = board.find(m.worker), s = m.site ?? from?.site, a = aim(m.text, (S.workers ?? []).filter(w => w !== from && w.site === s), (S.posts ?? []).filter(p => p.site === s)); return a && a !== 'all' ? a.list.map(w => w.id) : null; };
/** [{ at, who, text, mine }] · mine이면 그 근무자가 한 말 */
export function diary(board, id, day) {
  const S = board.state, w = board.find(id), out = [], on = t => workDay(t) === day, add = (at, who, text, mine = false, id = null, tower = false) => { if (text) out.push({ at, who, text, mine, ...(id && { id, tower }) }); }; if (!w) return out;
  for (const m of S.log) {
    if (m.worker === id) {
      if (on(m.at)) add(m.at, m.from === 'tower' ? '상황실' : w.name, m.from !== 'tower' && m.radio ? `(무전) ${m.text}` : m.urgent ? `[긴급] ${m.text}` : m.text, m.from !== 'tower', m.id, m.from === 'tower');
      if (m.reply && on(m.reply.at ?? m.at)) add(m.reply.at ?? m.at, '상황실', m.reply.text); if (m.urgent && m.resolved && m.resolvedAt && on(m.resolvedAt)) add(m.resolvedAt, '상황실', '상황 종료');
    } else if (m.radio && on(m.at)) { const x = board.find(m.worker), to = aimed(m, board); if ((!to || to.includes(w.id)) && x && (m.site ?? x.site) === w.site) add(m.at, `${x.name} (무전)`, m.text); }
  }
  for (const n of S.notices) if (n.site === w.site && on(n.at) && (n.to === 'all' || n.to === id)) add(n.at, n.to === 'all' ? '상황실 (전체)' : '상황실', n.text, false, n.id, true);
  return out.sort((a, b) => a.at - b.at).filter((x, i, a) => !a.slice(0, i).some(y => y.who === x.who && y.text === x.text && Math.abs(y.at - x.at) < 2000));
}
/** 7일이 지나 대화가 지워진 날은 저장한 일지의 "오간 말"에서 그 사람 것만 고른다 */
export function fromJournal(j, name) { return (j?.talk ?? '').split('\n').map(l => /^(\d{2}:\d{2}) (.+?): (.*)$/.exec(l)).filter(Boolean).map(([, hm, who, text]) => { const to = who.startsWith('상황실 → '), a = who.replace(/ \(무전\)$/, ''); return to ? [`${name}`, '전체'].includes(who.slice(6)) && { hm, who: who.endsWith('전체') ? '상황실 (전체)' : '상황실', text, mine: false } : (a === name || a.endsWith(` ${name}`)) && { hm, who: name, text, mine: true }; }).filter(Boolean); }
/** 그 사람의 말이 남아 있는 날. 새 날이 먼저 */
export function diaryDays(board, id) { const S = board.state, w = board.find(id), d = new Set(); if (!w) return []; for (const m of S.log) if (m.worker === id) d.add(workDay(m.at)); for (const n of S.notices) if (n.site === w.site && (n.to === 'all' || n.to === id)) d.add(workDay(n.at)); for (const j of S.journals) if (j.site === w.site && fromJournal(j, w.name).some(x => x.mine || x.who === '상황실')) d.add(j.date); return [...d].sort().reverse(); }
export function diaryOf(board, id, day) { const now = diary(board, id, day), w = board.find(id); if (now.some(x => x.mine) || !w) return now.map(x => ({ ...x, hm: clock(x.at) })); const old = fromJournal(board.journalOf(w.site, day), w.name); return old.length > now.length ? old : now.map(x => ({ ...x, hm: clock(x.at) })); }
export const diaryText = (name, site, day, list) => `${site} · ${name}님과 오간 말 (${day})\n\n${list.map(x => `${x.hm} ${x.who}: ${x.text}`).join('\n')}`;
