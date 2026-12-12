import assert from 'node:assert/strict';
import test from 'node:test';
import {
  accessMessage,
  featureAccessMessage,
  isHousePolicyDenied,
  mergeHousePolicySnapshot,
  readHouseAccess,
  watchHouseAccess,
  type HouseAccessFeature,
  type HousePolicySnapshot,
} from '../src/services/houseAccess.ts';
import type { HouseAccessPolicy } from '../src/services/houseApi.ts';

const closed: HouseAccessPolicy = {
  memberLiveViewEnabled: false,
  memberHistoryEnabled: false,
  memberMediaEnabled: false,
  memberTeleopEnabled: false,
  memberMissionRunEnabled: false,
  memberRobotCommandEnabled: false,
  memberWorkflowManageEnabled: false,
};

const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

test('a member with no grants receives seven denial states without affecting the owner', () => {
  assert.deepEqual(readHouseAccess('MEMBER', closed), {
    live: 'denied',
    history: 'denied',
    media: 'denied',
    teleop: 'denied',
    missionRun: 'denied',
    robotCommand: 'denied',
    workflowManage: 'denied',
  });
  assert.deepEqual(readHouseAccess('OWNER', closed), {
    live: 'allowed',
    history: 'allowed',
    media: 'allowed',
    teleop: 'allowed',
    missionRun: 'allowed',
    robotCommand: 'allowed',
    workflowManage: 'allowed',
  });
});

