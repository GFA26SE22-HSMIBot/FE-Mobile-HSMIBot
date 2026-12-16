import test from 'node:test';
import assert from 'node:assert/strict';
import { createRuntimeClient, routeRows, ruleText, RuntimeApiError } from '../src/services/runtimeClient.ts';
import type { RoutePlan } from '../src/services/runtimeClient.ts';

const target = (seq: number, workflowStepId: number, kind: string, key: string) => ({ seq, workflowStepId, kind, endpointKey: key, endpointName: key, x: seq, y: 0, policyIds: [] as string[], conditional: false });
const plan: RoutePlan = {
  schemaVersion: 1, planVersion: 1, mapId: 5, mapName: 'home', snapshotPolicy: 'FROZEN_AT_MISSION_START',
  policies: [{ policyId: 'zone-9', zoneKey: 'SLOW', zoneName: 'Slow', ruleType: 'SPEED_LIMIT', maxLinearVelocity: 0.15, maxAngularVelocity: 0.6, enforcement: 'ROBOT_SPEED_ZONE' }],
  steps: [
    { missionStepId: 10, workflowStepId: 1, name: 'Patrol A', action: 'PATROL_ZONE', zoneKey: 'A', returnToStart: false, targetSeqs: [1, 2], conditional: false },
    { missionStepId: 15, workflowStepId: 4, name: 'Wait', action: 'WAIT', zoneKey: null, returnToStart: null, targetSeqs: [], conditional: false },
    { missionStepId: 20, workflowStepId: 2, name: 'Patrol B', action: 'PATROL_ZONE', zoneKey: 'B', returnToStart: false, targetSeqs: [3], conditional: false },
    { missionStepId: 30, workflowStepId: 3, name: 'Dock', action: 'DOCK', zoneKey: null, returnToStart: null, targetSeqs: [4], conditional: false },
  ],
  targets: [target(1, 1, 'PATROL_ENDPOINT', 'A1'), target(2, 1, 'PATROL_ENDPOINT', 'A2'), target(3, 2, 'PATROL_ENDPOINT', 'B1'), target(4, 3, 'DOCK', 'DOCK1')],
  warnings: [],
};

test('route rows keep the Backend order across zones and only show progress the Backend reported', () => {
  const preview = routeRows(plan);
  assert.deepEqual(preview.map(r => r.name), ['Patrol A', 'Patrol B', 'Dock']);
  assert.deepEqual(preview.flatMap(r => r.targets.map(t => t.endpointKey)), ['A1', 'A2', 'B1', 'DOCK1']);
  assert.ok(preview.every(r => r.targets.every(t => t.status === 'PLANNED')));
  const rows = routeRows(plan, { currentTargetSeq: 2, steps: [{ workflowStepId: 1, status: 'RUNNING' }], targets: [{ seq: 1, status: 'REACHED', source: 'ORDER_INFERRED' }, { seq: 2, status: 'ACTIVE', source: 'TELEMETRY_PLAN_GOAL' }] });
  assert.equal(rows[0].reached, 1);
  assert.equal(rows[0].status, 'RUNNING');
  assert.deepEqual(rows[0].targets.map(t => t.status), ['REACHED', 'ACTIVE']);
  assert.equal(rows[1].targets[0].status, 'PLANNED');
  assert.equal(ruleText(plan.policies[0], true), 'Giới hạn ≤ 0.15 m/s, xoay ≤ 34°/giây');
});

test('route endpoints are read-only and Backend refusals keep their code and message', async () => {
  const calls: Array<{ path: string; init?: RequestInit }> = [];
  const api = createRuntimeClient(async (path, init) => {
    calls.push({ path, init });
    if (path.includes('route-preview')) return Response.json({ code: 'TARGET_IN_KEEP_OUT', message: "Điểm 'EP' nằm trong Zone cấm vào." }, { status: 409 });
    return Response.json({ data: { missionId: 7, missionStatus: 'RUNNING', plan, progress: null, live: null } });
  });
  const view = await api.routePlan(7);
  assert.equal(view.plan?.targets.length, 4);
  await assert.rejects(api.routePreview(3, 12), (e: RuntimeApiError) => e.code === 'TARGET_IN_KEEP_OUT' && e.message.includes('cấm vào'));
  assert.deepEqual(calls.map(c => c.path), ['/api/missions/7/route-plan', '/api/houses/3/workflows/12/route-preview']);
  assert.ok(calls.every(c => !c.init?.method));
});
