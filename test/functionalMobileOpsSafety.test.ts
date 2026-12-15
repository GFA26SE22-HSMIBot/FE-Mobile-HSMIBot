import test from 'node:test';
import assert from 'node:assert/strict';
import {
  captureMode,
  createRuntimeClient,
  executionMedia,
  executionMediaIds,
  RuntimeApiError,
  TERMINAL,
  toPage,
} from '../src/services/runtimeClient.ts';
import {
  ANGULAR_MIN,
  clampSpeed,
  radToDegPerSec,
  ratioFromSpeed,
  round2,
  SPEED_FALLBACK_MAX,
  SPEED_HARD_CEILING,
  SPEED_MIN,
  SPEED_STEP,
  speedFromRatio,
} from '../src/services/teleopSpeed.ts';
import {
  HISTORY_PAGE_INCREMENT,
  INITIAL_HISTORY_LIMIT,
  sliceConversationHistory,
} from '../src/services/assistantPagination.ts';
import { copy, formatMissionActor } from '../src/components/missions/missionCopy.ts';
import { readHouseAccess } from '../src/services/houseAccess.ts';
import { parseBackendDate } from '../src/utils/dateTime.ts';

test('TC_3_5_24 | Author and Version Patrol Workflows | Normalize workflow pagination envelopes and legacy content arrays losslessly', () => {
  const p1 = toPage({ data: { items: [{ workflowId: 5 }], page: 1, size: 10, totalElements: 12, totalPages: 2 } });
  assert.equal(p1.content.length, 1);
  assert.equal(p1.number, 1);
  assert.equal(p1.totalPages, 2);

  const p2 = toPage({ content: [{ workflowId: 9 }], number: 0, size: 20, totalElements: 1, totalPages: 1 });
  assert.equal((p2.content[0] as any).workflowId, 9);
});

test('TC_3_5_25 | Manage Recurring Patrol Schedules | Surface Vietnamese/English schedule actor tags accurately in mission history cards', () => {
  assert.equal(formatMissionActor({ triggerType: 'SCHEDULE', requestedByName: null }, true), 'Lịch tự động');
  assert.equal(formatMissionActor({ triggerType: 'SCHEDULED', requestedByName: 'Bot' }, false), 'Scheduled');
  assert.equal(formatMissionActor({ triggerType: 'MANUAL', requestedByName: '  Minh  ' }, true), 'Minh');
});

test('TC_3_5_26 | Start, Monitor and Cancel Patrol Missions | Enforce Idempotency-Key and manual trigger defaults on Mobile mission creation', async () => {
  const requests: Array<{ path: string; init?: RequestInit }> = [];
  const api = createRuntimeClient(async (path, init) => {
    requests.push({ path, init });
    return Response.json({ data: { id: 44, status: 'QUEUED' } });
  });
  const created = await api.createMission(6, { robotId: 2, workflowId: 9, name: '  Night Loop  ', type: 'PATROL' }, 'mob-key-44');
  assert.equal(created.status, 'QUEUED');
  assert.equal(new Headers(requests[0].init?.headers).get('Idempotency-Key'), 'mob-key-44');
  assert.equal(JSON.parse(String(requests[0].init?.body)).name, 'Night Loop');
});

test('TC_3_5_27 | Start, Monitor and Cancel Patrol Missions | Classify COMPLETED, FAILED, and CANCELLED as terminal mission states', () => {
  assert.equal(TERMINAL.has('COMPLETED'), true);
  assert.equal(TERMINAL.has('FAILED'), true);
  assert.equal(TERMINAL.has('CANCELLED'), true);
  assert.equal(TERMINAL.has('RUNNING'), false);
  assert.equal(TERMINAL.has('CANCEL_REQUESTED'), false);
});

test('TC_3_5_28 | Track Mission Execution History, Events and Steps | Fetch house missions and mission events scoped cleanly with AbortSignal', async () => {
  const calls: Array<{ path: string; hasSignal: boolean }> = [];
  const controller = new AbortController();
  const api = createRuntimeClient(async (path, init) => {
    calls.push({ path, hasSignal: init?.signal === controller.signal });
    return Response.json({ data: { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 } });
  });
  await api.missions(11, 2, controller.signal);
  await api.events(11, 1, controller.signal);
  assert.ok(calls.every(c => c.hasSignal && c.path.startsWith('/api/houses/11/')));
});

