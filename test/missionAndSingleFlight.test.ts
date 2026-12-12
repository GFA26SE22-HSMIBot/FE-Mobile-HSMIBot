import test from 'node:test';
import assert from 'node:assert/strict';
import { singleFlight } from '../src/services/singleFlight.ts';
import { copy, formatMissionActor } from '../src/components/missions/missionCopy.ts';

test('singleFlight deduplicates concurrent calls and resets after completion', async () => {
  let runs = 0;
  const runOnce = singleFlight(async () => {
    runs += 1;
    await new Promise(r => setTimeout(r, 15));
    return `ok-${runs}`;
  });

  const [a, b, c] = await Promise.all([runOnce(), runOnce(), runOnce()]);

  assert.equal(runs, 1);
  assert.equal(a, 'ok-1');
  assert.equal(b, 'ok-1');
  assert.equal(c, 'ok-1');

  const next = await runOnce();
  assert.equal(runs, 2);
  assert.equal(next, 'ok-2');
});

test('missionCopy provides complete vi and en localization keys without missing labels', () => {
  const viKeys = Object.keys(copy.vi).sort();
  const enKeys = Object.keys(copy.en).sort();
  assert.deepEqual(viKeys, enKeys);
  assert.ok(viKeys.includes('create'));
  assert.ok(viKeys.includes('start'));
  assert.ok(viKeys.includes('cancel'));
  assert.ok(viKeys.includes('routeBlocked'));
});

test('formatMissionActor resolves member name cleanly and labels scheduled triggers', () => {
  assert.equal(formatMissionActor({ triggerType: 'MANUAL', requestedByName: '  Nguyễn Công Hậu  ' }, true), 'Nguyễn Công Hậu');
  assert.equal(formatMissionActor({ triggerType: 'SCHEDULE', requestedByName: 'Gia chủ' }, true), 'Lịch tự động');
  assert.equal(formatMissionActor({ triggerType: 'SCHEDULED', requestedByName: null }, false), 'Scheduled');
  assert.equal(formatMissionActor({ triggerType: 'MANUAL', requestedByName: '   ' }, true), null);
  assert.equal(formatMissionActor(null, true), null);
});
