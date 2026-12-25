// 앱이 새것으로 바뀌었는지 알 수 있게 버전을 적는다: node tools/version.mjs (공개하기 전에 한 번)
import { createHash } from 'node:crypto'; import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
export function versionNow() { const h = createHash('sha256'); for (const d of ['lib', 'staff']) for (const f of readdirSync(new URL(d, root)).filter(f => /\.(js|css|html)$/.test(f) && f !== 'version.js').sort()) h.update(f).update(readFileSync(new URL(`${d}/${f}`, root))); return h.digest('hex').slice(0, 12); }
export const versionText = v => `export const VERSION = '${v}';\n`;
if (process.argv[1] && import.meta.url.endsWith('/' + process.argv[1].split('/').pop())) writeFileSync(new URL('staff/version.js', root), versionText(versionNow()));
