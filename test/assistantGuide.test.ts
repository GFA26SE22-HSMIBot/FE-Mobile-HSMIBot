import test from 'node:test';
import assert from 'node:assert/strict';
import {
  answerPlaces, completeRoute, missionReply, resolveRoute,
  available,
  catalog,
  choices,
  movement,
  sameActivity,
  selectedTarget,
  stillValid,
  type Plan,
} from '../src/components/assistant/assistantGuide.ts';
import type { Mission } from '../src/services/runtimeClient';
import type { ZoneView, EndpointView } from '../src/services/mappingApi';

const rooms = ['Phòng khách', 'Phòng ngủ 1', 'Phòng ngủ 2', 'Sân trước'];
const zones = rooms.map((name, i) => ({
  name,
  zoneId: i + 1,
  zoneKey: 'room' + i,
  zoneType: 'FREE_SPEED',
})) as ZoneView[];
const map = catalog(1, [...zones, { zoneId: 9, name: 'Khu vực cấm', zoneType: 'KEEP_OUT' } as ZoneView], [
  ...rooms.map((name, i) => ({
    name: i ? name : 'Ghế sofa',
    endpointKey: 'EP_' + (i + 10),
    endpointId: i + 10,
    zoneId: i + 1,
    endpointType: 'WAYPOINT',
  })),
  { name: 'Không vào', endpointKey: 'EP_2', endpointId: 5, zoneId: 9, navigationBlocked: true },
  { name: 'Trạm sạc', endpointId: 2, endpointType: 'CHARGER', endpointKey: 'EP_DOCK' },
  { name: 'Cửa thoát hiểm', endpointId: 7, endpointType: 'EXIT', endpointKey: 'EP_7' },
] as EndpointView[]);
const plan: Plan = { action: 'patrol', robotId: 11, mapId: 1, places: map.zones.slice(0, 1) };

test('catalog uses homeowner labels and only exposes safe destinations and configured stations', () => {
  assert.deepEqual(
    map.zones.map((p) => p.name),
    rooms,
  );
  assert.equal(available(map, 'patrol').length, 4);
  assert.equal(available(map, 'go')[0].group, 'Phòng khách');
  assert.equal(map.points.length, 4);
  assert.equal(catalog(1, zones, []).zones.length, 0);
  assert.equal(available(map, 'dock')[0].name, 'Trạm sạc');
  assert.deepEqual(available(map, 'wait'), []);
});
test('patrol, inspect and navigation retain the requested name and handle Vietnamese prefixes', () => {
  assert.deepEqual(movement('Tuần tra tới phòng gym'), { action: 'patrol', query: 'phòng gym' });
  assert.deepEqual(movement('Tôi muốn tuần tra phòng khách nhé!'), { action: 'patrol', query: 'phòng khách' });
  assert.deepEqual(movement('Đi tuần tra đi'), { action: 'patrol', query: '' });
  assert.deepEqual(movement('Kiểm tra nhà bếp'), { action: 'inspect', query: 'nhà bếp' });
  assert.deepEqual(movement('Go to the study'), { action: 'go', query: 'study' });
  assert.equal(movement('Về trạm sạc')?.action, 'dock');
  assert.equal(movement('Nói qua loa tuần tra nhà bếp'), null);
  assert.equal(movement('Tôi đang ở phòng khách'), null);
});
test('exact names can be reviewed but missing, similar or ambiguous names never auto-select', () => {
  assert.equal(choices(map.zones, 'phong khach').kind, 'exact');
  assert.equal(choices(map.zones, 'phòng khachh').kind, 'suggest');
  assert.equal(choices(map.zones, 'Phòng ngủ').kind, 'many');
  assert.equal(choices(map.zones, 'Phòng ngủ số một').items[0].id, 'ZONE:2');
  assert.equal(choices(map.zones, 'phòng gym').kind, 'missing');
  assert.equal(choices(map.zones, 'phòng gym').items.length, 4);
  assert.equal(choices(map.zones, '').kind, 'all');
  assert.equal(choices([...map.zones, map.zones[0]], 'phong khach').kind, 'many');
});
test('confirmed places must be from the same map and retain name, ID and key', () => {
  assert.equal(stillValid(plan, map), true);
  assert.equal(stillValid(plan, { ...map, mapId: 7 }), false);
  assert.equal(stillValid(plan, { ...map, zones: [] }), false);
  assert.equal(stillValid(plan, { ...map, zones: [{ ...map.zones[0], name: 'Khác' }] }), false);
  assert.equal(stillValid({ ...plan, places: [map.zones[0], map.zones[0]] }, map), false);
  assert.equal(stillValid({ ...plan, action: 'go' }, map), false);
  assert.deepEqual(selectedTarget(plan), { selectedOptionId: 'ZONE:1' });
  assert.deepEqual(selectedTarget({ ...plan, places: [map.zones[2], map.zones[0]] }), {
    selectedOptionIds: ['ZONE:3', 'ZONE:1'],
  });
  assert.deepEqual(selectedTarget({ ...plan, action: 'dock', places: [map.dock!] }), {});
});
test('a switch confirmation only covers the same unfinished mission on the same robot and house', () => {
  const current = {
    id: 4,
    robotId: 11,
    houseId: 1,
    status: 'RUNNING',
    requestedByAccountId: 12,
    name: 'Sáng',
  } as Mission;
  const state = { busy: true, mission: current };
  assert.equal(sameActivity(current, state), true);
  assert.equal(sameActivity(undefined, state), false);
  assert.equal(sameActivity(undefined, { busy: true, mission: null }), false);
  assert.equal(sameActivity(undefined, { busy: false, mission: null }), true);
  for (const change of [
    { id: 10 },
    { houseId: 5 },
    { robotId: 4 },
    { status: 'CANCEL_REQUESTED' },
    { status: 'COMPLETED' },
    { requestedByAccountId: 21 },
  ]) {
    assert.equal(sameActivity(current, { busy: true, mission: { ...current, ...change } }), false);
  }
});

