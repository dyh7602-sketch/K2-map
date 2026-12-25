import test from 'node:test'; import assert from 'node:assert/strict'; import { speedo } from '../lib/speed.js';
const P = (m, x = {}) => ({ lat: 37 + m / 111195, lng: 127, accuracy: 8, ...x });
test('시속 20km부터 보이고 17km 아래에서 사라진다', () => { const s = speedo(); s.fix(P(0, { speed: 15 / 3.6 }), 0); assert.equal(s.now(0), null); s.fix(P(9, { speed: 60 / 3.6 }), 10000); assert.equal(s.now(10000), 60); for (let i = 1; i < 9; i++) s.fix(P(9 + i, { speed: 18 / 3.6 }), 10000 + i * 1000); assert.equal(s.now(18000), 18); s.fix(P(20, { speed: 0 }), 19000); assert.equal(s.now(19000), null); });
test('휴대폰이 빠르기를 안 알려 주면 옮긴 거리로', () => { const s = speedo(); for (let i = 0; i < 6; i++) s.fix(P(i * 40, { speed: null }), i * 2000); assert.equal(s.now(10000), 72); });
test('소식이 끊기면 감춘다', () => { const s = speedo(); s.fix(P(0, { speed: 20 }), 0); assert.equal(s.now(1000), 72); assert.equal(s.now(9000), null); });
