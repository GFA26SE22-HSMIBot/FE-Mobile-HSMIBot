import test from 'node:test';
import assert from 'node:assert/strict';
import {
  describeMissionError,
  formatActionLabel,
  formatPolicyRuleLabel,
  formatStatusBadge,
  formatStepConfigSummary,
  formatStepOutputSummary,
} from '../src/components/missions/missionDisplay.ts';
import {
  formatAlertSource,
  formatInvitationStatus,
  formatMemberStatus,
  sanitizeAlertMessage,
} from '../src/services/alertDisplay.ts';
import {
  buildRouteSegments,
  getRouteMapLegendCopy,
  isRotatedMap,
  routeFrame,
  segmentArrowPoints,
  svgPoints,
  toSvg,
} from '../src/components/missions/routeMapGeometry.ts';
import type { RoutePlan } from '../src/services/runtimeClient.ts';

const sampleRoutePlan: RoutePlan = {
  schemaVersion: 1,
  planVersion: 1,
  mapId: 17,
  mapName: 'Tầng 1',
  snapshotPolicy: 'FROZEN_AT_MISSION_START',
  policies: [
    {
      policyId: 'pol-1',
      zoneKey: 'ZONE_LIVING',
      zoneName: 'Phòng khách',
      ruleType: 'SPEED_LIMIT',
      maxLinearVelocity: 0.15,
      maxAngularVelocity: 0.6,
      enforcement: 'ROBOT_SPEED_ZONE',
    },
  ],
  steps: [],
  targets: [
    {
      seq: 1,
      workflowStepId: 10,
      kind: 'ENDPOINT',
      endpointKey: 'EP_0017',
      endpointName: 'Cửa chính',
      x: 2.5,
      y: -1.1,
      policyIds: ['pol-1'],
      conditional: false,
    },
  ],
  warnings: [],
};

test('formatStepOutputSummary formats Robot execution results without leaking technical keys or codes', () => {
  const moveOut = formatStepOutputSummary(
    'MOVE_TO_POINT',
    JSON.stringify({
      action: 'MOVE_TO_POINT',
      target: { endpoint_key: 'EP_0017', frame_id: 'map', x: 2.5, y: -1.1, yaw: 1.57 },
      navigation: { reached: true, final_pose: { x: 2.51, y: -1.09 } },
    }),
    true,
    sampleRoutePlan,
  );
  assert.equal(moveOut, 'Đã tới Cửa chính');
  assert.doesNotMatch(moveOut, /EP_0017|frame_id|final_pose|yaw/);

  const moveFallback = formatStepOutputSummary(
    'MOVE_TO_POINT',
    JSON.stringify({ action: 'MOVE_TO_POINT', endpoint_key: 'EP_9999', x: 1.0, y: 2.0 }),
    true,
  );
  assert.equal(moveFallback, 'Đã tới EP_9999');

  const moveUnnamed = formatStepOutputSummary(
    'MOVE_TO_POINT',
    JSON.stringify({ action: 'MOVE_TO_POINT', x: 1.0, y: 2.0 }),
    true,
  );
  assert.equal(moveUnnamed, 'Đã hoàn tất di chuyển tới điểm hẹn');

  const patrolOut = formatStepOutputSummary(
    'PATROL_ZONE',
    JSON.stringify({
      action: 'PATROL_ZONE',
      zone_key: 'ZONE_LIVING',
      completed_waypoints: 4,
      waypoint_count: 4,
      boundary_margin_m: 0.35,
      coverage_required: true,
      person_detected: false,
    }),
    true,
    sampleRoutePlan,
  );
  assert.ok(patrolOut.includes('Phòng khách'));
  assert.ok(patrolOut.includes('4/4 điểm'));
  assert.doesNotMatch(patrolOut, /ZONE_LIVING|boundary_margin_m|coverage_required/);

  const envOut = formatStepOutputSummary(
    'READ_ENVIRONMENT',
    JSON.stringify({ temperature: 27.5, humidity: 62, smoke: 180, air_quality_raw: 220 }),
    true,
  );
  assert.equal(envOut, 'Nhiệt độ: 27.5°C · Độ ẩm: 62% · Khói & khí cháy: An toàn · Không khí: Trong lành');
  assert.doesNotMatch(envOut, /air_quality_raw|mq2|adc/i);

  const personOut = formatStepOutputSummary(
    'PERSON_DETECTION',
    JSON.stringify({
      recognition_status: 'UNKNOWN',
      recognition: { status: 'UNKNOWN', similarity: 0.42 },
    }),
    true,
  );
  assert.equal(personOut, 'Phát hiện người lạ · Độ khớp: 42%');

  const mediaOut = formatStepOutputSummary(
    'CAPTURE_MEDIA',
    JSON.stringify({ mode: 'VIDEO', duration_seconds: 10, upload_status: 'AVAILABLE', media_id: 55 }),
    true,
  );
  assert.equal(mediaOut, 'Đã chụp ảnh lưu lại');
  assert.doesNotMatch(mediaOut, /video|upload_status|media_id/i);

  const condOut = formatStepOutputSummary(
    'CHECK_IF',
    JSON.stringify({ action: 'CHECK_IF', condition_met: true, next_step_id: 88 }),
    true,
  );
  assert.equal(condOut, 'Điều kiện kiểm tra: Đạt');
  assert.doesNotMatch(condOut, /next_step_id/);

  const waitOut = formatStepOutputSummary(
    'WAIT',
    JSON.stringify({ action: 'WAIT', duration_seconds: 15 }),
    true,
  );
  assert.equal(waitOut, 'Đã chờ 15 giây');

  const audioOut = formatStepOutputSummary(
    'PLAY_AUDIO',
    JSON.stringify({ action: 'PLAY_AUDIO', text: 'Xin chào chủ nhà' }),
    true,
  );
  assert.equal(audioOut, 'Đã phát nội dung: "Xin chào chủ nhà"');

  const returnOut = formatStepOutputSummary('RETURN_HOME', JSON.stringify({ arrived: true }), true);
  assert.equal(returnOut, 'Robot đã quay về trạm sạc');
});

