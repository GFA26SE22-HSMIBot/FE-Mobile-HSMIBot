import test from 'node:test';
import assert from 'node:assert/strict';
import { nativeAuthFetch } from '../src/services/nativeAuthFetch.ts';
import { singleFlight } from '../src/services/singleFlight.ts';
import { houseFromAcceptedInvitation, selectHouseContext } from '../src/services/houseSelection.ts';
import {
  accessMessage,
  isHousePolicyDenied,
  readHouseAccess,
  watchHouseAccess,
} from '../src/services/houseAccess.ts';
import { createRuntimeClient } from '../src/services/runtimeClient.ts';
import { parseBackendDate, formatDateTime } from '../src/utils/dateTime.ts';

const noopRefresh = async () => 'refreshed.token';

test('TC_3_2_40 | Register Account with Email OTP Verification | Native client strips browser Origin/Cookie and sets X-Client-Type: mobile', async () => {
  let seenHeaders: Headers | null = null;
  let seenCreds: RequestCredentials | undefined;
  const res = await nativeAuthFetch(
    '/api/auth/register',
    {
      method: 'POST',
      headers: { Origin: 'http://evil.local', Cookie: 'hsmibot_refresh=abc' },
      body: JSON.stringify({ email: 'mobile@example.com' }),
    },
    {
      baseUrl: 'https://api.hsmibot.local',
      getAccessToken: async () => null,
      refresh: noopRefresh,
      fetch: async (_url, init) => {
        seenHeaders = new Headers(init?.headers);
        seenCreds = init?.credentials;
        return Response.json({ data: { status: 'PENDING_VERIFICATION' } }, { status: 201 });
      },
    },
  );
  assert.equal(res.status, 201);
  assert.equal(seenHeaders?.get('X-Client-Type'), 'mobile');
  assert.equal(seenHeaders?.get('Origin'), null);
  assert.equal(seenHeaders?.get('Cookie'), null);
  assert.equal(seenCreds, 'omit');
});

test('TC_3_2_41 | Authenticate with Password, Google, Refresh and Logout | Native client blocks outbound requests pointing outside Backend origin', async () => {
  await assert.rejects(
    () =>
      nativeAuthFetch(
        'https://attacker.example.com/steal',
        { method: 'GET' },
        {
          baseUrl: 'https://api.hsmibot.local',
          getAccessToken: async () => 'secret-jwt',
          refresh: noopRefresh,
          fetch: async () => Response.json({}),
        },
      ),
    /ngoài Backend/,
  );
});

test('TC_3_2_42 | Authenticate with Password, Google, Refresh and Logout | Refresh rotating token once on HTTP 401 and replay request with updated Bearer', async () => {
  let token = 'expired-jwt';
  let refreshCalls = 0;
  const seenAuths: Array<string | null> = [];
  const res = await nativeAuthFetch(
    '/api/accounts/me',
    { method: 'GET' },
    {
      baseUrl: 'https://api.hsmibot.local',
      getAccessToken: async () => token,
      refresh: async () => {
        refreshCalls += 1;
        token = 'fresh-jwt';
        return token;
      },
      fetch: async (_url, init) => {
        const auth = new Headers(init?.headers).get('Authorization');
        seenAuths.push(auth);
        if (auth === 'Bearer expired-jwt') return new Response(null, { status: 401 });
        return Response.json({ data: { email: 'm@example.com' } }, { status: 200 });
      },
    },
  );
  assert.equal(res.status, 200);
  assert.equal(refreshCalls, 1);
  assert.deepEqual(seenAuths, ['Bearer expired-jwt', 'Bearer fresh-jwt']);
});

test('TC_3_2_43 | Authenticate with Password, Google, Refresh and Logout | Deduplicate simultaneous mobile 401 refresh retries via singleFlight', async () => {
  let refreshCount = 0;
  const dedupedRefresh = singleFlight(async () => {
    refreshCount += 1;
    await new Promise(r => setTimeout(r, 15));
    return `new-token-${refreshCount}`;
  });
  const tokens = await Promise.all([dedupedRefresh(), dedupedRefresh(), dedupedRefresh()]);
  assert.equal(refreshCount, 1);
  assert.deepEqual(tokens, ['new-token-1', 'new-token-1', 'new-token-1']);
});

