import assert from 'node:assert/strict';
import test from 'node:test';
import { palettes, readMode } from '../src/theme/palette.ts';

const { light, dark } = palettes;

test('appearance defaults to light and restores a saved choice', () => {
  for (const value of [null, '', 'light', 'invalid']) assert.equal(readMode(value), 'light');
  assert.equal(readMode('dark'), 'dark');
});

test('switching modes preserves original styles, layout, shadows and cached references', () => {
  const card = Object.freeze({
    backgroundColor: '#fff', borderTopColor: '#E2E8F0', color: '#0f172a',
    tintColor: '#2563EB', shadowColor: '#0F172A', width: '100%', borderWidth: 1,
  });
  const sheet = Object.freeze({ card });
  const alternate = dark.themed(sheet);
  assert.equal(alternate, dark.themed(sheet));
  assert.deepEqual(alternate.card, {
    ...card, backgroundColor: dark.surface('white'), borderTopColor: dark.edge('#E2E8F0'),
    color: dark.ink('#0F172A'), tintColor: dark.ink('#2563EB'),
  });
  assert.notEqual(alternate.card.backgroundColor, card.backgroundColor);
  assert.equal(light.themed(sheet), sheet);
  assert.equal(light.ink('#2563EB'), '#2563EB');
});

test('solid action buttons, media backgrounds and dimming overlays retain their colors', () => {
  const styles = {
    accept: { color: '#FFFFFF', backgroundColor: '#2563EB' },
    cancel: { color: 'white', backgroundColor: '#DC2626' },
    media: { backgroundColor: '#020617' },
    overlay: { backgroundColor: 'rgba(15, 23, 42, 0.5)' },
  };
  assert.deepEqual(dark.themed(styles), styles);
});

function luminance(hex: string) {
  const channels = [1, 3, 5].map(offset => {
    const c = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

test('dark mode keeps body, secondary and status text at least 4.5:1 above their backgrounds', () => {
  for (const [color, bg] of [
    ['#0F172A', '#FFFFFF'], ['#475569', '#F4F6F9'], ['#64748B', '#F1F5F9'],
    ['#94A3B8', '#F8FAFC'], ['#2563EB', '#EFF6FF'], ['#DC2626', '#FEF2F2'],
    ['#D97706', '#FFFBEB'], ['#059669', '#ECFDF5'], ['#7C3AED', '#F5F3FF'],
    ['#14532D', '#FFFFFF'], ['#166534', '#FFFFFF'],
  ]) {
    const ratio = (luminance(dark.ink(color)) + 0.05) / (luminance(dark.surface(bg)) + 0.05);
    assert.ok(ratio >= 4.5, `${color} on ${bg}: ${ratio}`);
  }
});
