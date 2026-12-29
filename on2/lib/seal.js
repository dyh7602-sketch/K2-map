// 회사 자료 잠그기: 휴대폰 안에서 잠근 뒤에 저장소로 보낸다. 비밀번호와 열쇠는 저장소에 올라가지 않아서 관리자와 개발자도 내용을 볼 수 없다.
// 회사 열쇠(아무렇게나 만든 32바이트)를 비밀번호로 잠가 저장소에 두고, 행사장마다 거기서 나온 다른 열쇠를 쓴다
const C = globalThis.crypto, te = new TextEncoder(), td = new TextDecoder(), ROUNDS = 600000;
export const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const aes = raw => C.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
const fromPass = async (pass, salt, n) => C.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: n }, await C.subtle.importKey('raw', te.encode(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);

export const newKey = () => C.getRandomValues(new Uint8Array(32));
/** 회사 열쇠를 비밀번호로 잠근다 */
export async function lockKey(key, pass) { const salt = C.getRandomValues(new Uint8Array(16)), iv = C.getRandomValues(new Uint8Array(12)); return { salt: b64(salt), iv: b64(iv), key: b64(new Uint8Array(await C.subtle.encrypt({ name: 'AES-GCM', iv }, await fromPass(pass, salt, ROUNDS), key))), n: ROUNDS }; }
/** 비밀번호가 틀리면 null */
export async function openKey(lock, pass) { try { return new Uint8Array(await C.subtle.decrypt({ name: 'AES-GCM', iv: un64(lock.iv) }, await fromPass(pass, un64(lock.salt), lock.n), un64(lock.key))); } catch { return null; } }
/** 행사장마다 다른 열쇠. 근무자 링크에는 그 행사장 것만 들어간다 */
export async function siteKey(key, site) { return new Uint8Array(await C.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: te.encode('onjigi'), info: te.encode(site) }, await C.subtle.importKey('raw', key, 'HKDF', false, ['deriveBits']), 256)); }