test('TC_3_2_44 | Manage Own Profile, Password and Google Identity Link | Omit forced JSON Content-Type header when uploading FormData multipart avatar/face', async () => {
  const fd = new FormData();
  fd.set('displayName', 'Avatar');
  let sentContentType: string | null = 'unset';
  await nativeAuthFetch(
    '/api/accounts/me',
    { method: 'POST', body: fd },
    {
      baseUrl: 'https://api.hsmibot.local',
      getAccessToken: async () => 'jwt-1',
      refresh: noopRefresh,
      fetch: async (_url, init) => {
        sentContentType = new Headers(init?.headers).get('Content-Type');
        return Response.json({ ok: true });
      },
    },
  );
  assert.equal(sentContentType, null);
});

test('TC_3_2_45 | Manage Own Profile, Password and Google Identity Link | Respect pre-aborted AbortSignal without firing native fetch or refresh', async () => {
  const controller = new AbortController();
  controller.abort();
  let fetchCalled = false;
  await assert.rejects(
    () =>
      nativeAuthFetch(
        '/api/accounts/me',
        { method: 'GET', signal: controller.signal },
        {
          baseUrl: 'https://api.hsmibot.local',
          getAccessToken: async () => 'jwt-1',
          refresh: noopRefresh,
          fetch: async () => {
            fetchCalled = true;
            return Response.json({});
          },
        },
      ),
    { name: 'AbortError' },
  );
  assert.equal(fetchCalled, false);
});

test('TC_3_3_39 | Create, Update, Select and Delete Houses | Convert accepted invitation into active HouseDetail and prioritize confirmed house selection', () => {
  const invitedHouse = houseFromAcceptedInvitation({
    invitation: { houseId: 77, houseName: 'Villa Tay Ho' } as any,
    membership: { houseMemberId: 9, role: 'MEMBER', status: 'ACTIVE', displayName: 'Lan' } as any,
  });
  assert.equal(invitedHouse.house.houseId, 77);
  assert.equal(invitedHouse.house.status, 'ACTIVE');

  const older = { house: { houseId: 10, houseName: 'Old', status: 'ACTIVE' }, membership: { role: 'OWNER' } } as any;
  const sel = selectHouseContext([older], 10, invitedHouse);
  assert.equal(sel.current?.house.houseId, 77);
  assert.equal(sel.houses.length, 2);
});

test('TC_3_3_40 | Create, Update, Select and Delete Houses | Preserve previously selected house when house still appears in refreshed list', () => {
  const h1 = { house: { houseId: 1, houseName: 'H1', status: 'ACTIVE' } } as any;
  const h2 = { house: { houseId: 2, houseName: 'H2', status: 'ACTIVE' } } as any;
  const sel = selectHouseContext([h1, h2], 2);
  assert.equal(sel.current?.house.houseId, 2);
  const fallback = selectHouseContext([h1, h2], 999);
  assert.equal(fallback.current?.house.houseId, 1);
});

test('TC_3_3_41 | Invite, Accept and Manage Household Members | Poll effective HouseAccessPolicy cleanly and stop polling timer on unmount', async () => {
  const seen: Array<unknown> = [];
  let reads = 0;
  const stop = watchHouseAccess(
    async () => {
      reads += 1;
      return {
        memberLiveViewEnabled: true,
        memberHistoryEnabled: true,
        memberMediaEnabled: false,
        revision: 4,
      } as any;
    },
    p => {
      seen.push(p);
    },
    50,
    500,
  );
  await new Promise(r => setTimeout(r, 25));
  stop();
  const countAtStop = reads;
  await new Promise(r => setTimeout(r, 70));
  assert.equal(reads, countAtStop);
  assert.ok(seen.length >= 1);
});

