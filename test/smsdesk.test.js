import test from 'node:test';
import assert from 'node:assert/strict';
import { canSms, smsParts } from '../staff/smsdesk.js';
test('문자는 휴대폰에서만 연다', () => { assert.ok(canSms('Mozilla/5.0 (Linux; Android 14) Chrome', 5)); assert.ok(!canSms('Mozilla/5.0 (Windows NT 10.0) Chrome', 10)); });
test('문자 주소에서 번호와 글을 읽는다', () => assert.deepEqual(smsParts(`sms:01000000000?body=${encodeURIComponent('안녕 & 링크 https://a.b/?x=1#k')}`), { to: '01000000000', text: '안녕 & 링크 https://a.b/?x=1#k' }));
