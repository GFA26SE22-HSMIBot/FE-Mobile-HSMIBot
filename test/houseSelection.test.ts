import assert from 'node:assert/strict';
import test from 'node:test';
import type { AcceptedHouseInvitation, HouseDetail } from '../src/services/houseApi.ts';
import { houseFromAcceptedInvitation, selectHouseContext } from '../src/services/houseSelection.ts';

const ownedHouse: HouseDetail = {
  house: { houseId: 14, houseName: 'My house', status: 'ACTIVE' },
  membership: { houseMemberId: 20, displayName: 'Alex', role: 'OWNER', status: 'ACTIVE' },
};

const accepted: AcceptedHouseInvitation = {
  invitation: {
    invitationId: 32,
    houseId: 7,
    houseName: 'Family house',
    invitedEmail: 'alex@example.com',
    status: 'ACCEPTED',
    expiresAt: '2026-12-10T00:00:00Z',
  },
  membership: { houseMemberId: 41, displayName: 'Alex', role: 'MEMBER', status: 'ACTIVE' },
};

test('acceptance opens the joined house as a member while the old owned house remains available', () => {
  const joined = houseFromAcceptedInvitation(accepted);
  const result = selectHouseContext([ownedHouse], ownedHouse.house.houseId, joined);

  assert.equal(result.current?.house.houseId, accepted.invitation.houseId);
  assert.equal(result.current?.membership, accepted.membership);
  assert.equal(result.current?.membership.role, 'MEMBER');
  assert.deepEqual(result.houses, [joined, ownedHouse]);
});

test('a refreshed list fills in the joined house details without restoring the old selection', () => {
  const joined = houseFromAcceptedInvitation(accepted);
  const refreshed = { ...joined, house: { ...joined.house, address: 'Family house address' } };
  const houses = [ownedHouse, refreshed];
  const result = selectHouseContext(houses, ownedHouse.house.houseId, joined);

  assert.equal(result.current, refreshed);
  assert.deepEqual(result.houses, houses);
});

test('reopening restores the chosen member house and falls back when it is no longer accessible', () => {
  const joined = houseFromAcceptedInvitation(accepted);
  const chosenHouseId = joined.house.houseId;

  assert.equal(selectHouseContext([ownedHouse, joined], chosenHouseId).current, joined);
  assert.equal(selectHouseContext([ownedHouse], chosenHouseId).current, ownedHouse);
  assert.equal(selectHouseContext([], chosenHouseId).current, null);
});