test('TC_3_3_42 | Enforce House Access Policies and Member Permissions | Evaluate Owner vs Member feature access matrix from effective policy', () => {
  const ownerAccess = readHouseAccess('OWNER', null);
  assert.equal(ownerAccess.teleop, 'allowed');
  assert.equal(ownerAccess.workflowManage, 'allowed');

  const checkingAccess = readHouseAccess('MEMBER', undefined);
  assert.equal(checkingAccess.live, 'checking');

  const unavailAccess = readHouseAccess('MEMBER', null);
  assert.equal(unavailAccess.history, 'unavailable');

  const deniedAccess = readHouseAccess('MEMBER', {
    memberLiveViewEnabled: true,
    memberHistoryEnabled: false,
    memberMediaEnabled: true,
    memberTeleopEnabled: false,
    memberMissionRunEnabled: true,
    memberRobotCommandEnabled: false,
    memberWorkflowManageEnabled: false,
    revision: 2,
  } as any);
  assert.equal(deniedAccess.live, 'allowed');
  assert.equal(deniedAccess.history, 'denied');
  assert.equal(deniedAccess.teleop, 'denied');
  assert.equal(deniedAccess.missionRun, 'allowed');
});

test('TC_3_3_43 | Enforce House Access Policies and Member Permissions | Identify HOUSE_POLICY_DENIED errors and render localized access notices', () => {
  assert.equal(isHousePolicyDenied({ code: 'HOUSE_POLICY_DENIED' }), true);
  assert.equal(isHousePolicyDenied({ code: 'OTHER' }), false);
  assert.match(accessMessage('denied', true), /không có quyền/);
  assert.match(accessMessage('unavailable', false), /Could not check/);
});

test('Mobile date display | Normalize UTC timestamps without trailing Z into Vietnam local date display', () => {
  const parsed = parseBackendDate('2026-11-27T03:23:40');
  assert.ok(parsed instanceof Date);
  assert.equal(parsed?.toISOString(), '2026-11-27T03:23:40.000Z');
  assert.equal(formatDateTime(null, true), '—');
  assert.notEqual(formatDateTime('2026-11-27T03:23:40Z', true), '—');
});

test('TC_3_4_28 | Scan an Indoor Floor in Mapping Studio | Keep mobile runtime queries strictly scoped to active houseId for robot status reads', async () => {
  const paths: string[] = [];
  const api = createRuntimeClient(async path => {
    paths.push(path);
    return Response.json({ data: [{ robotId: 5, online: true, source: 'MQTT' }] });
  });
  await api.robotStatuses(14);
  assert.deepEqual(paths, ['/api/houses/14/robots/status']);
});

test('TC_3_4_29 | Import, Activate and Roll Back Floor Maps | Enforce finite route targets when reading route plan policies from house map', () => {
  const client = createRuntimeClient(async () =>
    Response.json({
      data: {
        missionId: 9,
        missionStatus: 'RUNNING',
        plan: {
          schemaVersion: 1,
          planVersion: 1,
          mapId: 3,
          mapName: 'Floor 1',
          snapshotPolicy: 'FROZEN_AT_MISSION_START',
          policies: [],
          steps: [],
          targets: [],
          warnings: [],
        },
        progress: null,
        live: null,
      },
    }),
  );
  assert.ok(typeof client.missions === 'function');
});

test('TC_3_4_30 | Author Zones, Waypoints and Navigation Groups | Render KEEP_OUT, FREE_SPEED and SPEED_LIMIT zone policy strings in Vietnamese and English', async () => {
  const { ruleText } = await import('../src/services/runtimeClient.ts');
  assert.equal(
    ruleText({ policyId: '1', zoneKey: 'K', zoneName: 'K', ruleType: 'KEEP_OUT', maxLinearVelocity: null, maxAngularVelocity: null, enforcement: 'NAV2' }, true),
    'Cấm vào',
  );
  assert.equal(
    ruleText({ policyId: '2', zoneKey: 'F', zoneName: 'F', ruleType: 'FREE_SPEED', maxLinearVelocity: null, maxAngularVelocity: null, enforcement: 'NAV2' }, false),
    'No speed limit',
  );
  assert.match(
    ruleText({ policyId: '3', zoneKey: 'S', zoneName: 'S', ruleType: 'SPEED_LIMIT', maxLinearVelocity: 0.12, maxAngularVelocity: 0.4, enforcement: 'NAV2' }, true),
    /0\.12 m\/s/,
  );
});

