import { FAIRS } from './fairs.js';
// 자주 쓰는 행사장. 위치는 OpenStreetMap(ODbL)과 Overture Maps에서 확인한 것
const LIST = [["hall","킨텍스 제1전시장",37.66916,126.7456,["킨텍스1전시장","킨텍스","KINTEX"]],
  ["hall","킨텍스 제2전시장",37.66474,126.74187,["킨텍스2전시장","킨텍스"]],
  ["hall","킨텍스 제1·2전시장",37.66695,126.74374,["킨텍스전체","킨텍스1·2전시장","킨텍스제1제2전시장","킨텍스"]],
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
  ["event","일산호수공원",37.65753,126.76423,[]]];
export const VENUES = [...LIST.map(([kind, name, lat, lng, alias]) => ({ kind, name, lat, lng, alias })), ...FAIRS.map(f => ({ kind: 'event', star: true, ...f }))];
const tidy = s => s.toLowerCase().replace(/프로 ?축구단|프로 ?야구단|축구단|야구단|행사장/g, '').replace(/[\s()·★-]|제(?=\d)/g, '');
/** 홀별 실제 크기와 문의 자리(미터). 각 전시장이 공개한 도면에서 숫자만 읽었다. 공식 그림은 옮기지 않고 앱이 직접 그린다.
 *  문: [종류, 벽(T위 B아래 L왼쪽 R오른쪽), 벽 가운데에서 떨어진 거리(오른쪽·위쪽이 +), 너비]. in 출입구, dock 하역장(화물출입구), wc 화장실, aid 의무실 */
