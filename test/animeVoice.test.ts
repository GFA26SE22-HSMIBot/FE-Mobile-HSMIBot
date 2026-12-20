import assert from 'node:assert/strict';
import test from 'node:test';
import { parseVoiceSettings, preferenceKey, preset, styleIds, systemVoiceOptions } from '../src/components/assistant/voiceSettings.ts';
import { packPayload, spokenVietnamese } from '../src/components/assistant/vietnameseVoice.ts';

test('voice preferences isolate accounts, keep the old mute choice and restore the chosen voice', () => {
  assert.notEqual(preferenceKey(10), preferenceKey(11));
  assert.deepEqual(parseVoiceSettings(null, 'off'), preset('system', false));
  const config = { ...preset('sakura', false), pitch: 2, rate: 1.05 };
  assert.deepEqual(parseVoiceSettings(JSON.stringify(config), 'on'), config);
  assert.deepEqual(parseVoiceSettings('invalid', null), preset('system'));
  assert.deepEqual(parseVoiceSettings('{"style":"constructor"}', null), preset('system'));
});

test('settings validate playback ranges and turn semitones into phone pitch', () => {
  const value = parseVoiceSettings('{"style":"yuki","pitch":40,"rate":-1}', null);
  assert.equal(value.pitch, 4);
  assert.equal(value.rate, 0.7);
  assert.deepEqual(systemVoiceOptions(preset('system')), { rate: 1, pitch: 1 });
  assert.ok(systemVoiceOptions(preset('robot')).pitch < 1);
});

test('speech preparation keeps names and reads numbers, times and robot terms in Vietnamese', () => {
  assert.equal(spokenVietnamese('Robot ở phòng ngủ 2 lúc 10:45.'), 'rô bốt ở phòng ngủ hai lúc mười giờ bốn mươi lăm phút.');
  assert.equal(spokenVietnamese('Kiểm tra Sân Sau!'), 'Kiểm tra Sân Sau!');
  assert.deepEqual(packPayload('!?', preset('sakura')).chunks, []);
});

test('voice pack preserves Vietnamese tones and changes rhythm and pitch by character', () => {
  const question = 'Bạn muốn mình kiểm tra khu vực nào?';
  const voices = styleIds.map(id => packPayload(question, preset(id)));
  for (const voice of voices) {
    const [part] = voice.chunks;
    assert.equal(part.phoneme_ids.length, part.syl_pos.length);
    assert.deepEqual(part.tone_ids, voices[0].chunks[0].tone_ids);
    assert.equal(part.stress.length, 3 * part.phoneme_ids.length);
    assert.ok(part.stress.every(Number.isFinite));
    assert.ok(part.phoneme_ids.every(Number.isInteger));
  }
  const a = packPayload(question, preset('sakura'));
  const b = packPayload(question, preset('kaito'));
  assert.notEqual(a.voice_id, b.voice_id);
  assert.notDeepEqual(a.chunks[0].stress, b.chunks[0].stress);
  assert.notDeepEqual(a.chunks[0].stress, packPayload(question, preset('yuki')).chunks[0].stress);
});

test('long replies split into small parts to keep phone memory bounded', () => {
  const long = 'Mình đang kiểm tra phòng khách và phòng bếp '.repeat(30);
  const parts = packPayload(long, preset('sakura')).chunks;
  assert.ok(parts.length > 1);
  assert.ok(parts.every(chunk => chunk.phoneme_ids.length <= 320));
});