test('describeMissionError converts technical error codes and logs into friendly wording', () => {
  const nav2Msg = describeMissionError('NAV2_EXECUTION_FAILED', true);
  assert.doesNotMatch(nav2Msg, /NAV2_EXECUTION_FAILED|Nav2/);
  assert.ok(nav2Msg.includes('vướng đồ đạc') || nav2Msg.includes('chặn'));

  const ackMsg = describeMissionError('Command hết hạn; chưa có bằng chứng Robot kết thúc.', true);
  assert.doesNotMatch(ackMsg, /Command/i);
  assert.ok(ackMsg.includes('kiểm tra lại trạng thái'));

  const alsaMsg = describeMissionError('ALSA lib pcm.c: cannot find card 0', true);
  assert.doesNotMatch(alsaMsg, /ALSA|pcm\.c/i);
  assert.ok(alsaMsg.includes('loa'));

  assert.equal(formatActionLabel('ANALYZE_VISION', true), 'Quan sát an toàn quanh nhà');
  assert.equal(formatPolicyRuleLabel('KEEP_OUT', true), 'Vùng cấm vào');
  assert.equal(formatStatusBadge('REACHED', true).label, 'Đã tới');
  assert.deepEqual(
    formatStepConfigSummary(
      { endpointKey: 'Cửa bếp', timeoutSeconds: 60, schemaVersion: 1, x: 1.5, y: 2.3 },
      true,
    ),
    ['Điểm đến: Cửa bếp', 'Thời gian tối đa: 60 giây'],
  );
});