test('a follow-up uses the current options and never authorizes an unconfirmed cancellation', () => {
  const all = ['Phòng khách', 'Phòng ngủ 1', 'Phòng ngủ 2', 'Sân trước'].map((name,i) => ({name, id: String(i), key: String(i)}));
  const picker = { action: 'patrol' as const, all, items: all.slice(1, 3), mapId: 2 };
  assert.deepEqual(answerPlaces(picker, 'Mình chọn phòng thứ hai nhé'), [all[2]]);
  assert.deepEqual(answerPlaces(picker, 'cả hai'), [all[1],all[2]]);
  assert.deepEqual(answerPlaces(picker, 'the first one'), [all[1]]);
  assert.deepEqual(answerPlaces(picker, 'phòng khách và sân trước'), [all[0], all[3]]);
  assert.equal(answerPlaces(picker, 'ok'), null);
  assert.deepEqual(answerPlaces({...picker, items: [all[1]], suggestion: true}, 'đúng rồi'), [all[1]]);
  assert.equal(answerPlaces(picker, 'thời tiết hôm nay'), null);
  assert.equal(missionReply('không hủy'), 'keep');
  assert.equal(missionReply('Hủy nhiệm vụ hiện tại'), 'review-stop');
  assert.equal(missionReply('Đúng rồi'), null);
});
test('ordered routes keep known stops, clarify ambiguous stops and reject duplicates or overflow', () => {
  const all = ['Phòng khách', 'Phòng ngủ 1', 'Phòng ngủ 2', 'Sân trước'].map((name,i) => ({name, id: String(i), key: String(i)}));
  assert.deepEqual(resolveRoute(all,'Sân trước, phòng khách rồi đến phòng ngủ hai'),{kind:'route',places:[all[3],all[0],all[2]]});
  assert.deepEqual(resolveRoute(all,'Phòng khách and then Sân trước'),{kind:'route',places:[all[0],all[3]]});
  assert.equal(resolveRoute(all,'Phòng khách và phòng khách')?.kind,'invalid');
  const issue = resolveRoute(all,'Sân trước, phòng ngủ và phòng khách');
  assert.ok(issue?.kind === 'clarify');
  assert.deepEqual(completeRoute({action:'patrol',mapId:2,items:issue.options,all,prefix:issue.prefix,suffix:issue.suffix},[all[1]]),
    [all[3],all[1],all[0]]);
  assert.equal(resolveRoute(all,'Phòng khách và phòng gym')?.kind,'clarify');
  const many = Array.from({length: 13}, (_,i) => ({name:'Khu '+i,id:String(i),key:String(i)}));
  assert.equal(resolveRoute(many,many.map(p=>p.name).join(', '))?.kind,'invalid');
});