const D = text => text.trim().split(/\s+/).map(t => { const [kind, side, at, wide = 0] = t.split(':'); return { kind, side, at: +at, wide: +wide }; });
const MID = D('in:B:0:12 dock:T:-25.8:5.7 dock:T:25.7:5.7 wc:B:-13:0 wc:B:20:0 wc:T:11.7:0'), AB = ['B', 90, 'A', 81];
const HALLS = {
  '킨텍스 제1전시장': { link: 'https://www.kintex.com/web/ko/html/facility/exhibition_facility_01.do', row: true, doors: true, halls: [
    ['1홀', 63, 171, AB, D('in:B:0.5:6 in:L:-50.9:7.8 dock:L:-6.4:5.7 dock:L:53.7:8 dock:T:25.9:5.7 wc:B:-7:0 wc:B:15.8:0 wc:T:11.3:0'), ['L', 9, 18]], ['2홀', 63, 171, AB, MID], ['3홀', 63, 171, AB, MID], ['4홀', 63, 171, AB, MID],
    ['5홀', 63, 171, AB, D('in:B:0:6 in:R:-16.8:6 in:R:1.4:6 in:R:9.3:6 dock:T:-25.5:5.7 dock:R:54.7:8 wc:B:-7.5:0 wc:T:2.9:0 aid:R:-24.6:0'), ['R', 9, 18]]] },
  '킨텍스 제2전시장': { link: 'https://www.kintex.com/web/ko/html/facility/exhibition_facility_02.do', doors: true, halls: [
    ['6홀', 60, 93, ['A', 31, 'B', 31, 'C', 31], D('in:L:21.6:6 in:L:0:8.5 in:L:-21.7:6 dock:R:31.5:4.5 dock:R:-9.5:4.5 dock:R:-32.1:4.5 wc:L:31.9:0 wc:L:-33.2:0 wc:R:24:0 wc:R:-24.7:0')],
    ['7홀', 90, 126, ['A', 63, 'B', 63], D('in:L:9.3:6 in:L:-9.8:6 dock:R:31.5:7.4 dock:R:-31.5:6 wc:L:49.7:0 wc:L:40.4:0 wc:L:-58.8:0 wc:R:6.8:0 wc:R:-6.3:0')],
    ['8홀', 90, 126, ['A', 63, 'B', 63], D('in:L:9.4:5.4 in:L:-9.7:5.4 dock:R:44.1:7.4 dock:R:31:6 dock:R:-31.7:6 wc:L:50.1:0 wc:L:40.3:0 wc:L:-43.6:0 wc:L:-58.2:0 wc:R:6.3:0 wc:R:-58.2:0')],
    ['9홀', 99, 132, ['B', 66, 'A', 66], D('in:R:10.3:5.4 in:R:-10.3:5.4 dock:L:32.4:6 dock:L:-26.8:7.4 dock:L:-36.4:6 wc:R:50.8:0 wc:R:42.5:0 wc:R:-41.5:0 wc:R:-49.2:0 wc:L:8.1:0 wc:L:-60.7:0')],
    ['10홀', 99, 132, ['B', 66, 'A', 66], D('in:R:10.6:5.4 in:R:-10.4:5.4 dock:L:32.6:6 dock:L:-26.8:7.4 dock:L:-36.3:6 wc:R:59.2:0 wc:R:41.1:0 wc:R:-42.5:0 wc:R:-60.2:0 wc:L:8.2:0 wc:L:-60.2:0')]] },
  '코엑스': { link: 'https://business.coex.co.kr/exhibition-hall/facilities-information/', halls: [['A홀', 144, 72], ['B홀', 90, 81, ['1', 45, '2', 45]], ['C홀', 144, 72, ['1', 36, '2', 36, '3', 36, '4', 36]], ['D홀', 81, 81, ['1', 36, '2', 45]]] },
  '벡스코 제1전시장': { link: 'https://www.bexco.co.kr/kor/CMS/Contents/Contents.do?mCode=MN051', row: true, doors: true, dockTop: true, halls: [['1홀', 81, 108, [], D('in:B:8.9:8 wc:B:-11.5:0 wc:T:-2.5:0 wc:T:20.5:0')], ['2홀', 81, 108, ['A', 40.5, 'B', 40.5], D('in:B:0.6:8 wc:T:-22:0 wc:T:24.5:0')], ['3홀', 81, 108, ['A', 40.5, 'B', 40.5], D('in:B:0.9:8 wc:B:-37:0 wc:B:22.8:0 wc:T:-22:0 wc:T:5.9:0')]] },
  '벡스코 제2전시장': { link: 'https://www.bexco.co.kr/kor/CMS/Contents/Contents.do?mCode=MN052', row: true, doors: true, dockTop: true, halls: [['4홀', 207, 48, ['A', 33, 'B', 38, 'C', 31, 'D', 38, 'E', 31, 'F', 36], D('in:B:-69:5 in:B:-0.5:5 in:B:68:5 wc:T:-88.7:0 wc:T:-50.7:0 wc:T:-31:0 wc:T:18:0 wc:T:48.6:0 wc:T:73:0 wc:B:-34.5:0 wc:B:34:0')], ['5홀', 207, 48, ['A', 42, 'B', 37, 'C', 40, 'D', 45, 'E', 42], D('in:B:-73:5 in:B:-29:5 in:B:-4.5:5 in:B:39.7:5 in:B:72.7:5 wc:T:-88.6:0 wc:T:-49:0 wc:T:-9.7:0 wc:T:53:0 wc:T:82.4:0 wc:B:-60:0 wc:B:61.4:0')]] },
  /* 엑스코·세텍: 문 자리는 공식 도면 그림을 보고 읽은 어림 */ '엑스코': { link: 'https://www.exco.co.kr/facility/sub01_1.html', doors: true, halls: [['1홀', 71.5, 70.5, [], D('in:B:-14:8 dock:T:-14:6')], ['2홀', 68.6, 70.5, [], D('in:B:0:8 dock:T:18:6')], ['3홀', 77.7, 59.3, ['B', 32.65, 'A', 32.65, 'C', 12.4], D('in:B:-6:8 dock:T:-6:6')], ['4홀', 63.3, 76.7, [], D('in:B:0:9 dock:T:24:6')], ['5홀', 63.3, 76.7, [], D('in:B:-2:9 dock:T:5:6')], ['6홀', 63.3, 76.7, [], D('in:B:-3:9 dock:T:-24:6')]] },
  'SETEC': { link: 'https://www.setec.or.kr/front/facility/facility01.do', doors: true, halls: [['1홀', 60, 50, [], D('in:B:-22.5:4 in:B:-17.2:4 dock:R:-7:4.5')], ['2홀', 40, 42, [], D('in:B:-12.4:4 in:B:12.4:4 dock:T:-13:4.5')], ['3홀', 60, 50, [], D('in:B:16.8:4 in:B:21.9:4 dock:L:-7:4.5')]] },
  '창원컨벤션센터': { link: 'https://www.ceco.co.kr/bbx/content.php?co_id=02_02_01_01', row: true, halls: [['1홀', 72, 54], ['2홀', 70, 54], ['3홀', 31, 53]] },
  /* 공식 안내서(수원 MICE 안내서 19쪽)의 크기와 도면. 문 자리는 그림에서 읽은 어림. 문의 폭은 어림 */ '수원컨벤션센터': { link: 'https://www.scc.or.kr/', row: true, doors: true, halls: [['전시홀', 124.5, 62, ['3', 33.5, '2', 58.2, '1', 32.8], D('in:B:-59:4 in:B:-34:5 in:B:-16:5 in:B:8.5:5 in:B:34.7:5 in:B:59:4 dock:T:-32.3:5 dock:T:-16.6:5 dock:T:9.1:5 dock:T:58.3:5 wc:B:-40.6:0 wc:B:53:0 wc:T:0.8:0')]] },
  '송도컨벤시아': { link: 'https://www.songdoconvensia.com/page/exhibit-hall-information.do', row: true, doors: true, halls: [
    ['4홀', 45, 89, [], D('in:B:0:14 dock:T:-17.3:6 dock:T:17.2:6 wc:T:0:0 wc:B:-19:0 wc:B:18.9:0')], ['3홀', 44, 89, [], D('in:B:0:14 dock:T:-17.1:6 dock:T:16.8:5 wc:T:0.5:0 wc:B:-19:0 wc:B:18:0')],
    ['2홀', 45, 89, [], D('in:B:0:15 dock:T:17.5:5.2 wc:T:0:0 wc:B:-19:0 wc:B:19:0')], ['1홀', 45, 89, [], D('in:B:0:15 dock:T:-17.7:5.2 wc:T:-1.6:0 wc:B:-19:0 wc:B:19:0')]] },
};
HALLS['킨텍스 제1·2전시장'] = { link: 'https://www.kintex.com/web/ko/html/facility/exhibition_overview.do', doors: true, halls: [...HALLS['킨텍스 제1전시장'].halls, ...HALLS['킨텍스 제2전시장'].halls] };
/** 여러 건물이 있는 전시장: 공식 배치도에서 읽은 홀 가운데 자리(미터, 위쪽이 +). 셋째 칸 1은 도면을 왼쪽으로 90도 돌려 놓는다 */
/* 진짜 건물 윤곽(OpenStreetMap)에 겹쳐 재서 6~8홀은 15m, 9·10홀은 40m쯤 바로잡았다 */ const KIN2 = { '6홀': [-115, 10, 1], '7홀': [0, -15, 1], '8홀': [126, -15, 1], '10홀': [-10, -257, 1], '9홀': [136, -257, 1] }, KIN2_WAS = { '6홀': [-115, 25, 1], '7홀': [0, 0, 1], '8홀': [126, 0, 1], '10홀': [-40, -232, 1], '9홀': [106, -232, 1] }, KIN1 = Object.fromEntries([1, 2, 3, 4, 5].map(n => [`${n}홀`, [-509 + (n - 3) * 63, -60, 0]]));
const SITE = { '킨텍스 제2전시장': KIN2, '킨텍스 제1·2전시장': { ...KIN1, ...KIN2 }, '엑스코': { '3홀': [-73.15, 29.65, 0], '2홀': [0, 35.25, 0], '1홀': [70.05, 35.25, 0], '4홀': [-88.3, 198, 0], '5홀': [-25, 198, 0], '6홀': [38.3, 198, 0] } };
/** 진짜 지도의 건물 자리와 방향에 맞춘 값: SITE의 (0, 0) 자리와 돌린 각도(반시계) */
const KIN = { lat: 37.66466, lng: 126.7437, turn: 242, site: '킨텍스 제1·2전시장' }, FACE = { '킨텍스 제1전시장': KIN, '킨텍스 제2전시장': KIN, '킨텍스 제1·2전시장': KIN, '엑스코': { lat: 35.90691, lng: 128.61291, turn: 299, site: '엑스코' } };
/** 이 도면을 진짜 건물 위에 놓을 자리 → { lat, lng, turn } | null */
export function facing(name, plan) {
  const F = FACE[name]; if (!F) return null; const l = plan.list.map(r => { const [x, y, t] = SITE[F.site][r.name], o = cut(HALLS[F.site].halls.find(k => k[0] === r.name)), w = t ? o.tall : o.wide, h = t ? o.wide : o.tall; return { x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2, t }; }), lo = k => Math.min(...l.map(b => b[k])), hi = k => Math.max(...l.map(b => b[k])), x = (lo('x0') + hi('x1')) / 2, y = (lo('y0') + hi('y1')) / 2, a = F.turn * Math.PI / 180;
  return { lat: F.lat + (x * Math.sin(a) + y * Math.cos(a)) / 111195, lng: F.lng + (x * Math.cos(a) - y * Math.sin(a)) / (111195 * Math.cos(F.lat * Math.PI / 180)), turn: (F.turn + (l[0].t && !plan.spun ? 90 : 0)) % 360 };
}
const SPIN = { T: 'L', L: 'B', B: 'R', R: 'T' }, spin = x => ({ ...x, wide: x.tall, tall: x.wide, down: !x.down, doors: x.doors.map(d => ({ ...d, side: SPIN[d.side], at: d.side === 'L' || d.side === 'R' ? -d.at : d.at })) });
const EDGE = 32, YARD = 27; // 둘레에 로비·출입구 앞·하역장 마당을 그릴 자리. 진짜 크기는 확인하지 못했다
/** 나뉘는 방향: 크기의 합이 세로와 같으면 위에서 아래로, 아니면 왼쪽에서 오른쪽으로 */
const cut = ([name, wide, tall, parts = [], doors = [], notch = null]) => { const sum = parts.filter(x => typeof x === 'number').reduce((a, b) => a + b, 0), out = []; let from = 0; for (let i = 0; i < parts.length; i += 2) { out.push({ name: name === '전시홀' ? `${parts[i]}홀` : name.replace('홀', '') + parts[i], from, size: parts[i + 1] }); from += parts[i + 1]; } return { name, wide, tall, parts: out, down: sum === tall && sum !== wide, doors, notch }; };
export function hallsOf(name) { const v = HALLS[name]; return v ? { link: v.link, row: !!v.row, doors: !!v.doors, dockTop: !!v.dockTop, halls: v.halls.map(cut) } : null; }
/** 홀이 있는 층. 확인한 것만 적었다 */
const LEVEL = { '코엑스': { A홀: 1, B홀: 1, C홀: 3, D홀: 3 } };
/** 위아래로 벽을 맞대고 있는 홀: 위 → 아래 */
const STACK = { '킨텍스 제2전시장': ['7홀', '8홀'] };
/** "5홀", "5A홀", "B2홀", "3홀+4홀" → 그 전시장의 홀. 하나라도 없으면 null */
export function hallAt(name, hall) { const h = hallsOf(name), one = k => h?.halls.find(x => x.name === k || x.parts.some(p => `${p.name}홀` === k)) ?? null, list = hall.toUpperCase().replace(/제|\s/g, '').split('+').map(one); return list.every(Boolean) ? list[0] : null; }
/** 고른 홀들(없으면 나란히 붙은 전시장 전체)의 도면. 층이 다르면 층마다 하나씩 나온다 */
export function hallPlans(name, hall = '') {
  const h = hallsOf(name); if (!h) return null; const want = hall ? hall.toUpperCase().replace(/제|\s/g, '').split('+') : null; if (!want && !h.row && !SITE[name]) return null;
  const pick = h.halls.filter(x => !want || want.some(k => x.name === k || x.parts.some(p => `${p.name}홀` === k))); if (!pick.length || want && !hallAt(name, hall)) return null;
  const level = x => LEVEL[name]?.[x.name] ?? 1, floors = [...new Set(pick.map(level))].sort((a, b) => a - b).map(f => ({ f, ...lay(name, h, pick.filter(x => level(x) === f)) })), wide = Math.max(...floors.map(p => p.wide)), tall = Math.max(...floors.map(p => p.tall));
  return floors.map(p => ({ ...p, wide, tall, size: [p.wide - EDGE * 2, p.tall - EDGE * 2] }));
}
/** 이 건물(둘레 o.r)이 아는 전시장이면 층마다 [{ f, plan, lat, lng, turn, sure }]. sure가 아니면 자리를 어림한 것 */
export function housePlans(o, tools) { const { inside, lay } = tools, all = v => hallsOf(v.name)?.halls.map(x => x.name).join('+'); let best = null;
  for (const v of VENUES) { if (!HALLS[v.name] || v.name === '킨텍스 제1·2전시장') continue; /* 5홀은 3층(공식 누리집에서 확인) */ const plans = v.name === '벡스코 제2전시장' ? [hallPlans(v.name, '4홀')[0], { ...hallPlans(v.name, '5홀')[0], f: 3 }] : hallPlans(v.name, all(v)); if (!plans) continue; const at = facing(v.name, plans[0]); if (at) { const n = plans[0].list.filter(r => { const a = at.turn * Math.PI / 180, x = r.x * Math.cos(a) - r.y * Math.sin(a), y = r.x * Math.sin(a) + r.y * Math.cos(a); return inside({ lat: at.lat + y / 111195, lng: at.lng + x / (111195 * Math.cos(at.lat * Math.PI / 180)) }, 0); }).length; if (n && (!best || n > best.n)) best = { n, name: v.name, list: plans.map(plan => ({ f: plan.f, plan, ...at, sure: true })) }; } else if (!best && inside(v, 25)) { const size = plans[0].size, L = lay({ wide: size[0], tall: size[1] }, v); best = { n: 0, name: v.name, list: plans.map(plan => ({ f: plan.f, plan, lat: L.lat, lng: L.lng, turn: L.turn, sure: false })) }; } }
  return best; }