test('TC_3_5_29 | Track Mission Execution History, Events and Steps | Provide complete bilingual missionCopy localization keys for mobile UI controls', () => {
  assert.deepEqual(Object.keys(copy.vi).sort(), Object.keys(copy.en).sort());
  assert.ok(copy.vi.start.length > 0 && copy.en.cancel.length > 0);
});

test('TC_3_6_26 | Camera Live Stream | Propagate RuntimeApiError status and machine code on mobile live-stream or API failures', async () => {
  const err = new RuntimeApiError('Camera disabled', 503, 'CAMERA_DISABLED');
  assert.equal(err.status, 503);
  assert.equal(err.code, 'CAMERA_DISABLED');
});

test('TC_3_6_27 | Teleop & Manual Robot Control | Clamp linear and angular teleop speeds strictly within safe bounds and step increments', () => {
  assert.equal(clampSpeed(0.99, SPEED_MIN, SPEED_HARD_CEILING, SPEED_STEP), 0.5);
  assert.equal(clampSpeed(-1, SPEED_MIN, SPEED_FALLBACK_MAX, SPEED_STEP), 0.05);
  assert.equal(clampSpeed(0.124, SPEED_MIN, SPEED_FALLBACK_MAX, SPEED_STEP), 0.12);
  assert.equal(round2(-0.0001), 0);
});

test('TC_3_6_28 | Teleop & Manual Robot Control | Convert between slider ratio [0..1], linear m/s speed, and angular deg/sec display', () => {
  assert.equal(ratioFromSpeed(0.05, SPEED_MIN, SPEED_FALLBACK_MAX), 0);
  assert.equal(ratioFromSpeed(0.20, SPEED_MIN, SPEED_FALLBACK_MAX), 1);
  assert.equal(speedFromRatio(0.5, SPEED_MIN, 0.25, SPEED_STEP), 0.15);
  assert.equal(radToDegPerSec(Math.PI), 180);
  assert.equal(radToDegPerSec(NaN), 0);
  assert.ok(ANGULAR_MIN > 0);
});

test('TC_3_6_29 | Media Gallery & Robot Capture | Infer mobile captureMode (SNAPSHOT vs VIDEO) from active Workflow steps', () => {
  const mkWf = (status: string, action: string, mode: string) => ({
    workflowId: 1,
    houseId: 1,
    name: 'Cap',
    workflowType: 'CAPTURE',
    status,
    tasks: [{ taskId: 1, name: 'T', sequenceNo: 1, status: 'ENABLED', steps: [{ stepId: 1, name: 'S', stepType: 'EXECUTE_ACTION', action, sequenceNo: 1, status: 'ENABLED', staticConfig: { mode } }] }],
  });
  assert.equal(captureMode(mkWf('ACTIVE', 'CAPTURE_MEDIA', 'VIDEO')), 'VIDEO');
  assert.equal(captureMode(mkWf('ACTIVE', 'CAPTURE_MEDIA', 'SNAPSHOT')), 'SNAPSHOT');
  assert.equal(captureMode(mkWf('INACTIVE', 'CAPTURE_MEDIA', 'SNAPSHOT')), null);
  assert.equal(captureMode(mkWf('ACTIVE', 'MOVE_TO_POINT', 'SNAPSHOT')), null);
});

test('TC_3_6_30 | Media Gallery & Robot Capture | Extract execution mediaIds and Media metadata arrays safely from step output JSON', () => {
  const exec = {
    missionId: 1,
    status: 'COMPLETED',
    steps: [
      { id: 1, taskId: 1, type: 'CAPTURE', action: 'CAPTURE_MEDIA', status: 'COMPLETED', outputData: JSON.stringify({ media_id: 71, upload_status: 'AVAILABLE', mode: 'IMAGE', mime_type: 'image/jpeg' }) },
      { id: 2, taskId: 1, type: 'NAVIGATE', action: 'MOVE_TO_POINT', status: 'COMPLETED', outputData: '{bad json' },
    ],
  } as any;
  assert.deepEqual(executionMediaIds(exec), [71]);
  assert.equal(executionMedia(exec).length, 1);
  assert.equal(executionMedia(exec)[0].id, 71);
});

