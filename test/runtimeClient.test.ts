import test from 'node:test';
import assert from 'node:assert/strict';
import { captureMode, createRuntimeClient, gasPpmReading, executionMediaIds, executionMedia, RuntimeApiError, TERMINAL, toPage } from '../src/services/runtimeClient.ts';
import type { Workflow, Execution } from '../src/services/runtimeClient.ts';

test('normalizes Workflow envelopes/items and raw Mission pages without losing pagination', () => {
  assert.deepEqual(toPage({data:{items:[{id:1}],page:2,size:30,totalElements:75,totalPages:3}}),{content:[{id:1}],number:2,size:30,totalElements:75,totalPages:3});
  assert.deepEqual(toPage({content:[{id:2}],number:1,size:20,totalElements:22,totalPages:2}).content,[{id:2}]);
});
test('read operations never dispatch, and all routes stay scoped to their House', async () => {
  const calls:Array<{path:string;init?:RequestInit}>=[];
  const api=createRuntimeClient(async(path,init)=>{calls.push({path,init});return Response.json({data:[]});});
  const signal=new AbortController().signal;
  await api.workflows(3,0,signal);await api.robots(3,signal);await api.robotStatuses(3,signal);await api.missions(3,1,signal);await api.events(3,0,signal);
  assert.ok(calls.every(c=>c.path.startsWith('/api/houses/3/')));
  assert.ok(calls.every(c=>!c.init?.method || c.init.method==='GET'));
  assert.ok(calls.every(c=>c.init?.signal===signal));
});
test('create is idempotent per intent, uses workflowId, and does not start the Robot automatically', async () => {
  const calls:Array<{path:string;init?:RequestInit}>=[];
  const api=createRuntimeClient(async(path,init)=>{calls.push({path,init});return Response.json({data:{id:7,status:'QUEUED'}});});
  const mission=await api.createMission(3,{robotId:9,workflowId:12,name:' Patrol ',type:'PATROL'},'mobile-intent-1');
  assert.equal(mission.status,'QUEUED');assert.equal(calls.length,1);
  assert.equal(calls[0].path,'/api/houses/3/missions');
  assert.equal(new Headers(calls[0].init?.headers).get('Idempotency-Key'),'mobile-intent-1');
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)),{robotId:9,workflowId:12,name:'Patrol',type:'PATROL',priority:0,triggerType:'MANUAL'});
});
test('invalid selections cannot create a request', () => {
  let calls=0;const api=createRuntimeClient(async()=>{calls++;return Response.json({});});
  for(const robotId of [0,-1,1.5,NaN]) assert.throws(()=>api.createMission(3,{robotId,workflowId:2,name:'Patrol',type:'PATROL'},'intent'));
  assert.equal(calls,0);
});
test('start/cancel preserve actual Backend states; cancellation is not fabricated as terminal', async () => {
  const paths:string[]=[];
  const api=createRuntimeClient(async(path,init)=>{paths.push(path);assert.equal(init?.method,'POST');return Response.json({data:{id:7,status:path.endsWith('/cancel')?'CANCEL_REQUESTED':'RUNNING'}});});
  assert.equal((await api.start(7)).status,'RUNNING');assert.equal((await api.cancel(7)).status,'CANCEL_REQUESTED');
  assert.deepEqual(paths,['/api/missions/7/start','/api/missions/7/cancel']);
  assert.equal(TERMINAL.has('CANCEL_REQUESTED'),false);assert.equal(TERMINAL.has('RECONCILING'),false);
});
test('401/403/409/503 are visible errors, never empty successful Mission lists', async () => {
  for(const status of [401,403,409,503]) {
    const api=createRuntimeClient(async()=>Response.json({code:'TEST_FAILURE',message:'Backend rejected'},{status}));
    await assert.rejects(api.missions(3),e=>e instanceof RuntimeApiError && e.status===status && e.message==='Backend rejected');
  }
});
test('Endpoint errors do not send users to Sync Now', async () => {
  const api=createRuntimeClient(async()=>Response.json({code:'WORKFLOW_ENDPOINT_NOT_FOUND'},{status:409}));
  await assert.rejects(api.start(7),e=>e instanceof Error && /điểm đến/i.test(e.message) && !/Sync Now/.test(e.message));
});
test('private media uses metadata and raw signed URL response, never a guessed public path', async () => {
  const paths:string[]=[];
  const api=createRuntimeClient(async path=>{paths.push(path);return Response.json(path.endsWith('download-url') ? {url:'https://storage.example.test/private/signed',expiresAt:'2026-11-02T01:00:00'} : [{id:11,mediaType:'IMAGE',uploadStatus:'AVAILABLE'}]);});
  assert.equal((await api.mediaByEvent(7))[0].uploadStatus,'AVAILABLE');
  assert.equal((await api.mediaUrl(11)).url,'https://storage.example.test/private/signed');
  assert.deepEqual(paths,['/api/media/event/7','/api/media/11/download-url']);
});
test('capture shortcut refuses workflows that can move the Robot or execute additional effects', () => {
  const base={status:'ACTIVE',tasks:[{status:'ENABLED',steps:[{stepType:'EXECUTE_ACTION',action:'CAPTURE_MEDIA',status:'ENABLED',staticConfig:{mode:'SNAPSHOT'}}]}]} as Workflow;
  assert.equal(captureMode(base),'SNAPSHOT');
  assert.equal(captureMode({...base,status:'DRAFT'}),null);
  assert.equal(captureMode({...base,tasks:[{...base.tasks[0],steps:[...base.tasks[0].steps,{...base.tasks[0].steps[0],stepType:'NAVIGATE',action:'MOVE_TO_POINT'}]}]}),null);
});
test('media links come from real capture/evidence outputs, including a step still awaiting analysis', () => {
  const execution={steps:[{status:'RUNNING',outputData:JSON.stringify({evidence:{media:[{media_id:21},{media_id:22}]}})},{outputData:JSON.stringify({media_id:21})},{outputData:'legacy text'},{outputData:JSON.stringify({media_id:-1})}]} as Execution;
  assert.deepEqual(executionMediaIds(execution),[21,22]);
});

