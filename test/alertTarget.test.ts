import test from 'node:test';
import assert from 'node:assert/strict';
import { alertTarget, matchesAlert } from '../src/services/alertTarget.ts';

test('notification needs a scoped account, server, house and positive alert ID', () => {
  const target = { alertId: 7, accountId: 12, houseId: 9, server: 'https://example.test' };
  assert.deepEqual(alertTarget(target), target);
  for (const invalid of [undefined, {alertId: 7}, {...target, server: ''}, {...target, houseId: -1},
    {...target, alertId: '7'}, {...target, accountId: 0}]) assert.equal(alertTarget(invalid), null);
  assert.ok(matchesAlert(target, {id: 7}));
  assert.ok(!matchesAlert(target, {id: 8}));
  assert.ok(!matchesAlert(target, {id: 7, location: {houseId: 2}}));
});
