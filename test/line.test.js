import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineBook } from '../lib/line.js';
const box = () => { const x = { t: 0, talk: false, ends: 0 }; x.l = lineBook({ clock: () => x.t, busy: () => x.talk, onEnd: (w, next) => { if (!next) x.ends++; } }); return x; };
test('5초 조용하면 끝나고, 말하는 동안은 안 끝난다', () => { const x = box(); x.l.open({ who: 'a', name: '가람' }); x.t = 4900; assert.ok(x.l.on); x.talk = true; x.t = 20000; assert.ok(x.l.on); x.talk = false; x.t = 24900; assert.ok(x.l.on); x.t = 25000; assert.equal(x.l.on, null); assert.equal(x.ends, 1); });
test('이어진 동안 다른 근무자는 못 끼어들고 상황실만 된다', () => { const x = box(); x.l.open({ who: 'a', name: '가람' }); assert.equal(x.l.takes('b'), false); assert.equal(x.l.takes('tower'), true); assert.equal(x.l.takes('a'), true); x.l.open({ who: 'tower', name: '상황실' }); assert.equal(x.l.on.who, 'tower'); assert.equal(x.ends, 0); x.t = 6000; assert.equal(x.l.takes('b'), true); });
