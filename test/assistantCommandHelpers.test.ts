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
  formatSpeechErrorMessage,
  formatVoiceIntentLabel,
  formatVoiceStatusLabel,
  getQuickCommandTemplates,
  localAssistantReply,
  matchSpokenOptions,
  mergeVoiceTranscriptIntoDraft,
  normalizeSpokenText,
  normalizeVoiceTranscript,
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

test('normalizeVoiceTranscript corrects Vietnamese command mishearings and keeps other speech intact', () => {
  assert.equal(normalizeVoiceTranscript('  Tình chà  ', true), 'tuần tra');
  assert.equal(normalizeVoiceTranscript('Robot hãy tuần trà phòng ngủ hay!', true),
    'Robot hãy tuần tra phòng ngủ hai!');
  assert.equal(normalizeVoiceTranscript('tình tra khu vực sân sau', true), 'tuần tra khu vực sân sau');
  assert.equal(normalizeVoiceTranscript('phòng ngủ hay', true), 'phòng ngủ hai');
  assert.equal(normalizeVoiceTranscript('Câu chuyện về tình cha', true), 'Câu chuyện về tình cha');
  assert.equal(normalizeVoiceTranscript('  Patrol the living room.  ', false), 'Patrol the living room.');
  assert.equal(normalizeVoiceTranscript(' Tình cha ', false), 'Tình cha');
  assert.equal(normalizeVoiceTranscript('   ', true), '');
});

test('mergeVoiceTranscriptIntoDraft keeps typed text and replaces interim speech from the same draft', () => {
  const draft = '  Robot hãy  ';
  assert.equal(mergeVoiceTranscriptIntoDraft(draft, '  tuần tra  '), 'Robot hãy tuần tra');
  assert.equal(mergeVoiceTranscriptIntoDraft(draft, 'tuần tra phòng khách'), 'Robot hãy tuần tra phòng khách');
  assert.equal(mergeVoiceTranscriptIntoDraft('', '  về trạm sạc  '), 'về trạm sạc');
  assert.equal(mergeVoiceTranscriptIntoDraft(draft, '  '), 'Robot hãy');
  assert.equal(mergeVoiceTranscriptIntoDraft('', ''), '');
});

test('formatSpeechErrorMessage explains microphone errors and unknown failures in both languages', () => {
  const errors: Array<[string, RegExp, RegExp]> = [
    [' NOT-ALLOWED ', /cấp quyền Micro/i, /enable microphone access/i],
    ['audio-capture', /micro.*đang bận/i, /microphone.*busy/i],
    ['no-speech', /chưa nghe thấy giọng nói/i, /no speech detected/i],
    ['network', /kết nối mạng/i, /stable connection/i],
    ['service-not-allowed', /chưa sẵn sàng/i, /service is unavailable/i],
    ['language-not-supported', /chưa hỗ trợ.*ngôn ngữ/i, /language is not supported/i],
  ];
  for (const [code, vi, en] of errors) {
    assert.match(formatSpeechErrorMessage(code, true), vi);
    assert.match(formatSpeechErrorMessage(code, false), en);
  }
  assert.match(formatSpeechErrorMessage(undefined, true), /nhập bằng bàn phím/i);
  assert.match(formatSpeechErrorMessage('unexpected-error', false), /type your command/i);
});

test('small talk, unrelated questions and unclear input get local replies in the selected language', () => {
  assert.match(localAssistantReply('Xin chào robot!', true)!, /Xin chào/);
  assert.match(localAssistantReply('Bạn làm được gì?', true)!, /tuần tra/);
  assert.match(localAssistantReply('thanks', false)!, /Happy/);
  assert.match(localAssistantReply('aaaaaa', true)!, /chưa hiểu/);
  assert.match(localAssistantReply('Check the weather', false)!, /home robot/);
  for (const text of ['Tôi đang đói', 'Tôi đang ở phòng khách', 'Tôi đi kiểm tra phòng khách',
    'Đèn phòng khách', 'Kiểm tra thời tiết', 'Đừng tuần tra phòng khách', 'Nói chuyện với tôi']) {
    assert.match(localAssistantReply(text, true)!, /điều khiển robot/, text);
  }
});

