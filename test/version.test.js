import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { versionNow, versionText } from '../tools/version.mjs';
test('공개하기 전에 버전을 새로 적었다 (node tools/version.mjs)', () => assert.equal(readFileSync(new URL('../staff/version.js', import.meta.url), 'utf8'), versionText(versionNow())));
