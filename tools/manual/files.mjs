// 사용자가 내려받는 파일 만들기: 설명서 두 권, 바뀐 것, 작업 기록. 쓰는 법: OUT=그림폴더/ node tools/manual/files.mjs
import fs from 'fs'; import { execFileSync } from 'child_process'; import { createRequire } from 'module'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright'), root = fileURLToPath(new URL('../../', import.meta.url)), docs = root + 'docs/', out = process.env.OUT || '/tmp/onj-manual/';
execFileSync('node', [root + 'tools/manual/book.mjs'], { cwd: root + 'tools/manual', env: { ...process.env, OUT: out }, stdio: 'inherit' });
for (const k of ['관리자용', '근무자용']) fs.copyFileSync(`${out}ON-지기_사용설명서_${k}.pdf`, `${docs}ON-지기_사용설명서_${k}.pdf`);
const log = fs.readFileSync(docs + '작업기록.md', 'utf8'), at = log.indexOf('## ★ 지금 할 일 목록'), list = log.slice(at, log.indexOf('\n## ', at + 5)), esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const left = [...list.matchAll(/^- \[ \] (?:\d+|[가-힣])\. (.*)$/gm)].map(m => `<li>${esc(m[1])}</li>`).join('');
const html = fs.readFileSync(root + 'tools/manual/today.html', 'utf8').replace('<!--NEXT-->', left ? `<h2>남은 일</h2><ol>${left}</ol>` : '');
const b = await chromium.launch(), p = await b.newPage(); await p.setContent(html); await p.pdf({ path: docs + '바뀐것과_이어서하는법_2026-12-27.pdf', format: 'A4', printBackground: true, preferCSSPageSize: true }); await b.close();
fs.writeFileSync(docs + '작업기록_전체.txt', '\ufeff' + log);