test('supported robot requests still go through the command flow', () => {
  for (const text of ['Tới phòng khách', 'Robot ơi hãy tuần tra sân', 'Đi kiểm tra phòng khách',
    'Kiểm tra cổng', 'Giúp tôi kiểm tra phòng ngủ', 'Đi tới bếp', 'Đi về điểm chờ', 'Bắt đầu tuần tra',
    'Hãy nói xin chào cả nhà', 'Phát tiếng qua loa robot', 'Nói qua loa hôm nay trời mưa', 'Please check the living room', 'Return to wait',
    ...[true, false].flatMap(vi => getQuickCommandTemplates(vi).map(item => item.text))]) {
    assert.equal(localAssistantReply(text, true), null, text);
  }
});

test('off-topic replies do not confirm, cancel or select a place by accident', () => {
  const result = { status: 'NEEDS_CONFIRMATION', message: '', options: [] };
  for (const status of ['NEEDS_CONFIRMATION', 'NEEDS_CANCELLATION_CONFIRMATION']) {
    for (const reply of ['OK, hôm nay trời mưa không?', 'Không biết mấy giờ rồi', 'Yes, what time is it?']) {
      const context = { transcript: 'Tuần tra', result: { ...result, status } };
      assert.equal(resolveTextFollowUp(reply, context, true).kind, 'new_command');
      assert.ok(localAssistantReply(reply, true));
    }
  }
  const places = {
    transcript: 'Tuần tra',
    result: { ...result, status: 'NEEDS_CLARIFICATION', options: [
      { id: 'ZONE:1', label: 'Phòng khách', type: 'ZONE' },
      { id: 'ZONE:2', label: 'Phòng bếp', type: 'ZONE' },
    ] },
  };
  assert.equal(resolveTextFollowUp('Tôi đang ở phòng khách', places, true).kind, 'new_command');
  const selection = resolveTextFollowUp('Phòng bếp và phòng khách', places, true);
  assert.equal(selection.kind, 'continue');
  if (selection.kind === 'continue') assert.deepEqual(selection.continuation.selectedOptionIds, ['ZONE:2', 'ZONE:1']);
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

test('formatSpeechErrorMessage handles noAudioDetected and extra error codes in friendly VI & EN', () => {
  const noAudioVi = formatSpeechErrorMessage('no-speech', true, { noAudioDetected: true });
  const noAudioEn = formatSpeechErrorMessage('no-speech', false, { noAudioDetected: true });
  assert.match(noAudioVi, /cuộc gọi|ứng dụng thoại/i);
  assert.match(noAudioEn, /call|voice app/i);
  assert.doesNotMatch(noAudioVi, JARGON_PATTERN);
  assert.doesNotMatch(noAudioEn, JARGON_PATTERN);

  const timeoutNoAudioVi = formatSpeechErrorMessage('speech-timeout', true, { noAudioDetected: true });
  const timeoutNoAudioEn = formatSpeechErrorMessage('speech-timeout', false, { noAudioDetected: true });
  assert.equal(timeoutNoAudioVi, noAudioVi);
  assert.equal(timeoutNoAudioEn, noAudioEn);

  for (const code of ['speech-timeout', 'busy', 'interrupted', 'too-many-requests', 'client']) {
    const viMsg = formatSpeechErrorMessage(code, true);
    const enMsg = formatSpeechErrorMessage(code, false);
    assert.ok(viMsg.length > 0, code);
    assert.ok(enMsg.length > 0, code);
    assert.notEqual(viMsg, formatSpeechErrorMessage('unknown-code', true), code);
    assert.notEqual(enMsg, formatSpeechErrorMessage('unknown-code', false), code);
    assert.doesNotMatch(viMsg, JARGON_PATTERN, code);
    assert.doesNotMatch(enMsg, JARGON_PATTERN, code);
  }
});
