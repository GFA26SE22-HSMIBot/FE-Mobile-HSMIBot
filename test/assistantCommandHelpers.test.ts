import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCommandStageLabel,
  formatControlStatusLabel,
  formatDayDividerLabel,
  formatExecutionStateLabel,
  formatMissionStatusForUser,
  formatResolvedTargetTypeLabel,
  formatRobotPosition,
  formatSmartMessageTime,
  formatVoiceIntentLabel,
  formatVoiceStatusLabel,
  getQuickCommandTemplates,
  matchSpokenOptions,
  normalizeSpokenText,
  parseVoiceIntent,
  resolveTextFollowUp,
  robotPositionFreshness,
  toggleLocationSelection,
  voiceControlStatus,
  type VoiceCommandOption,
  type VoiceCommandResult,
} from '../src/components/assistant/assistantCommandHelpers.ts';
import { describeMissionError } from '../src/components/missions/missionDisplay.ts';
import type { RobotStatus } from '../src/services/runtimeClient.ts';

const JARGON_PATTERN =
  /\b(Nav2|SLAM|ROS2?|MQTT|MJPEG|ADC|AMCL|LiDAR|MQ-2|MQ-135|heading|pose|trajectory|waypoint|KEEP_OUT|FREE_SPEED|SPEED_LIMIT|AUTO_LOCALIZE|NEEDS_CLARIFICATION|NOT_DISPATCHED)\b/i;

test('voiceControlStatus and localized status labels avoid technical jargon in VI and EN', () => {
  assert.equal(voiceControlStatus({ status: 'NEEDS_CLARIFICATION' }), 'NEEDS_CLARIFICATION');
  assert.equal(
    voiceControlStatus({ status: 'READY_FOR_LOCALIZATION' }),
    'LOCALIZING',
  );
  assert.equal(
    voiceControlStatus({ status: 'ACCEPTED', stage: 'LOCALIZATION_REJECTED' }),
    'LOCALIZATION_FAILED',
  );
  assert.equal(
    voiceControlStatus({ status: 'ACCEPTED', executionState: 'RUNNING' }),
    'EXECUTING',
  );

  for (const vi of [true, false]) {
    const samples = [
      formatMissionStatusForUser('RUNNING', vi),
      formatMissionStatusForUser('CANCELLED', vi),
      formatControlStatusLabel('LOCALIZING', vi),
      formatControlStatusLabel('CANCELLATION_PENDING', vi),
      formatCommandStageLabel('LOCALIZATION_CONFIRMED', vi),
      formatCommandStageLabel('FAILED', vi),
      formatVoiceStatusLabel('ACCEPTED', 'NOT_DISPATCHED', 'PATROL_LOCATION', vi),
      formatVoiceStatusLabel('NEEDS_CLARIFICATION', 'NOT_DISPATCHED', 'SPEAK_TEXT', vi),
      formatVoiceIntentLabel('PATROL_LOCATION', vi),
      formatVoiceIntentLabel('SPEAK_TEXT', vi),
      formatResolvedTargetTypeLabel('ZONE', vi),
      formatResolvedTargetTypeLabel('ENDPOINT', vi),
      formatExecutionStateLabel('RECONCILING', vi),
      formatExecutionStateLabel('QUEUED', vi),
    ];
    for (const label of samples) {
      assert.ok(label.trim().length > 0);
      assert.doesNotMatch(label, JARGON_PATTERN);
    }
  }
});

test('normalizeSpokenText, matchSpokenOptions, and parseVoiceIntent match Vietnamese commands accurately', () => {
  assert.equal(normalizeSpokenText('Phòng ngủ số 1!'), 'phong ngu so 1');
  assert.equal(parseVoiceIntent('Xác nhận'), 'yes');
  assert.equal(parseVoiceIntent('Đồng ý tiếp tục'), 'yes');
  assert.equal(parseVoiceIntent('Không, giữ nguyên'), 'no');
  assert.equal(parseVoiceIntent('Tuần tra phòng khách'), 'unknown');

  const options: VoiceCommandOption[] = [
    { id: 'ZONE:1', label: 'Phòng khách', type: 'ZONE' },
    { id: 'EP:10', label: 'Cửa chính', type: 'ENDPOINT', parentZoneId: 'ZONE:1', parentZoneLabel: 'Phòng khách' },
    { id: 'EP:11', label: 'Nhà bếp', type: 'ENDPOINT' },
  ];
  const matched = matchSpokenOptions('Đi kiểm tra cửa chính rồi qua nhà bếp', options);
  assert.deepEqual(
    matched.map((m) => m.id),
    ['EP:10', 'EP:11'],
  );
});

