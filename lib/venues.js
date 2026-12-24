// 자주 쓰는 행사장. 위치는 OpenStreetMap(ODbL)과 Overture Maps에서 확인한 것
const LIST = [["hall","킨텍스 제1전시장",37.66916,126.7456,["킨텍스1전시장","킨텍스","KINTEX"]],
  ["hall","킨텍스 제2전시장",37.66474,126.74187,["킨텍스2전시장","킨텍스"]],
  ["hall","코엑스",37.51187,127.05911,["COEX"]],
  ["hall","엑스코",35.90686,128.61328,["EXCO"]],
  ["hall","벡스코 제1전시장",35.16884,129.13634,["벡스코1전시장","벡스코","BEXCO"]],
  ["hall","벡스코 제2전시장",35.16569,129.13512,["벡스코2전시장","벡스코"]],
  ["hall","송도컨벤시아",37.38878,126.64674,["송도컨벤션센터"]],
  ["hall","김대중컨벤션센터",35.1468,126.8405,["광주컨벤션센터"]],
  ["hall","창원컨벤션센터",35.23859,128.65669,["CECO","세코"]],
  ["hall","제주국제컨벤션센터",33.24141,126.4244,["ICC제주","ICC JEJU"]],
  ["hall","청주오스코",36.62644,127.33546,["OSCO","오스코","오송컨벤션센터"]],
  ["hall","SETEC",37.49545,127.0721,["세텍"]],
  ["hall","aT센터",37.46837,127.03905,["에이티센터","양재AT센터"]],
  ["hall","대전컨벤션센터",36.37499,127.39178,[]],
  ["hall","경주화백컨벤션센터",35.83848,129.28764,["HICO","하이코"]],
  ["hall","구미코",36.1417,128.44217,[]],
  ["hall","수원컨벤션센터",37.28566,127.05944,[]],
  ["hall","동대문디자인플라자",37.56707,127.0099,["DDP"]],
  ["soccer","인천축구전용경기장",37.46611,126.64309,["인천유나이티드","인천 유나이티드","숭의아레나"]],
  ["soccer","전주월드컵경기장",35.86821,127.06455,["전북현대","전북 현대"]],
  ["soccer","울산문수축구경기장",35.53526,129.25949,["울산HD","울산현대","문수경기장"]],
  ["soccer","포항스틸야드",35.99765,129.38446,["포항스틸러스"]],
  ["soccer","대구iM뱅크파크",35.8813,128.58741,["대구FC","DGB대구은행파크","대팍"]],
  ["soccer","대전월드컵경기장",36.36525,127.32511,["대전하나시티즌","대전시티즌"]],
  ["soccer","제주월드컵경기장",33.24627,126.50911,["제주유나이티드","제주SK"]],
  ["soccer","탄천종합운동장",37.41011,127.12122,["성남FC"]],
  ["soccer","춘천송암스포츠타운",37.85439,127.69068,["강원FC"]],
  ["soccer","용인미르스타디움",37.24956,127.16534,[]],
  ["soccer","안양종합운동장",37.40548,126.94697,["FC안양","안양FC"]],
  ["soccer","서울월드컵경기장",37.5683,126.89725,["FC서울","상암월드컵경기장","상암경기장"]],
  ["soccer","수원월드컵경기장",37.28641,127.03681,["수원삼성","수원삼성블루윙즈","빅버드"]],
  ["soccer","광주월드컵경기장",35.13377,126.875,["광주FC"]],
  ["soccer","부산아시아드주경기장",35.19008,129.05955,["부산아시아드경기장"]],
  ["soccer","광양축구전용경기장",34.93306,127.72743,["전남드래곤즈","광양축구전용구장"]],
  ["soccer","고양종합운동장",37.67648,126.74315,[]],
  ["soccer","천안종합운동장",36.81873,127.11514,["천안시티FC","천안운동장"]],
  ["soccer","이천종합운동장",37.28579,127.49656,[]],
  ["soccer","김포솔터축구장",37.64065,126.64855,["김포FC","솔터체육공원"]],
  ["baseball","잠실야구장",37.51218,127.07268,["LG트윈스","두산베어스"]],
  ["baseball","대구삼성라이온즈파크",35.841,128.68131,["삼성라이온즈","라이온즈파크","라팍"]],
  ["baseball","창원NC파크",35.22267,128.58143,["NC다이노스","엔씨파크"]],
  ["baseball","대전한화생명볼파크",36.3161,127.43079,["한화이글스","한화볼파크"]],
  ["baseball","고척스카이돔",37.49819,126.86707,["키움히어로즈","고척돔"]],
  ["baseball","인천SSG랜더스필드",37.43687,126.6934,["SSG랜더스","문학야구장","랜더스필드"]],
  ["baseball","수원KT위즈파크",37.29982,127.00899,["KT위즈"]],
  ["baseball","광주기아챔피언스필드",35.16807,126.88827,["기아타이거즈","KIA타이거즈","챔피언스필드"]],
  ["baseball","사직야구장",35.19419,129.06148,["롯데자이언츠"]],
  ["event","이천 설봉공원",37.27572,127.42577,["설봉공원","이천도자기축제"]],
  ["event","여주 신륵사 관광지",37.29763,127.66157,["신륵사","여주도자기축제","여주도자세상"]],
  ["event","곤지암도자공원",37.35013,127.33072,["광주왕실도자기축제","경기도자박물관"]],
  ["event","올림픽체조경기장 (KSPO돔)",37.51922,127.12747,["KSPO돔","케이스포돔","체조경기장"]],
  ["event","올림픽공원",37.51927,127.12172,[]],
  ["event","인스파이어 아레나",37.46678,126.39064,["인스파이어"]],
  ["event","여의도한강공원",37.52567,126.93606,["여의도 불꽃축제","서울세계불꽃축제"]],
  ["event","화성행궁광장",37.28179,127.01569,["수원화성문화제","수원화성","화성행궁"]],
  ["event","수원종합운동장",37.29838,127.01,[]],
  ["event","강릉올림픽파크",37.77515,128.90081,[]],
  ["event","경포해수욕장",37.80385,128.90991,["경포대해수욕장"]],
  ["event","순천만국가정원",34.92662,127.51012,["순천만정원"]],
  ["event","진주성",35.18882,128.0776,["진주남강유등축제"]],
  ["event","부산시민공원",35.16892,129.05734,[]],
  ["event","독립기념관",36.78305,127.22488,[]],
  ["event","국립중앙박물관",37.52396,126.98031,[]],
  ["event","잠실종합운동장",37.51503,127.07373,[]],
  ["event","광화문광장",37.57278,126.97686,[]],
  ["event","서울광장",37.56564,126.97799,[]],
  ["event","경복궁",37.57975,126.97668,[]],
  ["event","에버랜드",37.29197,127.20262,[]],
  ["event","일산호수공원",37.65753,126.76423,[]],
  ["event","이천 예스파크 (도자예술마을)",37.29305,127.38619,["예스파크","이천도자기축제","이천도자예술마을"]]];