// 저장소가 일을 하려면 잠그지 않고 두어야 하는 것: 누가 쓴 것인지, 언제인지, 허락과 근무 상태
const OPEN = { requests: ['at'], members: ['state', 'viewer'], live: ['status', 'consent', 'seen'], log: ['w', 'at'], pics: ['w', 'at'], marks: ['w', 'at'], chiefPos: ['at'], files: ['at', 'all', 'to'], memo: ['w', 'at'], going: ['at'], co: ['name', 'code', 'at'], clips: ['at'] };
const MARK = 'e1.';
/** 열쇠들을 들고 잠그고 여는 도구. keys: 행사장 번호 → 열쇠 */
export function sealer() {
  const keys = new Map(), seen = new Map(); // seen: 잠근 글 → 내용. 내가 방금 보낸 것과 이미 연 것은 바로 연다
  const keep = (s, v) => { if (s.length > 6000 && typeof v === 'string' && v.startsWith('{"n":')) return; /* 실시간 무전 조각도 */ if ((typeof v === 'string' ? v : v?.data)?.startsWith?.('{"air":1')) return; /* 실시간 영상 한 장은 기억해 두지 않는다 */ if (seen.size > 6000) for (const k of [...seen.keys()].slice(0, 2000)) seen.delete(k); seen.set(s, v); }, site = path => path.split('/')[1];
  const lock = async (path, v) => { const iv = C.getRandomValues(new Uint8Array(12)), body = new Uint8Array(await C.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(path) }, keys.get(site(path)), te.encode(JSON.stringify(v)))), all = new Uint8Array(12 + body.length); all.set(iv); all.set(body, 12); const s = MARK + b64(all); keep(s, v); return s; };
  const open = async (path, s) => { if (seen.has(s)) return seen.get(s); const all = un64(s.slice(MARK.length)), v = JSON.parse(td.decode(await C.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(0, 12), additionalData: te.encode(path) }, keys.get(site(path)), all.subarray(12)))); keep(s, v); return v; };
  const locked = s => typeof s === 'string' && s.startsWith(MARK);
  /** 바로 열 수 있으면 [내용], 아니면 null */
  const quick = v => { if (locked(v)) return seen.has(v) ? [seen.get(v)] : null; if (!v || typeof v !== 'object') return [v]; const out = {}; for (const [k, x] of Object.entries(v)) { if (k === 'e' && locked(x)) continue; const r = quick(x); if (!r) return null; out[k] = r[0]; } if (locked(v.e)) { if (!seen.has(v.e)) return null; return [{ ...out, ...seen.get(v.e) }]; } return [out]; };
  const full = async (path, v) => { if (locked(v)) return keys.has(site(path)) ? open(path, v).catch(() => null) : null; if (!v || typeof v !== 'object') return v; const out = {}; await Promise.all(Object.entries(v).map(async ([k, x]) => { if (!(k === 'e' && locked(x))) out[k] = await full(path ? `${path}/${k}` : k, x); })); for (const k of Object.keys(out)) if (out[k] === null) delete out[k]; if (locked(v.e)) { const inner = keys.has(site(path)) ? await open(path, v.e).catch(() => null) : null; if (!inner) return { ...out, sealed: true }; return { ...out, ...inner }; } return out; };
  return {
    has: id => keys.has(id), async add(id, raw) { keys.set(id, await aes(raw)); }, locked, quick, open: full,
    /** 보낼 것 하나를 잠근다. 열쇠가 없는 행사장(관리자 자기 것)과 숫자·지우기는 그대로 둔다 */
    async lock(path, v) {
      const root = path.split('/')[0]; if (v === null || v === undefined || !keys.has(site(path)) || ['read', 'siteOrg', 'orgSites'].includes(root) || root === 'cast' && typeof v !== 'string' || /^to\/[^/]+\/[^/]+\/cleared$/.test(path)) return v;
      if (typeof v !== 'object') return typeof v === 'string' ? lock(path, v) : v;
      const clear = {}, inner = {}; for (const [k, x] of Object.entries(v)) if (x !== null && x !== undefined) ((OPEN[root] ?? []).includes(k) ? clear : inner)[k] = x; return { ...clear, e: await lock(path, inner) };
    },
    async lockAll(map) { return Object.fromEntries(await Promise.all(Object.entries(map).map(async ([p, v]) => [p, await this.lock(p, v)]))); },
  };
}
/** 잠그는 단위로 나눈다: 예전에 잠그지 않고 저장한 행사장을 잠글 때 쓴다 */
export function units(root, site, v) {
  const at = (path, x, n) => n && x && typeof x === 'object' ? Object.entries(x).flatMap(([k, y]) => at(`${path}/${k}`, y, n - 1)) : [[path, x]], p = `${root}/${site}`; if (v === null || v === undefined) return [];
  if (root === 'lobby') return [[p, v]]; if (root === 'map') return Object.entries(v).flatMap(([k, x]) => ['posts', 'places', 'floors', 'docs', 'chat'].includes(k) ? at(`${p}/${k}`, x, 1) : [[`${p}/${k}`, x]]);
  if (root === 'to') return Object.entries(v).flatMap(([u, t]) => Object.entries(t).flatMap(([k, x]) => k === 'notices' ? at(`${p}/${u}/${k}`, x, 1) : [[`${p}/${u}/${k}`, x]]));
  if (root === 'office') return at(p, v, 2); if (root === 'read') return []; return at(p, v, 1);
}
/** 사업자등록번호: 열 자리이고 마지막 검사 숫자가 맞는지. 실제로 있는 번호인지는 알 수 없다 */
export function bizNumber(text) { const d = text.replace(/\D/g, ''); if (d.length !== 10) return null; const k = [1, 3, 7, 1, 3, 7, 1, 3, 5], sum = k.reduce((a, x, i) => a + x * +d[i], 0) + Math.floor(5 * +d[8] / 10); return (10 - sum % 10) % 10 === +d[9] ? d : null; }
export const bizText = d => d ? `${d.slice(0, 3)}-${d.slice(3, 5)}-${d.slice(5)}` : '';
/** 비밀번호가 너무 쉬운지 */
export const weakPass = p => p.length < 8 ? '여덟 글자 넘게 적어 주세요.' : /^\d+$/.test(p) && p.length < 12 || new Set(p).size < 4 ? '너무 쉬워요. 글자와 숫자를 섞어 주세요.' : null;