test('resolveTextFollowUp supports confirmations, cancellations, speaker draft, and multi-option input', () => {
  const confirmResult: VoiceCommandResult = {
    status: 'NEEDS_CONFIRMATION',
    intent: 'PATROL_LOCATION',
    message: 'Xác nhận tuần tra?',
    options: [],
    executionState: 'NOT_DISPATCHED',
  };

  const yesRes = resolveTextFollowUp(
    'xác nhận',
    { transcript: 'tuần tra phòng bếp', correlationId: 'corr-1', result: confirmResult, robotId: 7 },
    true,
  );
  assert.equal(yesRes.kind, 'continue');
  if (yesRes.kind === 'continue') {
    assert.equal(yesRes.transcript, 'tuần tra phòng bếp');
    assert.equal(yesRes.continuation.confirmed, true);
    assert.equal(yesRes.continuation.prepareOnly, true);
    assert.equal(yesRes.continuation.robotId, 7);
  }

  const noRes = resolveTextFollowUp(
    'hủy',
    { transcript: 'tuần tra phòng bếp', correlationId: 'corr-1', result: confirmResult },
    true,
  );
  assert.equal(noRes.kind, 'cancelled_locally');

  const freshCmd = resolveTextFollowUp(
    'kiểm tra phòng ngủ 1',
    { transcript: 'tuần tra phòng bếp', correlationId: 'corr-1', result: confirmResult },
    true,
  );
  assert.equal(freshCmd.kind, 'new_command');

  const speakClarify: VoiceCommandResult = {
    status: 'NEEDS_CLARIFICATION',
    intent: 'SPEAK_TEXT',
    message: 'Nhập nội dung cần đọc',
    options: [],
    executionState: 'NOT_DISPATCHED',
  };
  const speakRes = resolveTextFollowUp(
    'Xin chào cả nhà',
    { transcript: 'nói qua loa', result: speakClarify, robotId: 7 },
    true,
  );
  assert.equal(speakRes.kind, 'continue');
  if (speakRes.kind === 'continue') {
    assert.equal(speakRes.continuation.speechText, 'Xin chào cả nhà');
    assert.equal(speakRes.continuation.confirmed, false);
  }
});

test('toggleLocationSelection clears child endpoints when parent zone is selected and locks children', () => {
  const zones: VoiceCommandOption[] = [{ id: 'ZONE:1', label: 'Tầng 1', type: 'ZONE' }];
  const endpoints: VoiceCommandOption[] = [
    { id: 'EP:1', label: 'Bếp', type: 'ENDPOINT', parentZoneId: 'ZONE:1' },
    { id: 'EP:2', label: 'Cửa', type: 'ENDPOINT', parentZoneId: 'ZONE:2' },
  ];

  let sel = toggleLocationSelection([], 'EP:1', 'ENDPOINT', zones, endpoints);
  sel = toggleLocationSelection(sel, 'EP:2', 'ENDPOINT', zones, endpoints);
  assert.deepEqual(sel, ['EP:1', 'EP:2']);

  // Selecting ZONE:1 drops child EP:1 while preserving unrelated EP:2
  sel = toggleLocationSelection(sel, 'ZONE:1', 'ZONE', zones, endpoints);
  assert.deepEqual(sel, ['EP:2', 'ZONE:1']);

  // While ZONE:1 is selected, clicking child EP:1 is ignored
  const locked = toggleLocationSelection(sel, 'EP:1', 'ENDPOINT', zones, endpoints);
  assert.deepEqual(locked, ['EP:2', 'ZONE:1']);
});

test('formatRobotPosition reports freshness cleanly without exposing raw coordinates', () => {
  assert.equal(robotPositionFreshness(null), 'UNKNOWN');
  assert.equal(formatRobotPosition(null, true), 'Chưa có dữ liệu vị trí Robot.');

  const liveStatus: RobotStatus = {
    robotId: 1,
    online: true,
    source: 'MQTT',
    lastSeenAt: '2026-12-16T08:00:00Z',
    batteryLevel: null,
    batteryVoltage: null,
    pose: { frameId: 'map', x: 1.23, y: -4.56, yaw: 0.78, ageMs: 200 },
    navigation: { armed: true, faulted: false, graphReady: true },
  };
  assert.equal(robotPositionFreshness(liveStatus), 'CURRENT');
  const viLive = formatRobotPosition(liveStatus, true);
  assert.ok(viLive.includes('Vị trí Robot hiện tại đã được cập nhật trên bản đồ'));
  assert.doesNotMatch(viLive, /1\.23|-4\.56|frame|yaw/);

  const staleStatus: RobotStatus = { ...liveStatus, online: false };
  assert.equal(robotPositionFreshness(staleStatus), 'STALE');
  const enStale = formatRobotPosition(staleStatus, false);
  assert.ok(enStale.includes('outdated'));
  assert.doesNotMatch(enStale, /1\.23|-4\.56/);
});

test('day dividers, smart timestamps, quick templates, and localization errors render in friendly VI & EN', () => {
  const nowIso = new Date().toISOString();
  assert.equal(formatDayDividerLabel(nowIso, true), 'Hôm nay');
  assert.equal(formatDayDividerLabel(nowIso, false), 'Today');
  assert.ok(formatSmartMessageTime(nowIso, true).length > 0);

  assert.equal(getQuickCommandTemplates(true).length, 5);
  assert.equal(getQuickCommandTemplates(false).length, 5);

  const autoNoMatchVi = describeMissionError('AUTO_LOCALIZE_NO_MATCH', true);
  const autoNoMatchEn = describeMissionError('AUTO_LOCALIZE_NO_MATCH', false);
  assert.ok(autoNoMatchVi.includes('bản đồ'));
  assert.ok(autoNoMatchEn.includes('home map'));
  assert.doesNotMatch(autoNoMatchVi, JARGON_PATTERN);
  assert.doesNotMatch(autoNoMatchEn, JARGON_PATTERN);
});