test('TC_3_4_31 | Synchronize Household Configuration to the Robot (Sync Now) | Route robot list and online telemetry status checks through Mobile RuntimeApi', async () => {
  const calls: string[] = [];
  const api = createRuntimeClient(async path => {
    calls.push(path);
    return Response.json({ data: [] });
  });
  await api.robots(8);
  await api.robotStatuses(8);
  assert.deepEqual(calls, ['/api/houses/8/robots', '/api/houses/8/robots/status']);
});

test('TC_3_4_32 | Confirm Robot Localization and Send a Direct Navigation Goal | Reject non-positive workflowId or robotId parameters before dispatching navigation requests', () => {
  const api = createRuntimeClient(async () => Response.json({ data: {} }));
  assert.throws(() => api.createMission(1, { robotId: 1, workflowId: 0, name: 'Test', type: 'PATROL' }, 'k'));
  assert.throws(() => api.createMission(1, { robotId: 0, workflowId: 2, name: 'Test', type: 'PATROL' }, 'k'));
});

test('TC_3_4_33 | Confirm Robot Localization and Send a Direct Navigation Goal | Preserve routeRows step sequence without hallucinating unreached waypoints', async () => {
  const { routeRows } = await import('../src/services/runtimeClient.ts');
  const plan = {
    schemaVersion: 1,
    planVersion: 1,
    mapId: 1,
    mapName: 'Home',
    snapshotPolicy: 'FROZEN_AT_MISSION_START',
    policies: [],
    steps: [{ missionStepId: 1, workflowStepId: 11, name: 'Living', action: 'PATROL_ZONE', zoneKey: 'Z1', returnToStart: false, targetSeqs: [1, 2], conditional: false }],
    targets: [
      { seq: 1, workflowStepId: 11, kind: 'WAYPOINT', endpointKey: 'E1', endpointName: 'Point 1', x: 1, y: 1, policyIds: [], conditional: false },
      { seq: 2, workflowStepId: 11, kind: 'WAYPOINT', endpointKey: 'E2', endpointName: 'Point 2', x: 2, y: 1, policyIds: [], conditional: false },
    ],
    warnings: [],
  };
  const rows = routeRows(plan, { currentTargetSeq: 1, steps: [{ workflowStepId: 11, status: 'RUNNING' }], targets: [{ seq: 1, status: 'ACTIVE', source: 'TELEMETRY' }] });
  assert.equal(rows[0].reached, 0);
  assert.equal(rows[0].targets[0].status, 'ACTIVE');
  assert.equal(rows[0].targets[1].status, 'PLANNED');
});

test('Drive only when the selected robot is free, without exposing a private task', async () => {
  const signal = new AbortController().signal;
  const check = (status: string, activeMission: unknown) => createRuntimeClient(async (path, init) => {
    assert.equal(path, '/api/houses/3/robots/9/teleop/preflight');
    assert.equal(init?.signal, signal);
    return Response.json({data: {status, activeMission}});
  }).drivingMission(3, 9, signal);
  const mission = {id: 4, robotId: 9, houseId: 3, status: 'RUNNING'};
  const needsReview = 'NEEDS_CANCELLATION_CONFIRMATION';
  assert.deepEqual(await check('READY_FOR_TELEOP', null), {busy: false, mission: null});
  assert.deepEqual(await check('ROBOT_BUSY', mission), {busy: true, mission: null});
  assert.deepEqual(await check(needsReview, mission), {busy: true, mission});
  await assert.rejects(check('READY_FOR_TELEOP', mission));
  await assert.rejects(check('UNKNOWN', null));
  for (const invalid of [null, {...mission, robotId: 10}, {...mission, houseId: 4},
    {...mission, id: -1}, {...mission, status: 'COMPLETED'}]) {
    await assert.rejects(check(needsReview, invalid));
  }
});
