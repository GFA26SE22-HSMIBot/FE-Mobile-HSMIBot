import test from 'node:test';
import assert from 'node:assert/strict';
import { canManageMission, cancellable, cancelOutcome, selectedWorkflow } from '../src/components/missions/missionGuards.ts';
import { sanitizeAlertMessage } from '../src/services/alertDisplay.ts';
import { readingState } from '../src/services/sensorFreshness.ts';
import { createRuntimeClient } from '../src/services/runtimeClient.ts';

const member = { accountId: 10, role: 'MEMBER', status: 'ACTIVE' };
const mission = { id: 4, houseId: 12, robotId: 8, requestedByAccountId: 10, status: 'RUNNING' };
test('House owners can cancel another person’s mission, inactive memberships cannot', () => {
  const owner = { ...member, accountId: 11, role: 'OWNER' };
  assert.ok(canManageMission(owner, false, mission));
  assert.equal(canManageMission({...owner, status:'REMOVED'}, true, mission), false);
});
test('Members need mission permission and ownership of the mission', () => {
  assert.ok(canManageMission(member, true, mission));
  assert.equal(canManageMission(member, false, mission), false);
  assert.equal(canManageMission({...member, accountId:11}, true, mission), false);
  assert.equal(canManageMission({...member, accountId:null}, true, {...mission, requestedByAccountId:null}), false);
});
test('No repeat cancellation while waiting or after a terminal state', () => {
  for (const status of ['CANCEL_REQUESTED','RECONCILING','COMPLETED','FAILED','CANCELLED','UNKNOWN'])
    assert.equal(cancellable({...mission, status}), false);
  for (const status of ['QUEUED','RUNNING','PAUSED']) assert.ok(cancellable({...mission, status}));
});
test('Cancellation is only confirmed for the expected mission, house and robot', () => {
  const done = {...mission,status:'CANCELLED'};
  assert.equal(cancelOutcome(mission, done), 'cancelled');
  assert.equal(cancelOutcome(mission, {...mission,status:'CANCEL_REQUESTED'}), 'pending');
  for (const reply of [null,mission,{...done,id:9},{...done,houseId:20},{...done,robotId:20}])
    assert.equal(cancelOutcome(mission, reply), 'unknown');
});
test('A failed cancellation rejects even when an error body contains a mission', async () => {
  const api = createRuntimeClient(async (path,init) => {
    assert.equal(path,'/api/missions/4/cancel');
    assert.equal(init?.method,'POST');
    return Response.json({data:{...mission,status:'CANCELLED'}},{status:503});
  });
  await assert.rejects(api.cancel(4), { status:503 });
});
test('Late or missing workflow details never replace the selected workflow', () => {
  const a = {workflowId:136}, b = {workflowId:133};
  assert.equal(selectedWorkflow(133, a), null);
  assert.equal(selectedWorkflow(133, null), null);
  assert.equal(selectedWorkflow(136, b), null);
  assert.equal(selectedWorkflow(133, b), b);
  assert.equal(selectedWorkflow(0, {workflowId:0}), null);
});
test('Offline and expired measurements never show as live', () => {
  const robot = {online:true,environment:{sampleAgeMs:2000}};
  assert.equal(readingState('LIVE', robot,1000,13999),'LIVE');
  assert.equal(readingState('LIVE', robot,1000,14000),'STALE');
  assert.equal(readingState('LIVE', {...robot,online:false},1000,1100),'STALE');
  assert.equal(readingState('UNAVAILABLE', robot,1000,1100),'UNAVAILABLE');
  assert.equal(readingState('LIVE',{online:true,environment:{receivedAt:new Date(1000).toISOString()}},20000,20000),'STALE');
});
test('Alert wording keeps the place name and removes technical labels', () => {
  const result = sanitizeAlertMessage({message:'Sensor MQ-2 HIGH tại Bếp nhà An'},true);
  assert.equal(result,'cảm biến khói cao tại Bếp nhà An');
  assert.doesNotMatch(sanitizeAlertMessage({type:'STRANGER',message:'Camera robot nhận diện khuôn mặt chưa có trong gallery. Khu vực robot ghi nhận: chưa xác định'}), /gallery|chưa xác định/);
});