export const VENUES = LIST.map(([kind, name, lat, lng, alias]) => ({ kind, name, lat, lng, alias }));
const tidy = s => s.toLowerCase().replace(/프로 ?축구단|프로 ?야구단|축구단|야구단|행사장/g, '').replace(/[\s()·-]|제(?=\d)/g, '');
/** 홀별 실제 크기(미터). 각 전시장이 공개한 가로·세로 숫자만 옮겼다. 그림은 앱이 직접 그린다 */
const same = (names, wide, tall, parts) => names.map(n => [n, wide, tall, parts]);
const HALLS = {
  '킨텍스 제1전시장': { link: 'https://www.kintex.com/web/ko/html/facility/exhibition_facility_01.do', row: true, halls: same(['1홀', '2홀', '3홀', '4홀', '5홀'], 63, 171, ['A', 81, 'B', 90]) },
  '킨텍스 제2전시장': { link: 'https://www.kintex.com/web/ko/html/facility/exhibition_facility_02.do', halls: [['6홀', 93, 60], ...same(['7홀', '8홀'], 126, 90, ['A', 63, 'B', 63]), ...same(['9홀', '10홀'], 132, 99, ['A', 66, 'B', 66])] },
  '코엑스': { link: 'https://business.coex.co.kr/exhibition-hall/facilities-information/', halls: [['A홀', 144, 72], ['B홀', 90, 81, ['1', 45, '2', 45]], ['C홀', 144, 72, ['1', 36, '2', 36, '3', 36, '4', 36]], ['D홀', 81, 81, ['1', 36, '2', 45]]] },
  '벡스코 제1전시장': { link: 'https://www.bexco.co.kr/kor/CMS/Contents/Contents.do?mCode=MN051', row: true, halls: same(['1홀', '2홀', '3홀'], 81, 108, ['A', 40.5, 'B', 40.5]) },
  '송도컨벤시아': { link: 'https://www.songdoconvensia.com/page/exhibit-hall-information.do', row: true, halls: [['1홀', 45, 89], ['2홀', 45, 89], ['3홀', 44, 89], ['4홀', 45, 89]] },
};
/** 세로로 나뉘는 홀(킨텍스 1전시장)은 parts가 tall을, 나머지는 wide를 나눈다 */
const cut = ([name, wide, tall, parts = []]) => { const sum = parts.filter(x => typeof x === 'number').reduce((a, b) => a + b, 0), out = []; let from = 0; for (let i = 0; i < parts.length; i += 2) { out.push({ name: name.replace('홀', '') + parts[i], from, size: parts[i + 1] }); from += parts[i + 1]; } return { name, wide, tall, parts: out, down: sum === tall && sum !== wide }; };
export function hallsOf(name) { const v = HALLS[name]; return v ? { link: v.link, row: !!v.row, halls: v.halls.map(cut) } : null; }
/** "5홀", "5A홀", "B2홀" → 그 전시장의 홀. 없으면 null */
export function hallAt(name, hall) { const h = hallsOf(name), k = hall.toUpperCase().replace(/제|\s/g, ''); return h?.halls.find(x => x.name === k || x.parts.some(p => `${p.name}홀` === k)) ?? null; }
/** 홀 하나, 또는 나란히 붙은 전시장 전체의 크기 */
export function hallPlan(name, hall = '') { const h = hallsOf(name); if (!h) return null; if (hall) { const x = hallAt(name, hall); return x && { wide: x.wide + 8, tall: x.tall + 8, list: [{ ...x, x: 0 }] }; } if (!h.row) return null; const wide = h.halls.reduce((a, x) => a + x.wide, 0); let from = -wide / 2; return { wide: wide + 8, tall: h.halls[0].tall + 8, list: h.halls.map(x => { const at = from + x.wide / 2; from += x.wide; return { ...x, x: at }; }) }; }

