import test from 'node:test';
import assert from 'node:assert/strict';
import type { HouseDetail, MemberPermissionView } from '../src/services/houseApi.ts';
import {
  canManagePermissions, countFlags, defaultFlags, defaultUpdate, memberFlags, memberUpdate,
  permissionKeys, preset, sameFlags,
} from '../src/services/memberPermissions.ts';

const house: HouseDetail = {
  house: {houseId: 7, houseName: 'Home', status: 'ACTIVE'},
  membership: {houseMemberId: 2, displayName: 'Homeowner', role: 'OWNER', status: 'ACTIVE'},
};
const member: MemberPermissionView = {
  houseMemberId: 9, displayName: 'Linh', role: 'MEMBER', customized: true,
  hasAccount: true, revision: 4, ...preset('view'),
};

test('only active homeowners may open permission management in their selected home', () => {
  assert.ok(canManagePermissions(house));
  assert.equal(canManagePermissions(null), false);
  for (const status of ['LEFT', 'REMOVED'] as const) {
    assert.equal(canManagePermissions({...house, membership: {...house.membership, status}}), false);
  }
  assert.equal(canManagePermissions({...house, membership: {...house.membership, role: 'MEMBER'}}), false);
});

test('quick choices match the seven web permission switches', () => {
  assert.deepEqual([countFlags(preset('none')), countFlags(preset('view')), countFlags(preset('control')), countFlags(preset('all'))], [0,3,6,7]);
  assert.equal(preset('view').missionRunEnabled, false);
  assert.equal(preset('control').workflowManageEnabled, false);
  assert.equal(preset('control').robotCommandEnabled, true);
});

test('save sends only permission flags and the original revision, never an owner or an incomplete draft', () => {
  const draft = memberFlags(member);
  assert.ok(sameFlags(draft, member));
  for (const key of permissionKeys) {
    const changed = {...draft, [key]: !draft[key]};
    assert.ok(!sameFlags(changed, member));
    assert.deepEqual(memberUpdate(member, changed), {...changed, revision:4});
  }
  assert.throws(() => memberUpdate({...member, role: 'OWNER'}, draft));
  assert.throws(() => memberUpdate({...member, revision: -1}, draft));
  assert.throws(() => memberFlags({...draft, historyEnabled: undefined} as unknown as typeof draft));
  assert.deepEqual(memberUpdate({...member, revision:0}, member), {...draft, revision:0});
});

test('house defaults support every permission independently and preserve the revision', () => {
  const defaults = {
    memberLiveViewEnabled:true, memberHistoryEnabled:true, memberMediaEnabled:true,
    memberTeleopEnabled:false, memberMissionRunEnabled:false, memberRobotCommandEnabled:false,
    memberWorkflowManageEnabled:false, revision:5,
  };
  assert.deepEqual(defaultFlags(defaults), preset('view'));
  for (let mask = 0; mask < 128; mask++) {
    const draft = preset('none');
    permissionKeys.forEach((key, i) => { draft[key] = Boolean(mask & (1 << i)); });
    const payload = defaultUpdate(defaults, draft);
    assert.equal(payload.revision, 5);
    assert.deepEqual(defaultFlags(payload), draft);
  }
  assert.deepEqual(defaultUpdate(defaults, preset('view')), defaults);
});
