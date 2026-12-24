import test from 'node:test';
import assert from 'node:assert/strict';
import { findVenues, splitHall, guessKind, VENUES } from '../lib/venues.js';
test('행사장 찾기', () => { const f = q => findVenues(q)[0]?.name; assert.equal(f('인천 유나이티드 프로 축구단'), '인천축구전용경기장'); assert.equal(f('킨텍스 1전시장 5홀'), '킨텍스 제1전시장'); assert.equal(f('킨텍스 2전시장'), '킨텍스 제2전시장'); assert.equal(f('코엑스 A홀'), '코엑스'); assert.equal(f('고척돔'), '고척스카이돔'); assert.match(f('이천 도자기 축제'), /이천/); assert.equal(f('없는곳이름'), undefined); assert.ok(VENUES.every(v => v.lat > 33 && v.lat < 39 && v.lng > 124 && v.lng < 132)); });
test('홀 이름과 종류', () => { assert.deepEqual(splitHall('킨텍스 1전시장 5홀'), { base: '킨텍스 1전시장', hall: '5홀' }); assert.equal(splitHall('여주 도자기 축제').hall, ''); assert.equal(splitHall('코엑스 B홀').hall, 'B홀'); assert.equal(guessKind('인천축구전용경기장'), 'soccer'); assert.equal(guessKind('대구iM뱅크파크', 'stadium'), 'soccer'); assert.equal(guessKind('사직야구장', 'stadium'), 'baseball'); assert.equal(guessKind('킨텍스 제1전시장'), 'hall'); });