const NUM = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9, 십: 10 }, ABC = { 에이: 'A', 비: 'B', 씨: 'C', 시: 'C', 디: 'D' };
/** 말로 하면 "오전시장", "제일 전시장", "에이홀"처럼 들린다. 숫자와 글자로 바꾼다 */
export function hearVenue(q) {
  return q.trim().replace(/(에이|비|씨|시|디)\s*홀/g, (_, c) => ` ${ABC[c]}홀`).replace(/(제\s*)?([일이삼사오육칠팔구십])\s*(전시장|전시관|홀)/g, (_, j, n, w) => ` ${NUM[n]}${w}`).replace(/전시관/g, '전시장').replace(/\s+/g, ' ')
    .replace(/(\d+)\s*(?:번\s*)?전시장(?!.*홀)/, (m, n) => +n > 2 ? `${n}홀` : m).trim(); // 제3전시장부터는 없으니 홀 번호로 본다
}
/** "킨텍스 1전시장 5홀" → { base: '킨텍스 1전시장', hall: '5홀' } */
export function splitHall(text) { const q = hearVenue(text), m = /\s*((?:제\s*)?\d+\s*[A-Za-z]?\s*홀|[A-Za-z]\d?\s*홀|(?:hall)\s*[A-Za-z0-9]+)\s*$/i.exec(q); return m && m.index > 0 ? { base: q.slice(0, m.index).trim(), hall: m[1].replace(/\s+/g, '').toUpperCase().replace(/^HALL(.+)$/, '$1홀') } : { base: q, hall: '' }; }
const jamo = s => [...s.normalize('NFD')];
/** 글자가 조금 틀려도(킨택스, 백스코) 얼마나 비슷한지 0~1 */
function alike(a, b) { const x = jamo(a), y = jamo(b); let row = y.map((_, i) => i + 1); row.unshift(0); for (let i = 1; i <= x.length; i++) { const next = [i]; for (let j = 1; j <= y.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (x[i - 1] !== y[j - 1])); row = next; } return 1 - row[y.length] / Math.max(x.length, y.length); }
export function findVenues(q) {
  const { base, hall } = splitHall(q), k = tidy(base); if (k.length < 2) return [];
  const score = v => { let best = 0; for (const n of [v.name, ...v.alias]) { const t = tidy(n), like = k.length > 2 ? alike(k, t) : 0; best = Math.max(best, t === k ? 5 : t.startsWith(k) || k.startsWith(t) ? 4 : t.includes(k) || k.includes(t) ? 3 : like >= .78 ? 1 + like : 0); } return best && hall && hallsOf(v.name) ? best + (hallAt(v.name, hall) ? 1.5 : -1) : best; };
  return VENUES.map(v => [score(v), v]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 6).map(x => x[1]);
}
export function guessKind(text, osm = '') { return /야구|파크\)?$|볼파크|라이온즈파크|필드$|돔$/.test(text) && !/뱅크파크|공원/.test(text) ? 'baseball' : /축구|월드컵|스타디움|스틸야드|유나이티드|FC\b/i.test(text) || osm === 'stadium' ? 'soccer' : /전시|컨벤션|킨텍스|코엑스|벡스코|엑스코|홀$/.test(text) || /exhibition|conference/.test(osm) ? 'hall' : 'event'; }