test('capture preview type is derived from persisted output while media access still uses Backend signed URL authorization', () => {
  const execution={steps:[{outputData:JSON.stringify({media_id:11,mode:'VIDEO',mime_type:'video/mp4',upload_status:'AVAILABLE'})},{outputData:JSON.stringify({evidence:{media:[{media_id:12}]}})}]} as Execution;
  assert.deepEqual(executionMedia(execution).map(m=>[m.id,m.mediaType]),[[11,'VIDEO'],[12,'IMAGE']]);
});

test('PATROL_ZONE evidence is displayed from each stop media reference', () => {
  const execution={steps:[{outputData:JSON.stringify({action:'PATROL_ZONE',person_detected:true,stops:[{person_count:1,media_id:41},{person_count:0,media_id:null},{person_count:2,media_id:42}]})}]} as Execution;
  assert.deepEqual(executionMedia(execution).map(m=>m.id),[41,42]);
});

test('MQ cards read ppm from the Pi estimate and never substitute raw ADC', () => {
  const raw = { status: 'LIVE', value: 213, unit: 'ADC_COUNT', ageMs: 500 };
  const propane = { gas: 'PROPANE_EQ', calibrationStatus: 'READY', measurementStatus: 'READY', ppm: 650 };
  assert.deepEqual(gasPpmReading(raw, propane, 'PROPANE_EQ'),
    { status: 'LIVE', value: 650, unit: 'PPM', ageMs: 500 });
  assert.equal(gasPpmReading(raw, null, 'PROPANE_EQ'), null);
  assert.equal(gasPpmReading(raw, { ...propane, gas: 'CO2_EQ' }, 'CO2_EQ'), null);
  assert.equal(gasPpmReading({ ...raw, status: 'UNAVAILABLE' }, propane, 'PROPANE_EQ'), null);
});
