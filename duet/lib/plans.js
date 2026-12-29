// 도면 합치기: 여러 도면을 옆으로 또는 위아래로 붙이고, 둘레에 로비·출입구 앞·하역장 자리를 둔다
/** list: [{ wide, tall }] (미터) → { wide, tall, at: [{ x, y }] } 가운데가 0, 위쪽이 + */
export function joinLay(list, dir = 'row', edge = 0) {
  const sum = k => list.reduce((n, p) => n + p[k], 0), top = k => Math.max(...list.map(p => p[k])), row = dir === 'row', wide = row ? sum('wide') : top('wide'), tall = row ? top('tall') : sum('tall'); let from = 0;
  const at = list.map(p => { const o = row ? { x: from + p.wide / 2 - wide / 2, y: (p.tall - tall) / 2 } : { x: 0, y: tall / 2 - from - p.tall / 2 }; from += row ? p.wide : p.tall; return o; });
  return { wide: wide + edge * 2, tall: tall + edge * 2, at };
}
/** 합쳐 달라는 말인가: "7홀 8홀 합쳐 줘", "두 도면 이어 줘" */
export const isJoin = t => /(합쳐|합치|합한|합해|붙여|이어\s*(줘|서|붙)|연결해|묶어|하나로|한\s*개로|한개로)/.test(t) && (/(홀|도면|전시관)/.test(t) || /\d\s*(까지|번)/.test(t) && /합/.test(t) || /전시장/.test(t) && !/연결해/.test(t) || /행사장/.test(t) && /(와|과|하고|이랑|랑|두|세|여러)\s/.test(t) && !/연결해/.test(t)) && !/(인원|근무자|파일로|지도\s*위에|겹)/.test(t);
/** 도면을 행사장으로 등록해 달라는 말인가 */
export const isPlanSite = t => /(도면|홀|전시장|전시관|배치도|약도)/.test(t) && /(행사장|지도|맵)(?:으로|로|에)?\s*(?:새로\s*)?(?:등록|만들|써|쓸|쓰|사용|바꿔|해\s*줘)/.test(t);
/** 부탁하는 말을 떼고 전시장과 홀만 남긴다 */
export const bareHalls = t => t.replace(/[.?!~“”"]/g, ' ').replace(/(도면|평면도|배치도)(을|를|으로|로|은|는|이|가)?/g, ' ').replace(/(행사장|지도|맵)(?:으로|로|에)\s.*$/g, ' ').replace(/(두|세|네|다섯|여러|한)\s*개(?:의)?\s*(?:홀|도면|전시장)?(로|를|을)?|하나(로|를|을)?/g, ' ').replace(/(좀|다|모두|전부|같이|함께)?\s*(합쳐|합치|합한|합해|붙여|이어|연결|묶어|등록|만들|보여).*$/g, ' ').replace(/(홀|전시장|관)(?:을|를|이랑|랑|하고|과|와)?\s*$/g, '$1').replace(/\s+/g, ' ').trim().replace(/\s+(?:새\s*)?(?:행사장|지도|맵)(?:을|를|으로|로)?$/, '');
