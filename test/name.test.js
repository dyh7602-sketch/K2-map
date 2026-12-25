import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const re = new Function(`return ${/const nameAsked = t => (\/\^.*?\/)\.exec/.exec(readFileSync(new URL('../staff/staff.js', import.meta.url), 'utf8'))[1]}`)(), f = t => re.exec(t)?.[1] ?? null;
test('말로 이름 바꾸기', () => { assert.equal(f('내 이름 나래로 바꿔 줘'), '나래'); assert.equal(f('내 이름을 길동으로 바꿔줘'), '길동'); assert.equal(f('제 이름은 한별이라고 표시해 주세요'), '한별'); assert.equal(f('내 이름 뭐야?'), null); assert.equal(f('장소 이름을 정문으로 바꿔줘'), null); });
