// 잘못 들린 말 바로잡기: 이 행사장의 이름과 현장에서 쓰는 말을 알고, 소리가 아주 비슷할 때만 고친다. 뜻이 달라질 수 있으면 그대로 둔다
const L = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'], V = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'], T = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
const CLOSE = ['ㅎㅇ', 'ㄱㅋㄲ', 'ㄷㅌㄸ', 'ㅂㅍㅃ', 'ㅈㅊㅉ', 'ㅅㅆ', 'ㅐㅔ', 'ㅖㅔ', 'ㅙㅚㅞ', 'ㅓㅗ', 'ㅗㅜ', 'ㅜㅡ', 'ㅡㅓ', 'ㅢㅣ', 'ㅟㅣ', 'ㅕㅛ', 'ㅘㅏ', 'ㅝㅓ'], FINAL = ['ㄴㅇㅁ', 'ㄱㅋㄲ', 'ㅂㅍ', 'ㄷㅅㅆㅈㅊㅌㅎ', 'ㄹㄴ'];
export function jamo(s) { const out = []; for (const c of s) { const n = c.charCodeAt(0) - 0xac00; if (n < 0 || n > 11171) { out.push([c, 0]); continue; } out.push([L[Math.floor(n / 588)], 0], [V[Math.floor(n % 588 / 28)], 1]); if (n % 28) out.push([T[n % 28], 2]); } return out; }
const cost = (a, b) => a[0] === b[0] && a[1] === b[1] ? 0 : a[1] === b[1] && (a[1] === 2 ? FINAL : CLOSE).some(g => g.includes(a[0]) && g.includes(b[0])) ? .3 : 1.2, gap = a => a[0] === 'ㅎ' || a[0] === 'ㅇ' ? .5 : a[1] === 2 ? .6 : 1.1;
/** 무전에서 쓰는 말: 휴대폰이 일상 말로 잘못 적는 것. 앞뒤를 보고 무전 말이 틀림없을 때만 바꾼다(“통신 상태”, “10kg짜리”는 그대로) */
export const RADIO = ['CP', '송신', '수신', '무전', '교신', '이상무', '집결', '복귀', '본부', '특이사항'];
export function radio(t) {
  return t.replace(/(^|[^A-Za-z가-힣])(?:[Cc]\s?\.?\s?[Pp]|[씨시]\s?피)(?=$|[^A-Za-z가-힣]|(?:에서|에게|에|로|으로|까지|부터|를|을|가|는|은|와|과|랑|도|의|앞|옆|쪽|님|장|입니다|예요|이에요|요)(?![A-Za-z]))/g, '$1CP')
    .replace(/(^|[^\d.])10\s*(?:kg|㎏|킬로|키로)(?=\s*(?:에서|앞|옆|쪽|근처|나와|에\s|(?:으?로|까지)\s*(?:와|오|가|갈|올|이동|집합|집결|복귀|모이)))/gi, '$1CP')
    .replace(/통신(?=\s?(?:했|하겠|합니다|하세요|해\s?주|할게|드립|바람|바랍|완료))/g, '송신');
}
/** 두 말의 소리가 얼마나 다른지 */
export function apart(x, y) { const a = jamo(x), b = jamo(y); let prev = [0]; for (const j of b) prev.push(prev.at(-1) + gap(j)); for (const i of a) { const row = [prev[0] + gap(i)]; for (let k = 0; k < b.length; k++) row.push(Math.min(prev[k] + cost(i, b[k]), prev[k + 1] + gap(i), row[k] + gap(b[k]))); prev = row; } return prev.at(-1); }
export const FIELD = ['소화기', '비상구', '화장실', '안전모', '매표소', '주차장', '의무실', '상황실', '구급차', '소방차', '부상자', '무전기', '확성기', '안내소', '분실물', '유실물', '통제선', '라바콘', '바리케이드', '근무자', '관람객', '행사장', '포지션', '보관함', '순찰', '교대', '생수', '우의', '펜스', '입차', '인파', '밀집', '총괄', '정문', '후문', '전파사항', '출입구', '하역장', '리허설', '집합', '대기실', '분장실', '매표', '검표', '관람석', '안전요원', '구급대', '소방서', '경찰서', '퇴근', '출근', '철수'];
const REAL = new Set(['정말', '후반', '주문', '우리', '우유', '인사', '입장', '퇴장', '생선', '교회', '교재', '순간', '고대', '우이', '입찰', '총각', '정무', '공문', '전문', '성문', '방문', '본문', '원문']); // 진짜 있는 말은 다른 말로 바꾸지 않는다
const JOSA = /(에서는|에게는|으로는|에서|에게|한테|으로|까지|부터|이랑|하고|이에요|예요|입니다|이요|요|은|는|이|가|을|를|에|로|와|과|도|의|만|님이|님은|님을|님|씨)$/;
const near = (w, term) => { const n = [...term].length, m = [...w].length; if (n < 2 || Math.abs(n - m) > (n > 3 ? 1 : 0) || w === term) return null; const d = apart(w, term); return d <= (n === 2 ? .35 : n === 3 ? .75 : 1.1) ? d : null; };
/** 말 한 토막을 고친다. names: 이 행사장의 근무자·포지션·장소 이름 */
function word(w, terms, known) {
  if (known.has(w) || REAL.has(w)) return w; const forms = [[w, '']]; const j = JOSA.exec(w); if (j && w.length - j[0].length > 1) forms.push([w.slice(0, -j[0].length), j[0]]);
  let best = null; for (const [base, tail] of forms) { if (known.has(base) || REAL.has(base) || base !== w && terms.some(t => t === base)) return w; for (const t of terms) { const d = near(base, t); if (d !== null && (!best || d < best.d || d === best.d && !tail)) best = { d, to: t + tail }; } } return best ? best.to : w;
}
/** 들린 글을 바로잡는다 → { text, changed: [[들린 말, 고친 말]] } */
export function fix(raw, names = []) {
  const bare = names.map(n => n.replace(/^순찰\s*\d*\s*/, '').trim()).filter(n => /^[가-힣]{2,}$/.test(n)), joined = names.map(n => n.replace(/\s/g, '')).filter(n => /^[가-힣]{2,}$/.test(n)), terms = [...new Set([...bare, ...joined, ...FIELD])], known = new Set(terms), changed = [];
  let t = radio(raw).replace(/\s+/g, ' ').trim().replace(/^(?:(?:어+|음+|에+|저기|그+)[,.\s]+)+/, '').replace(/(^|\s)(\S{2,})(?:\s+\2)+(?=\s|$)/g, '$1$2'); const words = t.split(' '), out = [];
  for (let i = 0; i < words.length; i++) {
    const two = words[i + 1] ? words[i] + words[i + 1] : ''; const j = JOSA.exec(two), base = j && two.length - j[0].length > 1 ? two.slice(0, -j[0].length) : two; // "소화 기" → "소화기"
    if (two && !known.has(words[i]) && words[i].length < 4 && terms.some(x => x === two || x === base) && [...base].length > 2) { out.push(two); i++; continue; }
    const m = /^(.*?)([.,!?~]*)$/.exec(words[i]), w = /^[가-힣]{2,}$/.test(m[1]) ? word(m[1], terms, known) : m[1]; if (w !== m[1]) changed.push([m[1], w]); out.push(w + m[2]);
  }
  t = out.join(' '); if (/(어디|언제|누구|몇|무엇|왜|어떻게)/.test(t) && /(요|까|니|야|지|죠)$/.test(t)) t += '?'; return { text: t || raw.trim(), changed };
}
/** 휴대폰이 준 여러 후보 가운데, 이 행사장의 말이 더 많이 든 것을 고른다 */
export function best(options, names = []) { const list = options.filter(o => o?.transcript?.trim()); if (list.length < 2) return list[0]?.transcript ?? ''; const terms = [...names.map(n => n.replace(/^순찰\s*\d*\s*/, '').replace(/\s/g, '')).filter(n => n.length > 1), ...FIELD, ...RADIO], score = (o, i) => { const s = radio(o.transcript).replace(/\s/g, ''); return terms.reduce((n, t) => n + (s.includes(t) ? 1 : 0), 0) + (o.confidence || 0) * .5 - i * .15; }; return list.map((o, i) => [score(o, i), o.transcript]).sort((a, b) => b[0] - a[0])[0][1]; }
