import assert from 'node:assert/strict';
import test from 'node:test';
import { accessMessage, isHousePolicyDenied, readHouseAccess, watchHouseAccess } from '../src/services/houseAccess.ts';
import type { HouseAccessPolicy } from '../src/services/houseApi.ts';

const closed = {
  memberLiveViewEnabled: false,
  memberHistoryEnabled: false,
  memberMediaEnabled: false,
};

const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

test('a member with no grants receives three denial states without affecting the owner', () => {
  assert.deepEqual(readHouseAccess('MEMBER', closed), {
    live: 'denied', history: 'denied', media: 'denied',
  });
  assert.deepEqual(readHouseAccess('OWNER', closed), {
    live: 'allowed', history: 'allowed', media: 'allowed',
  });
});

test('each house permission enables only its own content', () => {
  assert.deepEqual(readHouseAccess('MEMBER', { ...closed, memberLiveViewEnabled: true }), {
    live: 'allowed', history: 'denied', media: 'denied',
  });
  assert.deepEqual(readHouseAccess('MEMBER', { ...closed, memberHistoryEnabled: true }), {
    live: 'denied', history: 'allowed', media: 'denied',
  });
  assert.deepEqual(readHouseAccess('MEMBER', { ...closed, memberMediaEnabled: true }), {
    live: 'denied', history: 'denied', media: 'allowed',
  });
});

test('loading and request failures stay distinct from an explicit denial', () => {
  assert.equal(readHouseAccess('MEMBER').history, 'checking');
  assert.equal(readHouseAccess('MEMBER', null).history, 'unavailable');
  assert.equal(accessMessage('denied', true), 'Bạn không có quyền truy cập vào chức năng này.');
  assert.notEqual(accessMessage('unavailable', true), accessMessage('denied', true));
  assert.equal(isHousePolicyDenied({ code: 'HOUSE_POLICY_DENIED' }), true);
  assert.equal(isHousePolicyDenied({ code: 'NETWORK_ERROR' }), false);
});

test('a live member view updates from allowed to denied without opening a new screen', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let policy = { ...closed, memberHistoryEnabled: true };
  let reads = 0;
  const observed: string[] = [];
  const stop = watchHouseAccess(async () => {
    reads++;
    return policy;
  }, (next) => observed.push(readHouseAccess('MEMBER', next).history));
  t.after(stop);

  await settle();
  assert.deepEqual(observed, ['allowed']);
  policy = closed;
  t.mock.timers.tick(4_999);
  assert.equal(reads, 1);
  t.mock.timers.tick(1);
  await settle();
  assert.deepEqual(observed, ['allowed', 'denied']);

  stop();
  t.mock.timers.tick(10_000);
  assert.equal(reads, 2);
});

test('a hanging permission read times out, retries and aborts when its house is left', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const requests: { signal: AbortSignal; resolve: (policy: HouseAccessPolicy) => void }[] = [];
  const observed: (HouseAccessPolicy | null)[] = [];
  const stop = watchHouseAccess(
    (signal) => new Promise((resolve) => requests.push({ signal, resolve })),
    (next) => observed.push(next),
  );
  t.after(stop);
  t.mock.timers.tick(8_000);
  await settle();
  assert.equal(requests[0].signal.aborted, true);
  assert.deepEqual(observed, [null]);

  t.mock.timers.tick(5_000);
  assert.equal(requests.length, 2);
  stop();
  assert.equal(requests[1].signal.aborted, true);
  requests[1].resolve(closed);
  await settle();
  assert.deepEqual(observed, [null]);
});