test('each house permission enables only its own content', () => {
  assert.deepEqual(readHouseAccess('MEMBER', { ...closed, memberLiveViewEnabled: true }), {
    live: 'allowed',
    history: 'denied',
    media: 'denied',
    teleop: 'denied',
    missionRun: 'denied',
    robotCommand: 'denied',
    workflowManage: 'denied',
  });
  assert.deepEqual(readHouseAccess('MEMBER', { ...closed, memberHistoryEnabled: true }), {
    live: 'denied',
    history: 'allowed',
    media: 'denied',
    teleop: 'denied',
    missionRun: 'denied',
    robotCommand: 'denied',
    workflowManage: 'denied',
  });
  assert.deepEqual(readHouseAccess('MEMBER', { ...closed, memberMediaEnabled: true }), {
    live: 'denied',
    history: 'denied',
    media: 'allowed',
    teleop: 'denied',
    missionRun: 'denied',
    robotCommand: 'denied',
    workflowManage: 'denied',
  });
  assert.deepEqual(readHouseAccess('MEMBER', { ...closed, memberTeleopEnabled: true }), {
    live: 'denied',
    history: 'denied',
    media: 'denied',
    teleop: 'allowed',
    missionRun: 'denied',
    robotCommand: 'denied',
    workflowManage: 'denied',
  });
  assert.deepEqual(readHouseAccess('MEMBER', { ...closed, memberMissionRunEnabled: true }), {
    live: 'denied',
    history: 'denied',
    media: 'denied',
    teleop: 'denied',
    missionRun: 'allowed',
    robotCommand: 'denied',
    workflowManage: 'denied',
  });
  assert.deepEqual(readHouseAccess('MEMBER', { ...closed, memberRobotCommandEnabled: true }), {
    live: 'denied',
    history: 'denied',
    media: 'denied',
    teleop: 'denied',
    missionRun: 'denied',
    robotCommand: 'allowed',
    workflowManage: 'denied',
  });
  assert.deepEqual(readHouseAccess('MEMBER', { ...closed, memberWorkflowManageEnabled: true }), {
    live: 'denied',
    history: 'denied',
    media: 'denied',
    teleop: 'denied',
    missionRun: 'denied',
    robotCommand: 'denied',
    workflowManage: 'allowed',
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

test('a slow permission read can still grant camera access', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const observed: string[] = [];
  const stop = watchHouseAccess(
    () => new Promise((resolve) => {
      setTimeout(() => resolve({ ...closed, memberLiveViewEnabled: true }), 9_000);
    }),
    (next) => observed.push(readHouseAccess('MEMBER', next).live),
  );
  t.after(stop);

  t.mock.timers.tick(8_000);
  await settle();
  assert.deepEqual(observed, []);

  t.mock.timers.tick(1_000);
  await settle();
  assert.deepEqual(observed, ['allowed']);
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
  t.mock.timers.tick(19_999);
  await settle();
  assert.equal(requests[0].signal.aborted, false);
  assert.deepEqual(observed, []);

  t.mock.timers.tick(1);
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

test('featureAccessMessage names the exact permission setting and keeps states distinct', () => {
  const expectedViSetting: Record<HouseAccessFeature, string> = {
    live: 'Xem Trực Tiếp Camera Robot',
    recognitionHistory: 'Xem Lịch Sử Tuần Tra & Cảnh Báo',
    recognitionEvidence: 'Xem & Tải Thư Viện Ảnh / Video',
    missionHistory: 'Xem Lịch Sử Tuần Tra & Cảnh Báo',
    missionMedia: 'Xem & Tải Thư Viện Ảnh / Video',
    alertHistory: 'Xem Lịch Sử Tuần Tra & Cảnh Báo',
    alertEvidence: 'Xem & Tải Thư Viện Ảnh / Video',
    teleop: 'Lái Robot thủ công',
    missionRun: 'Chạy Nhiệm vụ & Gọi Robot',
    robotCommand: 'Ra lệnh cho Robot',
    workflowManage: 'Quản lý Quy trình & Lịch trình',
  };
  const expectedEnSetting: Record<HouseAccessFeature, string> = {
    live: 'Live Camera View',
    recognitionHistory: 'Mission History & Incident Alerts',
    recognitionEvidence: 'Media Captures & Downloads',
    missionHistory: 'Mission History & Incident Alerts',
    missionMedia: 'Media Captures & Downloads',
    alertHistory: 'Mission History & Incident Alerts',
    alertEvidence: 'Media Captures & Downloads',
    teleop: 'Manual Driving & E-Stop',
    missionRun: 'Run Missions & Direct Go-To',
    robotCommand: 'Voice & Assistant Commands',
    workflowManage: 'Workflow & Schedule Management',
  };

  for (const feature of Object.keys(expectedViSetting) as HouseAccessFeature[]) {
    for (const [vi, expected] of [[true, expectedViSetting[feature]], [false, expectedEnSetting[feature]]] as const) {
      const checking = featureAccessMessage(feature, 'checking', vi);
      const denied = featureAccessMessage(feature, 'denied', vi);
      const unavailable = featureAccessMessage(feature, 'unavailable', vi);

      assert.ok(denied.includes(expected), `${feature} (${vi ? 'vi' : 'en'}) should name ${expected}`);
      assert.notEqual(denied, accessMessage('denied', vi));
      assert.notEqual(denied, checking);
      assert.notEqual(denied, unavailable);
      assert.notEqual(checking, unavailable);
    }
  }
});

test('mergeHousePolicySnapshot preserves verified policy across transient poll failures and switches houses cleanly', () => {
  const verified: HouseAccessPolicy = {
    memberLiveViewEnabled: true,
    memberHistoryEnabled: true,
    memberMediaEnabled: false,
  };

  // Initial read failure records null (unavailable) when no verified policy exists yet.
  const initialFailure = mergeHousePolicySnapshot(undefined, 10, null);
  assert.deepEqual(initialFailure, { houseId: 10, policy: null });

  // Verified read updates snapshot.
  const loaded = mergeHousePolicySnapshot(initialFailure, 10, verified);
  assert.deepEqual(loaded, { houseId: 10, policy: verified });

  // Same booleans preserve referential identity.
  const sameValues = mergeHousePolicySnapshot(loaded, 10, { ...verified });
  assert.equal(sameValues, loaded);

  // Subsequent background poll timeout (null) preserves the verified policy for the same house.
  const transientFailure = mergeHousePolicySnapshot(loaded, 10, null);
  assert.equal(transientFailure, loaded);

  // Live revocation or grant updates immediately when a non-null policy arrives.
  const revoked: HouseAccessPolicy = {
    memberLiveViewEnabled: false,
    memberHistoryEnabled: true,
    memberMediaEnabled: true,
  };
  const updated = mergeHousePolicySnapshot(loaded, 10, revoked);
  assert.deepEqual(updated, { houseId: 10, policy: revoked });

  // Switching to another house does NOT reuse house 10's verified policy if house 20's initial fetch fails.
  const otherHouseFailure: HousePolicySnapshot = mergeHousePolicySnapshot(updated, 20, null);
  assert.deepEqual(otherHouseFailure, { houseId: 20, policy: null });

  // Granting or revoking a control permission (teleop / missionRun / robotCommand) triggers snapshot update.
  const teleopGranted = mergeHousePolicySnapshot(updated, 10, {
    ...revoked,
    memberTeleopEnabled: true,
  });
  assert.notEqual(teleopGranted, updated);
  assert.equal(teleopGranted.policy?.memberTeleopEnabled, true);
});
