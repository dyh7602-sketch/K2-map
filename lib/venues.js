// 자주 쓰는 행사장. 위치는 OpenStreetMap(ODbL)과 Overture Maps에서 확인한 것
const LIST = [["hall","킨텍스 제1전시장",37.66916,126.7456,["킨텍스1전시장","킨텍스","KINTEX"]],
  ["hall","킨텍스 제2전시장",37.66474,126.74187,["킨텍스2전시장"]],
  ["hall","코엑스",37.51187,127.05911,["COEX"]],
  ["hall","엑스코",35.90686,128.61328,["EXCO"]],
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
  ["baseball","고척스카이돔",37.49819,126.86707,["키움히어로즈","고척돔"]],
  ["baseball","인천SSG랜더스필드",37.43687,126.6934,["SSG랜더스","문학야구장","랜더스필드"]],
  ["baseball","수원KT위즈파크",37.29982,127.00899,["KT위즈"]],
  ["baseball","광주기아챔피언스필드",35.16807,126.88827,["기아타이거즈","KIA타이거즈","챔피언스필드"]],
  ["baseball","사직야구장",35.19419,129.06148,["롯데자이언츠"]],
  ["event","이천 설봉공원",37.27572,127.42577,["설봉공원","이천도자기축제"]],
  ["event","잠실종합운동장",37.51503,127.07373,[]],
  ["event","광화문광장",37.57278,126.97686,[]],
  ["event","서울광장",37.56564,126.97799,[]],
  ["event","경복궁",37.57975,126.97668,[]],
  ["event","에버랜드",37.29197,127.20262,[]],
  ["event","일산호수공원",37.65753,126.76423,[]],
  ["event","이천 예스파크 (도자예술마을)",37.29305,127.38619,["예스파크","이천도자기축제","이천도자예술마을"]]];
export const VENUES = LIST.map(([kind, name, lat, lng, alias]) => ({ kind, name, lat, lng, alias }));
const tidy = s => s.toLowerCase().replace(/프로 ?축구단|프로 ?야구단|축구단|야구단|행사장/g, '').replace(/[\s()·-]/g, '');
/** "킨텍스 1전시장 5홀" → { base: '킨텍스 1전시장', hall: '5홀' } */
export function splitHall(q) { const m = /\s*((?:제\s*)?\d+\s*[A-Za-z]?\s*홀|[A-Za-z]\d?\s*홀|(?:hall)\s*[A-Za-z0-9]+)\s*$/i.exec(q); return m && m.index > 0 ? { base: q.slice(0, m.index).trim(), hall: m[1].replace(/\s+/g, '') } : { base: q.trim(), hall: '' }; }
export function findVenues(q) { const k = tidy(splitHall(q).base); if (k.length < 2) return []; const score = v => Math.max(...[v.name, ...v.alias].map(n => { const t = tidy(n); return t === k ? 3 : t.startsWith(k) || k.startsWith(t) ? 2 : t.includes(k) || k.includes(t) ? 1 : 0; })); return VENUES.map(v => [score(v), v]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 6).map(x => x[1]); }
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
