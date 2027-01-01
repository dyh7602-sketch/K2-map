// “나래한테 정문으로 오라고 전해줘”: 누구에게, 무슨 말을. 전할 말은 받는 사람이 듣기 좋게 높임말로 바꾼다
const sq = s => String(s ?? '').replace(/\s/g, ''), esc = s => [...sq(s)].map(c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*');
const batchim = s => { const c = s.charCodeAt(s.length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 > 0; }, ye = s => `${s}${batchim(s) ? '이에요' : '예요'}`;
const SEND = /\s*(?:좀\s*)?(?:전해|전달해?|말해|말씀해|말\s?좀\s?해|얘기해|이야기해|알려|지시해?|공지해?|무전해?|무전\s?쳐|보내|물어\s?봐|물어|해)\s*(?:줘|주세요|줄래|달라|주라|줘요|놔|둬|봐줘|봐)?(?:요)?[.!?~]*\s*$/;
const STEM = /(하|오|가|보|주|서|두|쉬|타|내|모이|기다리|내리|올리|치우|비우|옮기|잠그|나가|들어가|들어오|나오|나와|돌아오|돌아가|데려오|가져오|지키|챙기|마시|켜|끄|말|피하|움직이|멈추|비키|맡기|바꾸|부르|누르|붙이|떼|빼|세우|연락하|도와주)$/;
const ASKING = /(어디|누구|뭐|무엇|언제|얼마|며칠|몇\s*시|몇\s*명|몇\s*개|몇\s*번|왜|괜찮|명|곳|번)$/;
/** 옮기는 말 → 직접 하는 말: "오라고" → "오세요", "만차라고" → "만차예요", "어디냐고" → "어디예요?" */
export function direct(s) {
  let t = s.trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').replace(/["'“”‘’](?=(?:이라고|라고|하고)?$)/, '').trim(), m;
  if ((m = /^(.*?)지\s*말(?:라고|아\s*달라고)(?:요)?$/.exec(t))) return `${m[1]}지 마세요`; if ((m = /^(.*?)달라고(?:요)?$/.exec(t))) return /[아어여해와줘려켜춰]\s*$/.test(m[1]) ? `${m[1].trim()} 주세요` : `${m[1].trim()} 주세요`;
  if ((m = /^(.*?)으라고(?:요)?$/.exec(t))) return `${m[1]}으세요`; if ((m = /^(.*?)라고(?:요)?$/.exec(t)) && m[1].trim()) { const b = m[1].trim(); if (/[요다까죠]$/.test(b)) return b; if (STEM.test(b)) return `${b}세요`; return ye(/이$/.test(b) && batchim(b.slice(0, -1)) ? b.slice(0, -1) : b); }
  if ((m = /^(.*?)냐고(?:요)?$/.exec(t))) { const b = m[1].replace(/느$/, '').trim(); if (/[있없었았했됐갔왔겠]$/.test(b)) return `${b}어요?`; if (/되$/.test(b)) return `${b.slice(0, -1)}돼요?`; if (/하$/.test(b)) return `${b.slice(0, -1)}해요?`; if (ASKING.test(b)) return /괜찮$/.test(b) ? `${b}아요?` : `${ye(b)}?`; return `${b}나요?`; }
  if ((m = /^(.*?)다고(?:요)?$/.exec(t)) && m[1]) return /[었았했됐갔왔겠있없]$/.test(m[1]) ? `${m[1]}어요` : `${m[1]}다고 해요`; if ((m = /^(.*?)자고(?:요)?$/.exec(t)) && m[1]) return `${m[1]}자고 해요`; return t;
}
const KIN = /\s*(?:이랑|랑|하고|와|과|,|및|그리고)\s*/;
/** → { list: [근무자], names: [부른 이름], none: [못 찾은 이름], post, all, text } | null */
export function relay(raw, workers = [], posts = []) {
  const said = raw.trim().replace(/^(?:온이|오니)(?:야|아|님)?[\s,]+/, ''), m = /^(.{1,60}?)\s*(에게|한테|께|보고|더러)\s+(.+)$/.exec(said); if (!m) return null; let [, whom, , rest] = m; if (/(누구|아무|상황실|총괄|팀장|나|너|저|우리|온이|오니)$/.test(whom.trim()) || /(어떻게|방법)/.test(rest)) return null;
  rest = rest.replace(/^(?:음성|목소리|말풍선|말|글|문자|무전|채팅)(?:이랑\s*말풍선)?(?:으로|로)\s+/, ''); if (/^(?:이|그|저)?\s*(?:파일|사진|영상|전화|서류|계획서|도면|문자|지도|일정|위치|길|명단)(?:을|를|도|좀)?\s*(?:좀\s*)?(?:보내|걸|해|알려|보여|찾|안내|전달|공유|전송)/.test(rest)) return null;
  let body; const back = /^(?:말(?:을|씀)?\s*(?:좀\s*)?)?(?:전해|전달해|말해|얘기해)\s*(?:줘|주세요|줄래|줘요)[\s,:.]+(.+)$/.exec(rest); if (back) body = back[1]; else { if (!SEND.test(rest)) return null; const verb = SEND.exec(rest)[0]; body = rest.replace(SEND, '').trim(); const told = /(라고|다고|냐고|달라고|자고|["”’'])(?:요)?$/.test(body); if (!told && /(알려|보내|^\s*해|물어)/.test(verb.trim())) return null; } if (!body) return null; body = body.replace(/^(?:말|이야기|얘기)(?:을|를|좀)?\s*$/, ''); if (!body) return null;
  if (/^(모두|모든\s*근무자(들)?|전체(\s*근무자)?|전원|다들|근무자들?\s*(모두|전부|전체))$/.test(whom.trim())) return { all: true, list: [], names: [], none: [], text: direct(body) };
  const list = [], names = [], none = []; let post = null; const live = workers.filter(w => w.name), add = w => { if (!list.includes(w)) list.push(w); };
  for (const one of whom.trim().split(KIN).filter(Boolean)) { const n = sq(one).replace(/(님|씨)$/, ''), bare = n.replace(/(이|아|야)$/, ''), exact = live.filter(w => sq(w.name) === n || sq(w.name) === n.replace(/근무자$/, '')), given = exact.length ? exact : live.filter(w => { const f = sq(w.name); return f.length >= 3 && f.length <= 4 && bare.length >= 2 && (f.slice(1) === n || f.slice(1) === bare || f.slice(-2) === n || f.slice(-2) === bare); });
    if (given.length === 1 || exact.length) { add(given[0]); names.push(given[0].name); continue; } if (given.length > 1) return { list: [], names: [], none: [], same: given, text: direct(body) };
    const p = posts.filter(p => new RegExp(`^${esc(p.name)}(?:에?있는)?(?:쪽)?(?:근무자|담당자?|요원|사람)?(?:들)?$`).test(n)).sort((a, b) => b.name.length - a.name.length)[0]; if (p) { post = p; names.push(`${p.name} 근무자`); for (const w of live.filter(w => w.post === p.id)) add(w); continue; } none.push(one.trim()); }
  if (!names.length) return none.length && /^[가-힣]{2,5}(님|씨)?$/.test(sq(whom)) && !/(근무자|사람|분|직원)$/.test(sq(whom)) ? { list, names, none, text: direct(body) } : null; return { list, names, none, post, text: direct(body) };
}
/** 성을 뺀 이름이 흔한 낱말이면 “하늘님”, “하늘아”처럼 불러야 부른 것으로 본다 */
const WORDS = /^(하늘|바다|구름|이슬|가을|여름|겨울|나라|사랑|보람|오늘|내일|아침|저녁|정문|후문|동문|서문|남문|북문|주차|사람|입구|출구|우리|모두|소리|하나|기쁨|희망|은하|다리|나무|이제|지금|아이|아들|수리|도로|공원|광장|무대)$/;
const TAIL = '\\s*(?:근무자|요원)?\\s*(님|씨|아|야|이)?(?:에게|한테|께)?(?=[\\s,!.?~]|$|나와|들려|들리|응답)[\\s,!.~]*';
/** 말하기에서 이름을 부르며 시작한 말: “나래님, 정문으로 와 주세요” → 'all' | { list, names, post } | null. 부른 사람에게만 간다 */
/** 단추로 받을 사람을 고르고 한 말의 머리: “나래님, 가람님 ▸ 할 말”, “모두 ▸ 할 말”, “상황실 ▸ 할 말” */
let chans1 = []; /** 무전방 목록(이름 → 사람) */ export const setChans = l => { chans1 = l; }; const isChan = n => chans1.some(c => `${c.name}방` === n);
export const HEAD = /^([^▸]{1,150}?) ▸ /, headFor = names => names === 'all' ? '모두 ▸ ' : names === 'tower' ? '상황실 ▸ ' : `${names.map(n => isChan(n) ? n : `${n}님`).join(', ')} ▸ `, bare = text => String(text ?? '').replace(HEAD, '');
/** 모두에게 한 말이 아니다: 동료 모두가 보는 채팅창에는 넣지 않는다 */ export const secretly = text => { const h = HEAD.exec(text ?? ''); return !!h && h[1] !== '모두' || /^→[^:]{1,120}: /.test(text ?? ''); /* →이름: 은 지정해서 올린 스케줄 */ };
export function aim(text, workers = [], posts = []) {
  { const h = HEAD.exec(text.trim()); if (h) { if (h[1] === '모두') return 'all'; if (isChan(h[1])) { const ids = chans1.filter(c => `${c.name}방` === h[1]).flatMap(c => [...c.m, ...c.v]), list = workers.filter(w => ids.includes(w.id)); return { list, names: [h[1]], post: null, text: bare(text.trim()) }; } const names = h[1].split(', ').map(n => n.replace(/님$/, '')), list = workers.filter(w => names.includes(w.name)); return list.length ? { list, names, post: null, text: bare(text.trim()) } : null; } }
  let t = text.trim(); if (/^(모두|모든\s?근무자|전체|전원|다들|여러분|전\s?근무자)(에게|들|께|는|은)?(\s|,|$)/.test(t)) return 'all'; const said = relay(t, workers, posts); if (said?.all) return 'all'; if (said?.list.length) return { list: said.list, names: said.names, post: said.post ?? null, text: said.text };
  const list = [], names = []; let post = null; const live = workers.filter(w => w.name);
  for (let turn = 0; turn < 6; turn++) {
    const and = /^(?:이랑|랑|하고|와|과|,|및|그리고)\s*/.exec(t); if (turn && and) t = t.slice(and[0].length); const found = [];
    for (const w of live) { const f = sq(w.name), g = f.length >= 3 && f.length <= 4 && /^[가-힣]+$/.test(f) ? f.slice(1) : null; for (const [n, short] of [[f, false], ...(g ? [[g, true]] : [])]) { const m = new RegExp(`^${esc(n)}(?:${TAIL}|(?=\\s*(?:이랑|랑|하고|와|과)\\s))`).exec(t); if (m && (!short || !WORDS.test(n) || m[1])) { found.push({ w, n, len: m[0].length, short }); break; } } }
    found.sort((a, b) => b.n.length - a.n.length); const hit = found[0]; if (hit) { if (hit.short && found.filter(x => x.n === hit.n).length > 1) break; const last = t.slice(hit.len); if (!list.includes(hit.w)) { list.push(hit.w); names.push(hit.w.name); } t = last; if (!/^(이랑|랑|하고|와|과|및|그리고)\s/.test(t) && !live.some(w => !list.includes(w) && new RegExp(`^${esc(w.name)}`).test(t) ) && !live.some(w => { const f = sq(w.name); return !list.includes(w) && f.length === 3 && new RegExp(`^${esc(f.slice(1))}\\s*(님|씨)`).test(t); })) break; continue; }
    const p = posts.map(p => ({ p, m: new RegExp(`^${esc(p.name)}\\s*(?:근무자(?:들)?(?:분)?(?:님)?(?:들)?(?:에게|한테|께)?|나와(?:라|주세요)?|들려|들리|응답)[\\s,!.?~]*`).exec(t) })).filter(x => x.m).sort((a, b) => b.p.name.length - a.p.name.length)[0]; if (!p) break; post = p.p; names.push(`${post.name} 근무자`); for (const w of live) if (w.post === post.id && !list.includes(w)) list.push(w); t = t.slice(p.m[0].length); if (!/^(이랑|랑|하고|와|과|및|그리고)\s/.test(t)) break;
  }
  return names.length ? { list, names, post, text: text.trim() } : null;
}
export const nameList = names => names.map(n => /근무자$/.test(n) || isChan(n) ? n : `${n}님`).join(', ');