test('routeMapGeometry computes 2D frame, ROS-to-SVG coordinates, rotation guard, and segments', () => {
  assert.equal(isRotatedMap({ originYaw: 0 }), false);
  assert.equal(isRotatedMap({ originYaw: 0.25 }), true);

  const mapFrame = routeFrame(sampleRoutePlan, {
    resolution: 0.05,
    originX: -2,
    originY: -4,
    width: 200,
    height: 160,
    originYaw: 0,
  });
  assert.equal(mapFrame.fromMap, true);
  assert.equal(mapFrame.width, 10);
  assert.equal(mapFrame.height, 8);

  const svgPos = toSvg(mapFrame, 0, 0);
  assert.equal(svgPos.x, 2);
  assert.equal(svgPos.y, 4);
  assert.equal(svgPoints(mapFrame, [[0, 0], [1, 1]]), '2.000,4.000 3.000,3.000');

  const multiTargetPlan: RoutePlan = {
    ...sampleRoutePlan,
    targets: [
      ...sampleRoutePlan.targets,
      {
        seq: 2,
        workflowStepId: 11,
        kind: 'ENDPOINT',
        endpointKey: 'EP_0018',
        endpointName: 'Bếp',
        x: 3.5,
        y: 0.5,
        policyIds: [],
        conditional: false,
      },
    ],
  };
  const segs = buildRouteSegments(multiTargetPlan);
  assert.deepEqual(segs.map((s) => [s.fromSeq, s.toSeq]), [[1, 2]]);

  const arrow = segmentArrowPoints(0, 0, 10, 0, 1);
  assert.ok(arrow && arrow.split(' ').length === 3);
  assert.equal(segmentArrowPoints(0, 0, 1, 0, 1), null);
});

test('alertDisplay translates sources, sanitizes stranger unknown location, and translates statuses', () => {
  assert.equal(formatAlertSource('SENSOR_THRESHOLD', true), 'Cảm biến an toàn');
  assert.equal(formatAlertSource('ROBOT', true), 'Robot');

  const strangerMsg = sanitizeAlertMessage(
    {
      type: 'UNKNOWN_PERSON',
      title: 'Phát hiện người lạ',
      message: 'Robot phát hiện người lạ tại nhà. Khu vực robot ghi nhận: chưa xác định.',
    },
    true,
  );
  assert.equal(strangerMsg, 'Robot phát hiện người lạ tại nhà.');

  const sensorMsg = sanitizeAlertMessage(
    {
      type: 'GAS',
      title: 'Cảnh báo khói',
      message: 'Cảm biến MQ-2 (Raw ADC) tăng cao tại bếp (2.10, 1.40)',
    },
    true,
  );
  assert.doesNotMatch(sensorMsg, /MQ-2|Raw ADC|2\.10/);

  assert.equal(formatMemberStatus('ACTIVE', true), 'Đang hoạt động');
  assert.equal(
    formatInvitationStatus('PENDING', 'SENT', true),
    'Đang chờ phản hồi · Đã gửi email',
  );
});

test('getRouteMapLegendCopy provides complete customer-friendly VI and EN strings without jargon', () => {
  const viCopy = getRouteMapLegendCopy(true);
  const enCopy = getRouteMapLegendCopy(false);

  assert.equal(viCopy.sections.length, 3);
  assert.equal(enCopy.sections.length, 3);
  assert.deepEqual(
    viCopy.sections.map((s) => s.id),
    enCopy.sections.map((s) => s.id),
  );
  assert.deepEqual(
    viCopy.sections.map((s) => s.items.map((i) => i.kind)),
    enCopy.sections.map((s) => s.items.map((i) => i.kind)),
  );
  assert.deepEqual(
    viCopy.sections.map((s) => s.items.length),
    [4, 4, 3],
  );

  const checkPair = (viText: string, enText: string) => {
    assert.ok(viText.trim().length > 0);
    assert.ok(enText.trim().length > 0);
    assert.notEqual(viText, enText);
    const jargon = /\b(Nav2|SLAM|ROS|MQTT|KEEP_OUT|FREE_SPEED|SPEED_LIMIT|heading|pose|trajectory|waypoint)\b/i;
    assert.doesNotMatch(viText, jargon);
    assert.doesNotMatch(enText, jargon);
  };

  checkPair(viCopy.triggerLabel, enCopy.triggerLabel);
  checkPair(viCopy.triggerAccessibilityLabel, enCopy.triggerAccessibilityLabel);
  checkPair(viCopy.title, enCopy.title);
  checkPair(viCopy.subtitle, enCopy.subtitle);
  checkPair(viCopy.closeAccessibilityLabel, enCopy.closeAccessibilityLabel);
  checkPair(viCopy.loadingLabel, enCopy.loadingLabel);

  viCopy.sections.forEach((viSec, idx) => {
    const enSec = enCopy.sections[idx];
    checkPair(viSec.title, enSec.title);
    viSec.items.forEach((viItem, itemIdx) => {
      checkPair(viItem.label, enSec.items[itemIdx].label);
    });
  });
});