export const hallPlan = (name, hall = '') => hallPlans(name, hall)?.[0] ?? null;
const GAP = 64; // 떨어져 있는 홀 사이. 실제 거리가 아니다
function lay(name, h, pick) {
  const stack = STACK[name]; let list, wide, tall, apart = false, spun = false;
  if (stack && pick.length === stack.length && stack.every(k => pick.some(x => x.name === k))) { const [a, b] = stack.map(k => pick.find(x => x.name === k)); wide = Math.max(a.wide, b.wide); tall = a.tall + b.tall; list = [{ ...a, x: 0, y: b.tall / 2, open: 'B' }, { ...b, x: 0, y: -a.tall / 2, open: 'T' }]; }
  else if (SITE[name] && (pick.length > 1 || name === '킨텍스 제1·2전시장')) {
    spun = true; list = pick.map(x => { const [a, b, t] = SITE[name][x.name]; return { ...(t ? spin(x) : x), x: a, y: b }; }); const box = [Math.min(...list.map(r => r.x - r.wide / 2)), Math.max(...list.map(r => r.x + r.wide / 2)), Math.min(...list.map(r => r.y - r.tall / 2)), Math.max(...list.map(r => r.y + r.tall / 2))]; wide = box[1] - box[0]; tall = box[3] - box[2];
    for (const r of list) { r.x -= (box[0] + box[1]) / 2; r.y -= (box[2] + box[3]) / 2; } const next = (a, b) => Math.abs(a.x + a.wide / 2 - (b.x - b.wide / 2)) < 2 && Math.abs(a.y - b.y) < (a.tall + b.tall) / 2; for (const r of list) r.open = `${list.some(q => next(q, r)) ? 'L' : ''}${list.some(q => next(r, q)) ? 'R' : ''}`; apart = list.some(r => !r.open);
  } else { // 줄지어 있는 전시장은 가운데 빠진 홀의 자리를 비워 두고, 나머지는 떨어뜨려 놓는다
    const order = h.row ? h.halls.slice(h.halls.indexOf(pick[0]), h.halls.indexOf(pick.at(-1)) + 1) : pick; let from = 0; list = []; for (const [i, x] of order.entries()) { if (!h.row && i) { from += GAP; apart = true; } if (pick.includes(x)) list.push({ ...x, x: from + x.wide / 2, y: 0, open: h.row ? `${pick.includes(order[i - 1]) ? 'L' : ''}${pick.includes(order[i + 1]) ? 'R' : ''}` : '' }); else apart = true; from += x.wide; }
    wide = from; tall = Math.max(...pick.map(x => x.tall)); for (const x of list) x.x -= wide / 2;
  }
  return { wide: wide + EDGE * 2, tall: tall + EDGE * 2, dockTop: h.dockTop, apart, spun, list };
}

