// 들어올 차량: 총괄이 번호를 부르면 그 자리 근무자 화면에 크게 뜨고, 들어오면 하나씩 지운다
const DIGIT = { 공: 0, 영: 0, 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 륙: 6, 칠: 7, 팔: 8, 구: 9 };
/** "12가 3456, 7890번, 삼사오육" → ['12가 3456', '7890', '3456'] */
export function platesIn(text) {
  let t = text.replace(/01\d[\s.-]?\d{3,4}[\s.-]?\d{4}/g, ' ').replace(/[공영일이삼사오육륙칠팔구](?:\s?[공영일이삼사오육륙칠팔구]){3}(?![가-힣]{2})/g, m => [...m.replace(/\s/g, '')].map(c => DIGIT[c]).join('')); const out = [];
  t = t.replace(/(?<!\d)(\d{2,3})\s*([가-힣])\s*(\d{4})(?!\d)/g, (m, a, b, c) => { out.push([t.indexOf(m), `${a}${b} ${c}`]); return '#'.repeat(m.length); }); for (const m of t.matchAll(/(?<![\d:])(\d{4})(?!\d|\s*(?:년|원|명|시|분|월))/g)) out.push([m.index, m[1]]);
  return [...new Set(out.sort((a, b) => a[0] - b[0]).map(x => x[1]))].slice(0, 60);
}
export const last4 = p => p.slice(-4);
/** 들어왔다는 말에서 기다리던 차를 찾는다. 뒤 네 자리만 말해도 된다 */
export function carsSaid(text, cars) { if (!/들어왔|들어옴|들어갔|입차|도착|통과|왔어|왔습니다|왔음|지워/.test(text)) return []; const p = platesIn(text); return cars.filter(c => !c.in && p.some(x => x.length > 4 ? x === c.plate || c.plate.length === 4 && last4(x) === c.plate : last4(c.plate) === x)); }
