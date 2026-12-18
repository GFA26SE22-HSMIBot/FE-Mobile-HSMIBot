import assert from 'node:assert/strict';
import test from 'node:test';
import { replyLocale, replyVoicePlan } from '../src/components/assistant/replyVoicePlan.ts';

test('Android requests an alternate Vietnamese engine instead of reading with an English voice', () => {
  const installed = [{ identifier: 'en-us-local', language: 'en-US' }];
  for (const voices of [installed, []]) {
    assert.deepEqual(replyVoicePlan(voices, 'vi-VN', true), {
      engine: 'alternate', language: 'vi-VN',
    });
  }
  assert.equal(replyVoicePlan(installed, 'en-US', true).engine, 'default');
});

test('Android keeps the same local voice when the default engine supports Vietnamese', () => {
  const voices = [
    { identifier: 'vi-vn-network', language: 'vi-VN' },
    { identifier: 'vi-vn-b-local', language: 'vi' },
    { identifier: 'vi-vn-a-local', language: 'vi_VN' },
  ];
  const plan = replyVoicePlan(voices, 'vi-VN', true);
  assert.deepEqual(plan, { engine: 'default', language: 'vi', voice: 'vi-vn-a-local' });
  assert.deepEqual(replyVoicePlan([...voices].reverse(), 'vi-VN', true), plan);
});

test('non-Android devices can use the system voice even without a voice list', () => {
  assert.equal(replyVoicePlan([], 'vi-VN', false).engine, 'default');
  assert.equal(replyVoicePlan([], 'en-US', false).language, 'en-US');
});

test('reply language follows Vietnamese replies even when the interface is English', () => {
  assert.equal(replyLocale(false, 'Xin chào!'), 'vi-VN');
  assert.equal(replyLocale(false, 'Hello!'), 'en-US');
  assert.equal(replyLocale(true, 'OK'), 'vi-VN');
});