const NUM = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9, 십: 10 }, ABC = { 에이: 'A', 비: 'B', 씨: 'C', 시: 'C', 디: 'D' };
/** 말로 하면 "오전시장", "제일 전시장", "에이홀"처럼 들린다. 숫자와 글자로 바꾼다 */
export function hearVenue(q) {
  return q.trim().replace(/(에이|비|씨|시|디)\s*홀/g, (_, c) => ` ${ABC[c]}홀`).replace(/(제\s*)?([일이삼사오육칠팔구십])\s*(전시장|전시관|홀)/g, (_, j, n, w) => ` ${NUM[n]}${w}`).replace(/전시관/g, '전시장').replace(/\s+/g, ' ')
    .replace(/(\d+)\s*(?:번\s*)?전시장(?!.*홀)/, (m, n) => +n > 2 ? `${n}홀` : m).replace(/(\d)\s*전시장\s*(?=(?:과|와|하고|,|\s)*\d+\s*전시장)/g, '$1전시장 ').trim(); // 제3전시장부터는 없으니 홀 번호로 본다
}
/** "3홀 4홀", "3,4홀", "3홀과 4홀", "3~5홀"처럼 여러 홀을 말한 것 → ['3홀', '4홀'] */
function manyHalls(q) {
  const m = /((?:(?:\d+|(?<![A-Za-z])[A-Za-z])\s*홀?\s*(?:,|·|\+|&|~|-|부터|에서|과|와|하고|이랑|랑|\s)\s*)+(?:\d+|[A-Za-z])\s*홀)(?:까지)?(?:\s*연결)?\s*$/.exec(q); if (!m || !m.index) return null;
  const one = m[1].match(/\d+|[A-Za-z]/g).map(x => x.toUpperCase()), nums = one.every(x => /\d/.test(x)) ? one.map(Number) : null; if (one.length < 2) return null;
  const list = nums && one.length === 2 && /~|-|부터|에서/.test(m[1]) ? Array.from({ length: Math.min(12, Math.abs(nums[1] - nums[0]) + 1) }, (_, i) => String(Math.min(...nums) + i)) : one; return { base: q.slice(0, m.index).trim(), hall: [...new Set(list)].map(x => `${x}홀`).join('+') };
}
/** "킨텍스 1, 2, 3, 4, 5", "킨텍스 1번부터 5번까지", "킨텍스 1전시장부터 5전시장"처럼 홀이라는 말 없이 번호만 이어 부른 것. 홀을 아는 전시장일 때만 */
function numberedHalls(text) {
  const N = '(?:\\d{1,2}|(?<![A-Za-z])[A-Da-d]|[일이삼사오육칠팔구십])', U = '(?:\\s*(?:번|전시장|홀|관))?', J = '\\s*(?:번?\\s*서?\\s*부터|에서|과|와|하고|이랑|,|·|~|-|\\+|\\s)\\s*', raw = text.trim();
  const m = new RegExp(`^(.*?[^\\d\\s,])[\\s,]*(${N}${U}(?:${J}${N}${U})+)\\s*(?:까지)?\\s*(?:모두|다|전부|전체|연결)?\\s*$`).exec(raw) ?? /^(.*?[^\d\s,])\s*(\d{3,9})\s*(?:홀|전시장|번)?\s*$/.exec(raw); if (!m) return null;
  const base = m[1].trim(), k = tidy(base), body = m[2]; if (k.length < 2 || !VENUES.some(v => hallsOf(v.name) && [v.name, ...v.alias].some(n => { const t = tidy(n); return t === k || t.startsWith(k) || k.length > 2 && alike(k, t) >= .78; }))) return null;
  const range = /부터|에서|~|-/.test(body), all = /^\d{3,}$/.test(body) ? [...body] : body.match(new RegExp(N, 'g')).filter((x, i, a) => !(x === '이' && /이랑/.test(body))); if (!range && /전시장/.test(body.replace(/전시장\s*$/, ''))) return null; // "1전시장 5홀"은 건물과 홀이다
  if (/^\d{3,}$/.test(body) && !all.every((d, i) => !i || +d === +all[i - 1] + 1)) return null; const ids = all.map(x => String(NUM[x] ?? x).toUpperCase()), nums = ids.every(x => /\d/.test(x)) ? ids.map(Number) : null;
  const list = range && nums?.length === 2 ? Array.from({ length: Math.min(12, Math.abs(nums[1] - nums[0]) + 1) }, (_, i) => String(Math.min(...nums) + i)) : ids; return { base, hall: [...new Set(list)].map(x => `${x}홀`).join('+') };
}
/** 그 전시장에 있는 홀만 남긴다 */
export const hallsIn = (name, hall) => hall.split('+').filter(x => x && hallAt(name, x)).join('+');
/** 그 홀들이 모두 있는 전시장이 한 곳뿐이면 그 전시장 이름 */
export function venueWith(hall) { const all = hall.split('+').filter(Boolean), l = Object.keys(HALLS).filter(n => n !== '킨텍스 제1·2전시장' && all.length && all.every(h => hallAt(n, h))); return l.length === 1 ? l[0] : null; }
/** 화면에 쓸 홀 이름: 1홀+2홀+3홀 → 1~3홀 */
export function hallLabel(hall) { const n = hall.split('+').map(x => /^(\d+)홀$/.exec(x)?.[1]); return n.length > 2 && n.every((x, i) => x && (!i || +x === +n[i - 1] + 1)) ? `${n[0]}~${n.at(-1)}홀` : hall.split('+').join('·'); }
/** "킨텍스 1전시장 5홀" → { base: '킨텍스 1전시장', hall: '5홀' }, "킨텍스 3홀 4홀" → { base: '킨텍스', hall: '3홀+4홀' } */
export function splitHall(text) { const loose = numberedHalls(text); if (loose) return loose; const q = hearVenue(text), many = manyHalls(q); if (many?.base.length > 1) return many; const m = /\s*((?:제\s*)?\d+\s*[A-Za-z]?\s*홀|[A-Za-z]\d?\s*홀|(?:hall)\s*[A-Za-z0-9]+)\s*$/i.exec(q); return m && m.index > 0 ? { base: q.slice(0, m.index).trim(), hall: m[1].replace(/\s+/g, '').toUpperCase().replace(/^HALL(.+)$/, '$1홀') } : { base: q, hall: '' }; }
const jamo = s => [...s.normalize('NFD')];
/** 글자가 조금 틀려도(킨택스, 백스코) 얼마나 비슷한지 0~1 */
function alike(a, b) { const x = jamo(a), y = jamo(b); let row = y.map((_, i) => i + 1); row.unshift(0); for (let i = 1; i <= x.length; i++) { const next = [i]; for (let j = 1; j <= y.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (x[i - 1] !== y[j - 1])); row = next; } return 1 - row[y.length] / Math.max(x.length, y.length); }
export function findVenues(q) {
  const { base, hall } = splitHall(q), k = tidy(base); if (k.length < 2) return [];
  const score = v => { let best = 0; for (const n of [v.name, ...v.alias]) { const t = tidy(n), like = k.length > 2 ? alike(k, t) : 0; best = Math.max(best, t === k ? 5 : t.startsWith(k) || k.startsWith(t) ? 4 : t.includes(k) || k.includes(t) ? 3 : like >= .78 ? 1 + like : 0); } return best && hall && hallsOf(v.name) ? best + (hallAt(v.name, hall) ? 1.5 : hallsIn(v.name, hall) ? 1 : -1) : best; };
  const all = VENUES.map(v => [score(v), v]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]), sure = all[0]?.[0] >= 4; /* 이름이 맞는 곳이 있으면 비슷하기만 한 곳은 뺀다: “엑스코”에 벡스코가 나오지 않게 */ return all.filter(x => !sure || x[0] >= 2.5).slice(0, 6).map(x => x[1]);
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