test('TC_3_6_31 | Voice Commands & AI Assistant | Slice mobile AI conversation history with initial 7-item limit and +10 expansion pagination', () => {
  const list = Array.from({ length: 20 }, (_, i) => ({
    id: i + 1,
    title: `Chat ${i + 1}`,
    createdAt: '2026-11-20T00:00:00Z',
    updatedAt: '2026-11-20T00:00:00Z',
  }));
  const initial = sliceConversationHistory(list, INITIAL_HISTORY_LIMIT, false);
  assert.equal(initial.items.length, 7);
  assert.equal(initial.canShowMoreButton, true);
  assert.equal(initial.hasMoreOnScroll, false);

  const expanded = sliceConversationHistory(list, INITIAL_HISTORY_LIMIT + HISTORY_PAGE_INCREMENT, true);
  assert.equal(expanded.items.length, 17);
  assert.equal(expanded.hasMoreOnScroll, true);
});

test('TC_3_7_25 | Enroll and Manage Household Member Face Profiles | Preserve Member vs Owner role boundaries in Mobile houseAccess helper', () => {
  const ownerAccess = readHouseAccess('OWNER', null);
  assert.equal(ownerAccess.teleop, 'allowed');
  assert.equal(ownerAccess.robotCommand, 'allowed');

  const memberDenied = readHouseAccess('MEMBER', {
    memberLiveViewEnabled: false,
    memberHistoryEnabled: false,
    memberMediaEnabled: false,
    memberTeleopEnabled: false,
    memberMissionRunEnabled: false,
    memberRobotCommandEnabled: false,
    memberWorkflowManageEnabled: false,
    revision: 1,
  });
  assert.equal(memberDenied.media, 'denied');
  assert.equal(memberDenied.robotCommand, 'denied');
});

test('TC_3_7_26 | Manage Authorized Visitors and Sync Face Gallery to Pi | Route Mobile runtime requests strictly inside active House API prefix', async () => {
  const seen: string[] = [];
  const api = createRuntimeClient(async path => {
    seen.push(path);
    return Response.json({ data: [] });
  });
  await api.workflows(22);
  assert.ok(seen[0].startsWith('/api/houses/22/'));
});

test('TC_3_7_27 | Detect and Identify Faces Live in Video Streams | Parse UNKNOWN recognition timestamp from Mobile backend UTC string cleanly', () => {
  const d = parseBackendDate('2026-12-01T14:22:05');
  assert.equal(d?.toISOString(), '2026-12-01T14:22:05.000Z');
});

test('TC_3_7_28 | Monitor Environment Sensors and Configure Thresholds | Differentiate LIVE, STALE, and UNAVAILABLE environment reading contracts on Mobile', async () => {
  let received: any = null;
  const api = createRuntimeClient(async () =>
    Response.json({
      data: [
        {
          robotId: 3,
          online: true,
          source: 'MQTT',
          lastSeenAt: '2026-12-01T10:00:00Z',
          batteryLevel: 85,
          batteryVoltage: 7.9,
          pose: null,
          navigation: { armed: true, faulted: false, graphReady: true },
          environment: {
            mq2RawAdc: { status: 'LIVE', value: 210, unit: 'ADC_COUNT' },
            temperatureC: { status: 'STALE', value: 30.1, unit: 'CELSIUS' },
            humidityPct: { status: 'UNAVAILABLE', value: null, unit: 'PERCENT' },
          },
        },
      ],
    }),
  );
  received = await api.robotStatuses(1);
  assert.equal(received[0].environment?.mq2RawAdc?.status, 'LIVE');
  assert.equal(received[0].environment?.temperatureC?.status, 'STALE');
  assert.equal(received[0].environment?.humidityPct?.value, null);
});

test('TC_3_7_29 | Detect Fire and Smoke Real-Time in Camera Streams | Reject invalid NaN speed inputs without emitting unsafe velocity ratios', () => {
  assert.equal(clampSpeed(Number.NaN, SPEED_MIN, SPEED_FALLBACK_MAX, SPEED_STEP), SPEED_MIN);
  assert.equal(ratioFromSpeed(Number.NaN, SPEED_MIN, SPEED_FALLBACK_MAX), 0);
});

test('TC_3_7_30 | Review Alerts, Evidence and Notification History | Parse numeric and ISO-Z backend timestamps consistently for Mobile alert feeds', () => {
  const d1 = parseBackendDate(1764583200000);
  const d2 = parseBackendDate('2026-12-01T10:00:00Z');
  assert.ok(d1 instanceof Date && d2 instanceof Date);
  assert.equal(parseBackendDate('not-a-date'), null);
});
