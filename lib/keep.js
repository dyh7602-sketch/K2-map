// 얼마나 오래 보관하는지와 행사별로 묶기
import { workDay } from './journal.js';
export const DAY = 864e5, KEEPS = [[30, '30일'], [90, '3달'], [180, '6달'], [365, '1년'], [730, '2년 (가장 길게)']];
export const daysOf = x => Math.min(730, Math.max(1, Number(x?.keep) || 30)), keepText = x => KEEPS.find(k => k[0] === daysOf(x))?.[1].replace(/ \(.*/, '') ?? `${daysOf(x)}일`;
/** 그때 하던 행사. 끝난 행사가 아니면 지금 행사 */
export function eventAt(x, t) { const past = [...(x?.events ?? [])].sort((a, b) => a.to - b.to), i = past.findIndex(e => t <= e.to); return i < 0 ? { id: 'now', name: x?.name ?? '', from: past.at(-1)?.to ?? null, to: null, live: true } : { id: String(past[i].to), ...past[i], live: false }; }
/** 지워도 되는 때: 행사 중에 온 것은 행사가 끝난 뒤부터 센다 */
export function expires(x, t, kind = '') { const own = x?.keeps?.[`${kind}:${workDay(t)}`]; /* 그날 것만 따로 정한 기간은 그날부터 센다 */ if (own) return t + own * DAY; const e = eventAt(x, t); return Math.max(t, e.to ?? (x?.until > t ? x.until : 0)) + daysOf(x) * DAY; }
/** 행사를 끝낸다. 지금까지 모인 것이 그 행사 이름의 보관함이 된다 */
export function endEvent(x, now) { const e = eventAt(x, now + 1); if (!e.live) return null; const one = { name: x.name, from: e.from ?? x.from ?? null, to: now }; x.events = [...(x.events ?? []), one]; x.until = null; if (x.from) x.from = null; return one; }
/** 끝나는 날이 지났으면 저절로 끝낸다 */
export const autoEnd = (x, now) => x.until && now > x.until ? endEvent(x, x.until) : null;
export const siteIn = (tree, id) => { const i = tree.map?.[id]?.info; let events = []; try { events = JSON.parse(tree.office?.[id]?.events ?? '[]'); } catch { /* 못 읽으면 지금 행사로 본다 */ } return { id, name: i?.name ?? '', keep: i?.keep, keeps: (() => { try { return JSON.parse(i?.keeps ?? '{}'); } catch { return {}; } })(), until: i?.until, events }; };