const DOOR = { in: ['출입구', '#2aa86d'], dock: ['하역장', '#e0601f'], wc: ['화장실', '#3b86e8'], aid: ['의무실', '#e05a4a'] }; // 글자를 벽으로 읽지 않게 모두 밝은 색
/** 문의 자리(도면 가운데가 0). 벽에서 안쪽으로 inset 미터 */
export const doorSpot = (r, d, inset = 0) => d.side === 'T' ? [r.x + d.at, r.y + r.tall / 2 - inset] : d.side === 'B' ? [r.x + d.at, r.y - r.tall / 2 + inset] : d.side === 'L' ? [r.x - r.wide / 2 + inset, r.y + d.at] : [r.x + r.wide / 2 - inset, r.y + d.at];
/** 도면을 만들 때 함께 넣는 포지션: 출입구와 하역장. 같은 것이 여럿이면 번호를 붙인다 */
export function hallPosts(plan) { return plan.list.flatMap(r => ['in', 'dock'].flatMap(kind => { if (kind === 'dock' && plan.dockTop && !r.doors.some(d => d.kind === 'dock')) return [{ name: `${r.name} 하역장`, x: r.x, y: r.y + r.tall / 2 + 6 }]; const all = r.doors.filter(d => d.kind === kind); return all.map((d, i) => { const [x, y] = doorSpot(r, d, 4); return { name: `${r.name} ${DOOR[kind][0]}${all.length > 1 ? ` ${i + 1}` : ''}`, x, y }; }); })); }
/** 실제 크기로 그린 홀: 벽, 홀 나뉨, 출입구, 하역장, 화장실 */
export function drawHall(plan, x, w, h) {
  const k = w / plan.wide, X = m => w / 2 + m * k, Y = m => h / 2 - m * k, pen = (t, c, dash = []) => { x.lineWidth = t * k; x.strokeStyle = c; x.setLineDash(dash.map(d => d * k)); }, line = (a, b, c, d) => { x.beginPath(); x.moveTo(X(a), Y(b)); x.lineTo(X(c), Y(d)); x.stroke(); };
  const text = (t, a, b, s, c, turn = 0) => { x.save(); x.translate(X(a), Y(b)); x.rotate(turn + (plan.flip ? Math.PI : 0)); /* 지도에서 거꾸로 놓이는 도면은 글자를 바로 보이게 돌린다 */ x.fillStyle = c; x.font = `800 ${s * k}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 0, 0); x.restore(); }, thick = Math.min(1.3, Math.max(.8, plan.wide / 170));
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  /** 홀 바깥: 출입구 쪽은 로비, 하역장 쪽은 마당. 근무자가 문 앞에 서도 도면 안에 보인다 */
  for (const r of plan.list) for (const side of 'TBLR') {
    if (r.open.includes(side)) continue; const flat = side === 'T' || side === 'B', half = (flat ? r.wide : r.tall) / 2, all = r.doors.filter(d => d.side === side && d.wide).sort((a, b) => a.at - b.at), runs = []; if (!all.length) runs.push({ kind: plan.dockTop && side === 'T' ? 'dock' : r.doors.length ? null : 'in', a: -half, b: half });
    for (const [i, d] of all.entries()) { const last = runs.at(-1), a = i ? (all[i - 1].at + d.at) / 2 : -half, b = i < all.length - 1 ? (d.at + all[i + 1].at) / 2 : half; last?.kind === d.kind ? last.b = b : runs.push({ kind: d.kind, a, b }); }
    for (const q of runs) if (q.kind) { const s = side === 'T' || side === 'R' ? 1 : -1, e = (flat ? r.y + s * r.tall / 2 : r.x + s * r.wide / 2), far = e + s * YARD, mid = (q.a + q.b) / 2, dock = q.kind === 'dock', size = Math.min(3.4, Math.max(2, (q.b - q.a) / 12)); x.fillStyle = dock ? '#fdf0e4' : '#e9f7ef'; flat ? x.fillRect(X(r.x + q.a), Y(Math.max(e, far)), (q.b - q.a) * k, YARD * k) : x.fillRect(X(Math.min(e, far)), Y(r.y + q.b), YARD * k, (q.b - q.a) * k); const name = dock ? '하역장 마당' : '로비 · 출입구 앞', c = dock ? '#e7a26f' : '#7fc7a2'; flat ? text(name, r.x + mid, e + s * YARD * .68, size, c) : text(name, e + s * YARD * .68, r.y + mid, size, c, -Math.PI / 2); }
  }
  /** 벽 한 쪽을 문만 비우고 긋는다 */
  const wall = (r, side) => { const flat = side === 'T' || side === 'B', half = (flat ? r.wide : r.tall) / 2, n = r.notch; let from = -half, end = half; if (n && side === 'B') n[0] === 'L' ? from += n[1] : end -= n[1]; if (n && side === n[0]) from += n[2]; const put = (a, b) => { if (b <= a) return; if (flat) { const y = r.y + (side === 'T' ? r.tall / 2 : -r.tall / 2); line(r.x + a, y, r.x + b, y); } else { const e = side === 'L' ? r.x - r.wide / 2 : r.x + r.wide / 2; line(e, r.y + a, e, r.y + b); } }; for (const d of r.doors.filter(d => d.side === side && d.wide).sort((a, b) => a.at - b.at)) { put(from, d.at - d.wide / 2); from = d.at + d.wide / 2; } put(from, end); };
  for (const [i, r] of plan.list.entries()) {
    const l = r.x - r.wide / 2, t = r.y + r.tall / 2, b = r.y - r.tall / 2, big = Math.min(r.wide, r.tall) / 7; x.fillStyle = i % 2 ? '#e8effc' : '#f1f5fb'; x.fillRect(X(l), Y(t), r.wide * k, r.tall * k);
    pen(thick * .5, '#9db4dc', [3, 2]); for (const p of r.parts.slice(1)) r.down ? line(l, t - p.from, l + r.wide, t - p.from) : line(l + p.from, t, l + p.from, b);
    text(r.name, r.x, r.y, big, '#6f86bd'); text(`${r.wide} × ${r.tall} m`, r.x, r.y - big * .95, big * .34, '#8290ab');
    for (const p of r.parts) { const mid = p.from + p.size / 2; if (!r.down) text(p.name, l + mid, r.y + r.tall * .275, big * .5, '#6b7fa8'); else if (Math.abs(r.tall / 2 - mid) > big * 1.4) text(p.name, r.x, t - mid, big * .5, '#6b7fa8'); }
    // 이어진 홀 사이는 칸막이를 걷은 것으로 보고 점선만 긋는다
    for (const side of 'TBLR') if (r.open.includes(side)) { pen(thick * .7, '#7c93c4', [2, 2]); side === 'R' ? line(l + r.wide, t, l + r.wide, b) : side === 'B' ? line(l, b, l + r.wide, b) : null; } else { pen(thick, '#111'); wall(r, side); }
    x.setLineDash([]); pen(thick, '#111');
    if (r.notch) { const [side, a, c] = r.notch, e = side === 'L' ? l : l + r.wide, q = side === 'L' ? e + a : e - a; x.fillStyle = '#fff'; x.fillRect(X(Math.min(e, q)) - thick * k, Y(b + c), (a + thick) * k, (c + thick * 2) * k); line(e, b + c, q, b + c); line(q, b + c, q, b); }
    for (const d of r.doors) { const [name, color] = DOOR[d.kind], flat = d.side === 'T' || d.side === 'B', [a, b] = doorSpot(r, d), out = d.side === 'T' || d.side === 'R' ? 1 : -1, size = d.wide ? 2.2 : 1.8, away = d.wide ? 5.2 : 3; if (d.wide) { pen(thick * 1.5, color); flat ? line(a - d.wide / 2, b + out * 1.2, a + d.wide / 2, b + out * 1.2) : line(a + out * 1.2, b - d.wide / 2, a + out * 1.2, b + d.wide / 2); x.fillStyle = color; x.beginPath(); const p = flat ? [[a - 1.3, b + out * 3.6], [a + 1.3, b + out * 3.6], [a, b + out * 1.8]] : [[a + out * 3.6, b - 1.3], [a + out * 3.6, b + 1.3], [a + out * 1.8, b]]; p.forEach(([u, v], j) => x[j ? 'lineTo' : 'moveTo'](X(u), Y(v))); x.fill(); } flat ? text(name, a, b + out * away, size, color) : text(name, a + out * away, b, size, color, -Math.PI / 2); }
  }
  text(`${plan.apart ? '홀 사이 거리와 ' : ''}로비·하역장 크기는 실제와 달라요`, 0, -plan.tall / 2 + 2.6, Math.min(3, plan.wide / 40), '#8290ab');
  if (plan.dockTop) text('하역장 쪽 (문 자리는 확인하지 못했어요)', 0, plan.list[0].tall / 2 + 9, Math.min(4, plan.wide / 26), '#e0601f');
}

/** 전국 축제 목록에서 찾는다. list: [이름, 장소, 지역, 달] */
export function findFestivals(list, q) {
  const words = q.replace(/행사장|축제장/g, '축제').split(/\s+/).map(tidy).filter(w => w.length > 1), k = tidy(q); if (k.length < 2) return [];
  const score = ([name, place, area]) => { const n = tidy(name), p = tidy(place), a = tidy(area), all = n + p + a; if (n === k) return 9; if (n.includes(k)) return 7; if (words.length > 1 && words.every(w => all.includes(w))) return 6; if (k.length > 3 && k.includes(n) && n.length > 3) return 5; if (p.includes(k)) return 4; const bare = k.replace(/축제$/, ''); if (bare.length > 1 && n.includes(bare)) return 3; return k.length > 3 && alike(k, n) >= .8 ? 2 : 0; };
  return list.map(x => [score(x), x]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 8).map(([, [name, place, area, month]]) => ({ name, place, area, month }));
}
/** 축제 장소를 지도에서 찾을 때 물어볼 말들. 자세한 것부터 */
export function placeQueries({ place, area }) { const p = place.replace(/\([^)]*\)/g, ' ').split(/[,·/&]|\s및\s/)[0].replace(/\s*(일원|일대|주변|인근|등|내)(에서)?\s*$/g, '').replace(/\s+/g, ' ').trim(), [sido, city = '', dong = ''] = area.split(' '); return [...new Set([p, `${city} ${p}`, `${city} ${dong}`.trim(), `${sido} ${city}`.trim()].map(x => x.trim()).filter(x => x.length > 1))]; }
/** "5월 이천 축제 찾아줘", "축제장터에서 도자기 축제 주소 알려줘" → { q, month, hits } */
export function festAsk(text, list) {
  const t = text.replace(/\s/g, ''); if (!/축제|페스티벌|문화제/.test(t) || !/(찾아|검색|주소|위치|어디|알려|목록|보여|있어|있나|연결|뭐)/.test(t) || /지도/.test(t)) return null;
  const month = +(/(\d{1,2})월/.exec(t)?.[1] ?? 0), q = text.replace(/축제\s*장터(에서|에|로|를)?/g, ' ').replace(/\d{1,2}\s*월(에|달)?/g, ' ').replace(/[?!.,]/g, ' ').replace(/\s*(좀\s*)?(찾아|검색|알려|보여|연결|있어|있나|뭐\s*있|어디).*$/, ' ').replace(/(주소|위치|장소|목록|정보|일정)(를|을|랑|와|하고|도|가|는)?(?=\s|$)/g, ' ').replace(/(에서\s*하는|에서|에)(?=\s|$)/g, ' ').replace(/(을|를|는|은|가|이)?(?=\s|$)/g, m => m === '이' ? '이' : '').replace(/\s+/g, ' ').trim();
  const words = q.split(' ').map(w => w.replace(/^(축제장?|행사장?|이|그|이번|우리|무슨|어떤|요즘|전국|다른|시|군|구)$/, '')).filter(w => w.length > 1); if (!words.length && !month) return null; const all = x => tidy(x[0] + x[1] + x[2]), keys = words.map(tidy);
  /* 고장 이름이면 그 고장 것만: “이천”이 “우이천”에 걸리지 않게 */ const town = words.find(w => list.some(x => x[2].split(' ').some(v => v === w || v.replace(/(특별시|광역시|시|군|구|도)$/, '') === w))); if (town) list = list.filter(x => x[2].split(' ').some(v => v.startsWith(town)));
  let hits = list.filter(x => (!month || x[3] === month) && keys.every(k => all(x).includes(k) || k.length > 3 && all(x).includes(k.replace(/축제$/, '')))); const total = hits.length; hits = hits.sort((a, b) => (keys.filter(k => tidy(b[0]).includes(k.replace(/축제$/, ''))).length - keys.filter(k => tidy(a[0]).includes(k.replace(/축제$/, ''))).length)).slice(0, 5).map(([name, place, area, m]) => ({ name, place, area, month: m })); const found = hits.length > 0; if (!found && words.length) hits = findFestivals(list, words.join(' ')).slice(0, 5); return { q: words.join(' '), month, hits, total: Math.max(total, hits.length), other: !found && !!month }; /* other: 그 달에는 없어서 다른 달 것 */
}
/** 바로잡기 전의 도면과 자리. 예전에 만들어 둔 행사장을 옮길 때만 쓴다 */
export function wasPlan(name, hall) { const a = SITE['킨텍스 제2전시장'], b = SITE['킨텍스 제1·2전시장']; SITE['킨텍스 제2전시장'] = KIN2_WAS; SITE['킨텍스 제1·2전시장'] = { ...KIN1, ...KIN2_WAS }; try { const plan = hallPlans(name, hall)?.[0]; return plan ? { plan, face: facing(name, plan) } : null; } finally { SITE['킨텍스 제2전시장'] = a; SITE['킨텍스 제1·2전시장'] = b; } }
/** 도면 위의 자리(미터)가 어느 홀 옆인지 보고, 그 홀이 옮겨 간 만큼 함께 옮긴다 */
export function moveWith(was, now, p) { const near = [...was.list].sort((a, b) => far(a, p) - far(b, p))[0], to = now.list.find(h => h.name === near.name); return { x: p.x - near.x + to.x, y: p.y - near.y + to.y }; }
const far = (h, p) => Math.hypot(Math.max(0, Math.abs(p.x - h.x) - h.wide / 2), Math.max(0, Math.abs(p.y - h.y) - h.tall / 2));
