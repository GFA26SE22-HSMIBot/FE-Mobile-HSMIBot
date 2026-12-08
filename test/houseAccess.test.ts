import assert from 'node:assert/strict';
import test from 'node:test';
import { accessMessage, isHousePolicyDenied, readHouseAccess } from '../src/services/houseAccess.ts';

const closed = {
  memberLiveViewEnabled: false,
  memberHistoryEnabled: false,
  memberMediaEnabled: false,
};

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
