import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL(`../staff/${f}`, import.meta.url), 'utf8'), css = read('staff.css');
/* 모양 파일을 고치다가 다른 덩이까지 지우는 일이 두 번 있었다. 꼭 있어야 하는 것을 적어 둔다 */
test('빠지면 안 되는 모양', () => { for (const k of ['.backView { display:none !important', '.toolLow', '#toolBox.low', '.termBox', '.termDays', '.dayBar', '.dayKeep', '.speedo', '.myAddr', '#mineMenu', '#alarmMe', '#sosGo', '#roomGrip', '#appMenu', '.inMic', '.plusB', '.findMe', '.boss .stem', '#askCard:not([hidden])']) assert.ok(css.includes(k), k); });
const NONE = 4;
test('화면에서 만드는 칸 이름은 모양이 있다', () => { const js = read('staff.js') + read('tools.js'), used = new Set([...js.matchAll(/className: '([a-zA-Z][\w ]*)'/g)].flatMap(m => m[1].split(' '))), none = [...used].filter(c => !new RegExp(`\\.${c}(?![\\w-])`).test(css)); assert.ok(none.length <= NONE, `모양이 없는 이름 ${none.length}: ${none.join(', ')}`); });