// ---- 기본 그림: 앱이 직접 그린 보기 그림이다. 실제 시설의 공식 도면이 아니다 ----
export const PLANS = { soccer: { label: '축구장', wide: 210, tall: 170, posts: [['A 게이트', 0, 80], ['B 게이트', 100, 0], ['C 게이트', 0, -80], ['D 게이트', -100, 0], ['선수 입장 통로', -46, 0], ['본부석', -78, 12], ['원정석', 0, 58]] }, baseball: { label: '야구장', wide: 200, tall: 190, posts: [['중앙 게이트', 0, -89], ['1루 게이트', 72, -58], ['3루 게이트', -72, -58], ['외야 게이트', 0, 88], ['1루 더그아웃', 30, -46], ['3루 더그아웃', -30, -46], ['본부석', 0, -72]] }, hall: { label: '전시장 홀', wide: 110, tall: 75, posts: [['정문 출입구', 0, -34], ['왼쪽 출입구', -36, -34], ['오른쪽 출입구', 36, -34], ['하역장 1', -30, 33], ['하역장 2', 30, 33], ['안내 데스크', 0, -24], ['비상구 왼쪽', -51, 0], ['비상구 오른쪽', 51, 0]] } };
export function drawPlan(kind, x, w, h) {
  const P = PLANS[kind], k = w / P.wide, X = m => w / 2 + m * k, Y = m => h / 2 - m * k, text = (t, a, b, s = 4.2, c = '#334155') => { x.fillStyle = c; x.font = `700 ${s * k}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, X(a), Y(b)); }; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.lineCap = 'butt';
  const wall = (fn, t = 1.6) => { x.strokeStyle = '#111'; x.lineWidth = t * k; x.beginPath(); fn(); x.stroke(); }, seg = (...p) => wall(() => p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](X(a), Y(b)))), rect = (a, b, W, H, c) => { x.fillStyle = c; x.fillRect(X(a), Y(b), W * k, H * k); };
  if (kind === 'soccer') {
    const ring = (rx, ry, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(X(0), Y(0), rx * k, ry * k, 0, 0, 7); x.fill(); }; ring(98, 78, '#dbe6fb'); ring(66, 50, '#f1f5f9'); rect(-52.5, 34, 105, 68, '#9ed29a'); x.strokeStyle = '#fff'; x.lineWidth = .6 * k; x.strokeRect(X(-52.5), Y(34), 105 * k, 68 * k); x.beginPath(); x.moveTo(X(0), Y(34)); x.lineTo(X(0), Y(-34)); x.stroke(); x.beginPath(); x.arc(X(0), Y(0), 9.15 * k, 0, 7); x.stroke(); for (const s of [-1, 1]) x.strokeRect(X(s < 0 ? -52.5 : 36), Y(20.15), 16.5 * k, 40.3 * k);
    const arc = (rx, ry, gaps) => { for (let q = 0; q < 4; q++) { const g = gaps; wall(() => x.ellipse(X(0), Y(0), rx * k, ry * k, 0, q * Math.PI / 2 + g, (q + 1) * Math.PI / 2 - g)); } }; arc(98, 78, .07); arc(66, 50, .1); for (const [a, b] of [[45, 1], [135, 1], [225, 1], [315, 1]]) { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); seg([74 * c, 57 * s], [90 * c, 71 * s]); }
    text('북쪽 관중석', 28, 60); text('남쪽 관중석', 28, -61); text('동', 84, 14); text('서', -84, -14); text('경기장', 0, 14, 5, '#1f5f2b');
  } else if (kind === 'baseball') {
    const fan = (r, c, a = .25, z = .75) => { x.fillStyle = c; x.beginPath(); x.moveTo(X(0), Y(-40)); x.arc(X(0), Y(-40), r * k, -Math.PI * z, -Math.PI * a); x.closePath(); x.fill(); }; x.fillStyle = '#dbe6fb'; x.beginPath(); x.ellipse(X(0), Y(0), 94 * k, 91 * k, 0, 0, 7); x.fill(); fan(108, '#9ed29a'); fan(42, '#dcb98a'); x.fillStyle = '#9ed29a'; x.save(); x.translate(X(0), Y(-40 + 19.4)); x.rotate(Math.PI / 4); x.fillRect(-10.5 * k, -10.5 * k, 21 * k, 21 * k); x.restore();
    for (const [a, z] of [[.05, .45], [.55, .95], [1.06, 1.2], [1.3, 1.46], [1.54, 1.7], [1.8, 1.95]].map(p => p.map(v => v * Math.PI))) wall(() => x.ellipse(X(0), Y(0), 94 * k, 91 * k, 0, -z, -a)); seg([-14, -52], [-66, 24]); seg([14, -52], [66, 24]); text('1루 관중석', 62, -22); text('3루 관중석', -62, -22); text('외야', 0, 52, 5, '#1f5f2b'); text('홈', 0, -46, 4);
  } else {
    rect(-54, 36.5, 108, 73, '#f8fafc'); for (let a = -42; a <= 30; a += 18) for (let b = 20; b >= -10; b -= 14) rect(a, b, 12, 8, '#dbe6fb'); const g = (list, y) => { let from = -54; for (const [c, r] of list) { seg([from, y], [c - r, y]); from = c + r; } seg([from, y], [54, y]); }; g([[-36, 3], [0, 6], [36, 3]], -36.5); g([[-30, 5], [30, 5]], 36.5); for (const s of [-54, 54]) { seg([s, 36.5], [s, 2]); seg([s, -2], [s, -36.5]); } text('하역장 쪽', 0, 31, 3); text('부스 자리 (보기)', 0, 4, 3.2, '#64748b');
  }
}

/** 실제 크기로 그린 홀. 벽과 홀 나뉨만 그린다. 문, 기둥, 부스 자리는 공개된 숫자가 없어 넣지 않는다 */
export function drawHall(plan, x, w, h) {
  const k = w / plan.wide, X = m => w / 2 + m * k, Y = m => h / 2 - m * k, pen = (t, c, dash = []) => { x.lineWidth = t * k; x.strokeStyle = c; x.setLineDash(dash.map(d => d * k)); }, line = (a, b, c, d) => { x.beginPath(); x.moveTo(X(a), Y(b)); x.lineTo(X(c), Y(d)); x.stroke(); };
  const text = (t, a, b, s, c) => { x.fillStyle = c; x.font = `800 ${s * k}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, X(a), Y(b)); }, thick = plan.wide / 110;
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  for (const [i, r] of plan.list.entries()) {
    const l = r.x - r.wide / 2, t = r.tall / 2, big = Math.min(r.wide, r.tall) / 5; x.fillStyle = i % 2 ? '#e8effc' : '#f1f5fb'; x.fillRect(X(l), Y(t), r.wide * k, r.tall * k);
    pen(thick * .5, '#9db4dc', [3, 2]); for (const p of r.parts.slice(1)) r.down ? line(l, t - p.from, l + r.wide, t - p.from) : line(l + p.from, t, l + p.from, -t);
    text(r.name, r.x, 0, big, '#10204a'); text(`${r.wide} × ${r.tall} m`, r.x, -big * .95, big * .34, '#52607a');
    for (const p of r.parts) r.down ? text(p.name, r.x, t - p.from - p.size / 2 + (p.from ? -big : big), big * .5, '#6b7fa8') : text(p.name, l + p.from + p.size / 2, t - big * .7, big * .5, '#6b7fa8');
    x.setLineDash([]); pen(thick, '#111'); if (i) { line(l, t, l, t * .4); line(l, -t * .4, l, -t); } // 홀 사이는 가운데로 지나다닐 수 있게 그린다
  }
  const a = plan.list[0], z = plan.list.at(-1), L = a.x - a.wide / 2, R = z.x + z.wide / 2, H = a.tall / 2; x.setLineDash([]); pen(thick, '#111'); x.strokeRect(X(L), Y(H), (R - L) * k, H * 2 * k);
}
