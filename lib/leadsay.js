// 말하기에서 “중앙 무대로 길 안내해 줘”, “김하늘”처럼 말하면 그쪽으로 길 안내를 보낸다
const flat = s => String(s ?? '').replace(/[\s.,!?~·()]/g, ''), bare = n => flat(n).replace(/^순찰\d*/, '');
const ASK = /길(?:을|좀)?안내|가는길|길(?:을)?(?:알려|보여)|데려다|까지안내|(?:으로|로)안내/;
/** list: [{ kind: 'post'|'who', id, name }] → { hit, send } | null. send: 바로 보낸다. 이름만 말했으면 보여 주고 묻는다 */
export function leadSaid(text, list) {
  const n = flat(text), hits = list.flatMap(x => [...new Set([flat(x.name), ...(x.kind === 'who' ? [bare(x.name)] : [])])].filter(k => k.length > 1 && n.includes(k)).map(k => ({ x, k }))).sort((a, b) => b.k.length - a.k.length || n.lastIndexOf(b.k) - n.lastIndexOf(a.k)); if (!hits.length || n.length > 40 || /하지마|말고|말아/.test(n)) return null;
  const { x, k } = hits[0], rest = n.replace(k, ''); if (ASK.test(n)) return { hit: x, send: true };
  return /^(님)?(에게|한테|쪽으로|쪽|으로|로|까지|께)?(요)?$/.test(rest) ? { hit: x, send: false } : null;
}
