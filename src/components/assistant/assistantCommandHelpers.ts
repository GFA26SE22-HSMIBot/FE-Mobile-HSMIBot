import type { RobotStatus } from '../../services/runtimeClient';

export type VoiceCommandStatus =
  | 'ACCEPTED'
  | 'READY_FOR_LOCALIZATION'
  | 'NEEDS_CLARIFICATION'
  | 'NEEDS_CONFIRMATION'
  | 'NEEDS_CANCELLATION_CONFIRMATION'
  | 'CANCELLATION_PENDING'
  | 'CANCELLATION_DECLINED'
  | 'CANCELLATION_FAILED'
  | 'REJECTED'
  | string;

export type VoiceCommandExecutionState =
  | 'NOT_DISPATCHED'
  | 'QUEUED'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | 'RECONCILING'
  | string;

export type VoiceCommandStage =
  | 'ANALYZING'
  | 'NEEDS_CLARIFICATION'
  | 'AWAITING_CONFIRMATION'
  | 'AWAITING_CANCELLATION_CONFIRMATION'
  | 'CANCELLING'
  | 'CANCELLATION_DECLINED'
  | 'CANCELLATION_CONFIRMED'
  | 'CANCELLATION_FAILED'
  | 'LOCALIZING'
  | 'LOCALIZATION_REJECTED'
  | 'LOCALIZATION_CONFIRMED'
  | 'EXECUTING'
  | 'COMPLETED'
  | 'FAILED'
  | string;

export type VoiceCommandIntent =
  | 'PATROL_LOCATION'
  | 'INSPECT_LOCATION'
  | 'GO_TO_LOCATION'
  | 'RETURN_TO_DOCK'
  | 'RETURN_TO_WAIT'
  | 'SPEAK_TEXT'
  | string;

export interface VoiceCommandOption {
  id: string;
  label: string;
  type: 'ENDPOINT' | 'ZONE' | 'ROBOT' | string;
  parentZoneId?: string | null;
  parentZoneLabel?: string | null;
}

export interface VoiceCommandResolvedTarget {
  id: string;
  name?: string;
  label: string;
  type: string;
}

export interface VoiceCommandActiveMission {
  id: number;
  robotId: number;
  name: string;
  status: string;
}

export interface VoiceCommandResult {
  status: VoiceCommandStatus;
  intent?: VoiceCommandIntent | null;
  resolvedTarget?: VoiceCommandResolvedTarget | null;
  message: string;
  options: VoiceCommandOption[];
  executionState?: VoiceCommandExecutionState | null;
  missionId?: number | null;
  missionStatus?: string | null;
  speechText?: string | null;
  stage?: VoiceCommandStage | null;
  correlationId?: string | null;
  nextAction?: string | null;
  activeMission?: VoiceCommandActiveMission | null;
  robotId?: number | null;
}

export type ControlStatus =
  | 'NEEDS_CLARIFICATION'
  | 'NEEDS_CANCELLATION_CONFIRMATION'
  | 'CANCELLATION_PENDING'
  | 'CANCELLATION_DECLINED'
  | 'CANCELLATION_FAILED'
  | 'READY_FOR_TELEOP'
  | 'TELEOP_ACTIVE'
  | 'LOCALIZING'
  | 'LOCALIZATION_FAILED'
  | 'EXECUTING';

export type VoiceIntent = 'yes' | 'no' | 'unknown';
export type RobotPositionFreshness = 'CURRENT' | 'STALE' | 'UNKNOWN';

const VN_TZ = 'Asia/Ho_Chi_Minh';

function parseDateSafe(value?: string | number | Date | null): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const str = String(value).trim();
  if (!str) return null;
  const isIsoWithoutTz = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(str);
  const d = new Date(isIsoWithoutTz ? `${str}Z` : str);
  if (!Number.isNaN(d.getTime())) return d;
  const fallback = new Date(str);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

function getVnYmd(date: Date): { year: number; month: number; day: number } {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: VN_TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    const year = get('year');
    const month = get('month');
    const day = get('day');
    if (year > 0 && month > 0 && day > 0) return { year, month, day };
  } catch {
    // Fallback to UTC+7 manual shift
  }
  const shifted = new Date(date.getTime() + 7 * 3600 * 1000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

export function voiceControlStatus(
  result: Pick<VoiceCommandResult, 'status' | 'stage' | 'executionState'>,
): ControlStatus {
  if (result.status === 'NEEDS_CLARIFICATION') return 'NEEDS_CLARIFICATION';
  if (result.status === 'NEEDS_CANCELLATION_CONFIRMATION') return 'NEEDS_CANCELLATION_CONFIRMATION';
  if (result.status === 'CANCELLATION_PENDING') return 'CANCELLATION_PENDING';
  if (result.status === 'CANCELLATION_DECLINED') return 'CANCELLATION_DECLINED';
  if (result.status === 'CANCELLATION_FAILED') return 'CANCELLATION_FAILED';
  if (result.stage === 'LOCALIZATION_REJECTED') return 'LOCALIZATION_FAILED';
  if (
    result.status === 'READY_FOR_LOCALIZATION' ||
    result.stage === 'LOCALIZING' ||
    result.stage === 'LOCALIZATION_CONFIRMED'
  ) {
    return 'LOCALIZING';
  }
  if (
    result.executionState === 'QUEUED' ||
    result.executionState === 'RUNNING' ||
    result.stage === 'EXECUTING'
  ) {
    return 'EXECUTING';
  }
  return 'EXECUTING';
}

export function normalizeSpokenText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLocaleLowerCase('vi-VN')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function matchSpokenOptions(
  transcript: string,
  options: VoiceCommandOption[],
): VoiceCommandOption[] {
  const text = ` ${normalizeSpokenText(transcript)} `;
  const matches = options.filter((option) => {
    const labels = [option.label, option.parentZoneLabel].filter((v): v is string => Boolean(v));
    return labels.some((label) => {
      const normalized = normalizeSpokenText(label);
      return normalized.length > 1 && text.includes(` ${normalized} `);
    });
  });
  return matches.filter(
    (option, index) => matches.findIndex((other) => other.id === option.id) === index,
  );
}

export function parseVoiceIntent(transcript: string): VoiceIntent {
  const text = normalizeSpokenText(transcript);
  // A sentence beginning with "OK" is not consent to run or cancel a mission.
  if (/^(?:khong(?: giu nguyen| dong y| xac nhan)?|huy(?: bo| lenh)?|giu nguyen(?: nhiem vu)?|tu choi|no|cancel|keep current task)(?: nhe| a)?$/.test(text)) return 'no';
  if (/^(?:xac nhan|dong y|duoc|tiep tuc|chap nhan|ok|okay|yes|confirm|proceed)(?: tiep tuc| thuc hien| nhe| di| a| robot)?$/.test(text)) return 'yes';
  return 'unknown';
}

// Apply only to new requests. A selected place, a confirmation, or the message
// dictated for the robot's speaker belongs to an existing interaction.
export function isGreeting(value: string) {
  return /^(?:(?:xin )?chao|alo|hello|hi|hey)(?: ban| robot| hsmi ?bot)?(?: oi)?$|^(?:robot|hsmi ?bot) oi$/.test(normalizeSpokenText(value));
}

export function localAssistantReply(value: string, vi: boolean): string | null {
  const text = normalizeSpokenText(value);
  if (isGreeting(value)) {
    return vi ? 'Xin chào! Bạn muốn mình kiểm tra khu vực nào trong nhà?'
      : 'Hello! Which part of your home would you like me to check?';
  }
  if (/^(?:cam on|cam on ban|cam on robot|thank you|thanks)(?: nhe)?$/.test(text)) {
    return vi ? 'Rất vui được giúp bạn!' : 'Happy to help!';
  }
  if (/^(?:ban la ai|ban lam duoc gi|huong dan|tro giup|help|who are you|what can you do)$/.test(text)) {
    return vi ? 'Mình có thể tuần tra, kiểm tra một khu vực, đến một vị trí, về trạm sạc hoặc phát lời nhắn qua loa robot.'
      : 'I can patrol, check a room, go to a location, return to the dock or play a message on the robot.';
  }

  // Keep accents for standalone "tới". Folding "tôi" into "toi" must never
  // turn statements like "Tôi đang ở phòng khách" into movement requests.
  const command = text.replace(/^(?:(?:xin chao|chao|hey|hello|hi|robot|hsmi ?bot|oi|hay|vui long|lam on|nho|(?:giup|ho|cho)(?: toi| minh)?|toi muon|minh muon|ban co the|ban|bat dau|please|can you|could you) )+/, '');
  const movement = /^(?:(?:di )?(?:tuan tra|kiem tra|kiem sat|canh gioi|den)|di toi|(?:quay |di |tro )?ve (?:tram sac|diem cho|dock|wait|start)|patrol|inspect|check|navigate to|go to|return to (?:dock|wait))(?: |$)/;
  const speaker = /^(?:noi qua loa|noi cho toi nghe|phat(?: tieng| am thanh| loi nhan| qua loa| loa| thong bao)|truyen (?:tieng|am thanh|loi nhan)|doc (?:qua loa|loi nhan|thong bao)|speak|say|play audio)(?: |$)/;
  const casualTopic = /\b(?:thoi tiet|troi mua|du bao|tin tuc|bong da|gia vang|ty gia|chung khoan|xo so|ke chuyen|hat mot bai|weather|forecast|stock price|football|news)\b/;
  const original = value.normalize('NFC');
  const toPlace = command.startsWith('toi ') && /(?:^|\s)tới\s/iu.test(original);
  const light = command.startsWith('den ') && /(?:^|\s)đèn\s/iu.test(original);
  const dictate = /^noi (?!chuyen\b|ve\b|cho (?:toi|minh) biet\b)/.test(command)
    && /(?:^|\s)nói\s/iu.test(original);
  if (speaker.test(command) || dictate || /^(noi|phat|doc)$/.test(command)) return null;
  if ((movement.test(command) || toPlace) && !light && !casualTopic.test(command)) return null;

  if (!text || /^([a-z0-9])\1*$/.test(text) || /^[a-z0-9]{1,3}$/.test(text) || /^(?:asdf|qwer|xyz|abc|123)/.test(text)) {
    return vi ? 'Mình chưa hiểu yêu cầu. Bạn thử nói hoặc nhập lại, chẳng hạn “Tuần tra phòng khách”.'
      : 'I didn’t catch that. Try saying or typing “Patrol the living room”.';
  }
  return vi ? 'Mình chỉ hỗ trợ điều khiển robot trong nhà. Bạn có thể nói “Kiểm tra phòng khách” hoặc “Về trạm sạc”.'
    : 'I can help with your home robot. Try “Check the living room” or “Return to dock”.';
}

export function robotPositionFreshness(status: RobotStatus | null | undefined): RobotPositionFreshness {
  if (!status?.pose) return 'UNKNOWN';
  return status.source === 'MQTT' && status.online ? 'CURRENT' : 'STALE';
}

export function formatRobotPosition(
  status: RobotStatus | null | undefined,
  vi: boolean,
): string {
  const freshness = robotPositionFreshness(status);
  if (freshness === 'UNKNOWN') {
    return vi ? 'Chưa có dữ liệu vị trí Robot.' : 'Robot position is not available yet.';
  }
  const date = parseDateSafe(status?.lastSeenAt);
  let observed: string | null = null;
  if (date) {
    try {
      observed = date.toLocaleString(vi ? 'vi-VN' : 'en-GB', {
        timeZone: VN_TZ,
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      observed = formatSmartMessageTime(status?.lastSeenAt, vi);
    }
  }
  if (freshness === 'CURRENT') {
    return vi
      ? `Vị trí Robot hiện tại đã được cập nhật trên bản đồ${observed ? ` (lúc ${observed})` : ''}.`
      : `Current robot position is updated on the map${observed ? ` (${observed})` : ''}.`;
  }
  return vi
    ? `Vị trí Robot gần nhất trên bản đồ (dữ liệu cũ${observed ? `, cập nhật ${observed}` : ''}).`
    : `Last known robot position on the map (outdated${observed ? `, updated ${observed}` : ''}).`;
}

export function formatMissionStatusForUser(status: string, vi: boolean): string {
  const key = status.trim().toUpperCase();
  const labels: Record<string, { vi: string; en: string }> = {
    QUEUED: { vi: 'đang chờ thực hiện', en: 'queued' },
    RUNNING: { vi: 'đang chạy', en: 'running' },
    PAUSED: { vi: 'đang tạm dừng', en: 'paused' },
    RECONCILING: { vi: 'đang kiểm tra trạng thái', en: 'checking status' },
    CANCELLING: { vi: 'đang dừng', en: 'stopping' },
    CANCEL_REQUESTED: { vi: 'đang dừng', en: 'stopping' },
    CANCELLED: { vi: 'đã dừng', en: 'canceled' },
    CANCELED: { vi: 'đã dừng', en: 'canceled' },
    COMPLETED: { vi: 'đã hoàn thành', en: 'completed' },
    SUCCEEDED: { vi: 'đã hoàn thành', en: 'completed' },
    FAILED: { vi: 'đã kết thúc không thành công', en: 'failed' },
  };
  return labels[key]?.[vi ? 'vi' : 'en'] ?? (vi ? 'đang xử lý' : 'in progress');
}

export function formatControlStatusLabel(status: ControlStatus | string, vi: boolean): string {
  const labels: Record<string, { vi: string; en: string }> = {
    NEEDS_CLARIFICATION: { vi: 'Cần làm rõ', en: 'Needs clarification' },
    NEEDS_CANCELLATION_CONFIRMATION: { vi: 'Chờ xác nhận dừng', en: 'Confirm stop' },
    CANCELLATION_PENDING: { vi: 'Đang dừng nhiệm vụ', en: 'Stopping task' },
    CANCELLATION_DECLINED: { vi: 'Đã giữ nguyên nhiệm vụ', en: 'Task kept running' },
    CANCELLATION_FAILED: { vi: 'Chưa dừng được nhiệm vụ', en: 'Could not stop task' },
    READY_FOR_TELEOP: { vi: 'Sẵn sàng điều khiển', en: 'Ready to drive' },
    TELEOP_ACTIVE: { vi: 'Đang điều khiển tay', en: 'Manual driving' },
    LOCALIZING: { vi: 'Đang xác định vị trí', en: 'Finding location' },
    LOCALIZATION_FAILED: { vi: 'Chưa xác định được vị trí', en: 'Location unavailable' },
    EXECUTING: { vi: 'Đang thực hiện', en: 'In progress' },
  };
  return labels[status]?.[vi ? 'vi' : 'en'] ?? (vi ? 'Đang xử lý' : 'In progress');
}

export function formatCommandStageLabel(stage: VoiceCommandStage, vi: boolean): string {
  const labels: Record<string, { vi: string; en: string }> = {
    ANALYZING: { vi: 'Đang phân tích', en: 'Analyzing' },
    NEEDS_CLARIFICATION: { vi: 'Cần làm rõ', en: 'Needs clarification' },
    AWAITING_CONFIRMATION: { vi: 'Chờ xác nhận', en: 'Awaiting confirmation' },
    AWAITING_CANCELLATION_CONFIRMATION: { vi: 'Chờ xác nhận dừng', en: 'Confirm stop' },
    CANCELLING: { vi: 'Đang dừng', en: 'Stopping' },
    CANCELLATION_DECLINED: { vi: 'Đã giữ nguyên nhiệm vụ', en: 'Task kept running' },
    CANCELLATION_CONFIRMED: { vi: 'Đã xác nhận dừng', en: 'Stopped' },
    CANCELLATION_FAILED: { vi: 'Chưa dừng được', en: 'Could not stop' },
    LOCALIZING: { vi: 'Đang xác định vị trí', en: 'Finding location' },
    LOCALIZATION_REJECTED: { vi: 'Chưa xác định được vị trí', en: 'Location unavailable' },
    LOCALIZATION_CONFIRMED: { vi: 'Đã xác nhận vị trí', en: 'Location confirmed' },
    EXECUTING: { vi: 'Đang thực hiện', en: 'In progress' },
    COMPLETED: { vi: 'Hoàn tất', en: 'Completed' },
    FAILED: { vi: 'Không thành công', en: 'Failed' },
  };
  return labels[stage]?.[vi ? 'vi' : 'en'] ?? (vi ? 'Đang xử lý' : 'Processing');
}

export function formatVoiceStatusLabel(
  status: VoiceCommandStatus,
  executionState: VoiceCommandResult['executionState'],
  intent: VoiceCommandResult['intent'],
  vi: boolean,
): string {
  if (status === 'ACCEPTED') {
    if (executionState === 'NOT_DISPATCHED') return vi ? 'Đã hiểu yêu cầu' : 'Understood';
    return vi ? 'Đã giao nhiệm vụ' : 'Task sent';
  }
  if (status === 'NEEDS_CLARIFICATION') {
    if (intent === 'SPEAK_TEXT') return vi ? 'Cần nhập nội dung' : 'Message needed';
    return vi ? 'Cần chọn vị trí' : 'Choose location';
  }
  const labels: Record<string, { vi: string; en: string }> = {
    READY_FOR_LOCALIZATION: { vi: 'Đang chuẩn bị xác định vị trí', en: 'Preparing location' },
    NEEDS_CONFIRMATION: { vi: 'Cần xác nhận', en: 'Confirm' },
    NEEDS_CANCELLATION_CONFIRMATION: { vi: 'Cần xác nhận dừng nhiệm vụ', en: 'Confirm stop' },
    CANCELLATION_PENDING: { vi: 'Đang dừng nhiệm vụ', en: 'Stopping task' },
    CANCELLATION_DECLINED: { vi: 'Đã giữ nguyên nhiệm vụ', en: 'Task kept running' },
    CANCELLATION_FAILED: { vi: 'Không thể dừng nhiệm vụ', en: 'Could not stop task' },
    REJECTED: { vi: 'Chưa thực hiện được', en: 'Not supported' },
  };
  return labels[status]?.[vi ? 'vi' : 'en'] ?? (vi ? 'Đang xử lý' : 'Processing');
}

export function formatVoiceIntentLabel(
  intent: VoiceCommandIntent | null | undefined,
  vi: boolean,
): string {
  const key = String(intent || '').toUpperCase();
  const labels: Record<string, { vi: string; en: string }> = {
    PATROL_LOCATION: { vi: 'Tuần tra', en: 'Patrol' },
    INSPECT_LOCATION: { vi: 'Kiểm tra', en: 'Inspect' },
    GO_TO_LOCATION: { vi: 'Đi đến', en: 'Go to location' },
    RETURN_TO_DOCK: { vi: 'Về trạm sạc', en: 'Return to dock' },
    RETURN_TO_WAIT: { vi: 'Về điểm chờ', en: 'Return to waiting spot' },
    SPEAK_TEXT: { vi: 'Phát nội dung qua loa', en: 'Speak on speaker' },
  };
  return labels[key]?.[vi ? 'vi' : 'en'] ?? (vi ? 'Thực hiện yêu cầu' : 'Run command');
}

export function formatResolvedTargetTypeLabel(type: string | null | undefined, vi: boolean): string {
  const key = String(type || '').toUpperCase();
  const labels: Record<string, { vi: string; en: string }> = {
    ZONE: { vi: 'Khu vực', en: 'Area' },
    ENDPOINT: { vi: 'Điểm đến', en: 'Destination' },
    ROBOT: { vi: 'Robot', en: 'Robot' },
  };
  return labels[key]?.[vi ? 'vi' : 'en'] ?? (vi ? 'Vị trí' : 'Location');
}

export function formatExecutionStateLabel(
  state: VoiceCommandExecutionState | null | undefined,
  vi: boolean,
): string {
  const key = String(state || '').toUpperCase();
  const labels: Record<string, { vi: string; en: string }> = {
    NOT_DISPATCHED: { vi: 'Chờ xác nhận thực hiện', en: 'Waiting for confirmation' },
    QUEUED: { vi: 'Đang chờ thực hiện', en: 'Waiting in queue' },
    RUNNING: { vi: 'Đang thực hiện', en: 'In progress' },
    COMPLETED: { vi: 'Đã hoàn tất', en: 'Completed' },
    FAILED: { vi: 'Không thực hiện được', en: 'Could not complete' },
    CANCELLED: { vi: 'Đã dừng', en: 'Stopped' },
    CANCELED: { vi: 'Đã dừng', en: 'Stopped' },
    RECONCILING: { vi: 'Đang kiểm tra kết quả', en: 'Checking final result' },
  };
  return labels[key]?.[vi ? 'vi' : 'en'] ?? (vi ? 'Đang cập nhật' : 'Updating');
}

export function getLocalDayKey(value?: string | null): string {
  const date = parseDateSafe(value);
  if (!date) return '';
  const { year, month, day } = getVnYmd(date);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function formatSmartMessageTime(value: string | null | undefined, vi: boolean): string {
  if (!value) return '';
  const date = parseDateSafe(value);
  if (!date) return value;
  const now = new Date();
  let timeStr = '';
  let dateStr = '';
  try {
    timeStr = date.toLocaleTimeString(vi ? 'vi-VN' : 'en-GB', {
      timeZone: VN_TZ,
      hour: '2-digit',
      minute: '2-digit',
    });
    dateStr = date.toLocaleDateString(vi ? 'vi-VN' : 'en-GB', {
      timeZone: VN_TZ,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    const shifted = new Date(date.getTime() + 7 * 3600 * 1000);
    timeStr = shifted.toISOString().slice(11, 16);
    dateStr = `${String(shifted.getUTCDate()).padStart(2, '0')}/${String(shifted.getUTCMonth() + 1).padStart(2, '0')}/${shifted.getUTCFullYear()}`;
  }
  const sameDay = getLocalDayKey(date.toISOString()) === getLocalDayKey(now.toISOString());
  return sameDay ? timeStr : `${timeStr} · ${dateStr}`;
}

export function formatDayDividerLabel(value: string | undefined, vi: boolean): string {
  if (!value) return '';
  const date = parseDateSafe(value);
  if (!date) return '';
  const key = getLocalDayKey(date.toISOString());
  const now = new Date();
  const todayKey = getLocalDayKey(now.toISOString());
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const yesterdayKey = getLocalDayKey(yesterday.toISOString());

  let dateStr = '';
  try {
    dateStr = date.toLocaleDateString(vi ? 'vi-VN' : 'en-GB', {
      timeZone: VN_TZ,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    const ymd = getVnYmd(date);
    dateStr = `${String(ymd.day).padStart(2, '0')}/${String(ymd.month).padStart(2, '0')}/${ymd.year}`;
  }
  if (key === todayKey) return vi ? 'Hôm nay' : 'Today';
  if (key === yesterdayKey) return vi ? `Hôm qua · ${dateStr}` : `Yesterday · ${dateStr}`;
  return dateStr;
}

export function toggleLocationSelection(
  current: string[],
  optionId: string,
  optionType: 'ZONE' | 'ENDPOINT',
  zoneOptions: VoiceCommandOption[],
  endpointOptions: VoiceCommandOption[],
): string[] {
  const selected = current.includes(optionId);
  if (optionType === 'ZONE') {
    const childIds = new Set(
      endpointOptions
        .filter((option) => option.parentZoneId === optionId)
        .map((option) => option.id),
    );
    const withoutChildren = current.filter((id) => !childIds.has(id));
    return selected
      ? withoutChildren.filter((id) => id !== optionId)
      : [...withoutChildren, optionId];
  }
  const parentZoneId = endpointOptions.find((option) => option.id === optionId)?.parentZoneId;
  const parentZoneSelected = Boolean(
    parentZoneId && zoneOptions.some((zone) => zone.id === parentZoneId && current.includes(zone.id)),
  );
  if (parentZoneSelected) return current;
  return selected ? current.filter((id) => id !== optionId) : [...current, optionId];
}

export interface PendingCommandContext {
  transcript: string;
  correlationId?: string | null;
  result: VoiceCommandResult;
  robotId?: number | null;
  speechText?: string | null;
  cancelMissionId?: number | null;
}

export interface CommandContinuation {
  confirmed?: boolean;
  selectedOptionId?: string;
  selectedOptionIds?: string[];
  robotId?: number;
  speechText?: string;
  displayText?: string;
  prepareOnly?: boolean;
  correlationId?: string;
  cancelMissionId?: number;
  cancelConfirmed?: boolean;
  cancelDeclined?: boolean;
}

export type TextFollowUpResolution =
  | { kind: 'continue'; transcript: string; continuation: CommandContinuation }
  | { kind: 'cancelled_locally'; message: string }
  | { kind: 'error'; message: string }
  | { kind: 'new_command' };

export function resolveTextFollowUp(
  rawText: string,
  context: PendingCommandContext | null,
  vi: boolean,
): TextFollowUpResolution {
  const trimmed = rawText.trim();
  if (!trimmed || !context) return { kind: 'new_command' };

  const status = context.result.status;
  const isPending =
    status === 'NEEDS_CLARIFICATION' ||
    status === 'NEEDS_CONFIRMATION' ||
    status === 'NEEDS_CANCELLATION_CONFIRMATION';
  if (!isPending) return { kind: 'new_command' };

  const intent = parseVoiceIntent(trimmed);
  const correlationId = context.correlationId ?? context.result.correlationId ?? undefined;
  const baseRobotId =
    context.robotId ?? context.result.robotId ?? context.result.activeMission?.robotId ?? undefined;

  if (status === 'NEEDS_CONFIRMATION') {
    if (intent === 'yes') {
      return {
        kind: 'continue',
        transcript: context.transcript,
        continuation: {
          correlationId,
          robotId: baseRobotId,
          confirmed: true,
          prepareOnly: true,
          speechText: context.speechText ?? context.result.speechText ?? undefined,
          displayText: trimmed,
        },
      };
    }
    if (intent === 'no') {
      return {
        kind: 'cancelled_locally',
        message: vi ? 'Đã hủy yêu cầu đang chờ xác nhận.' : 'Canceled the pending command.',
      };
    }
    return { kind: 'new_command' };
  }

  if (status === 'NEEDS_CANCELLATION_CONFIRMATION') {
    const cancelMissionId = context.cancelMissionId ?? context.result.activeMission?.id ?? undefined;
    if (intent === 'yes') {
      return {
        kind: 'continue',
        transcript: context.transcript,
        continuation: {
          correlationId,
          robotId: context.result.activeMission?.robotId ?? baseRobotId,
          cancelMissionId,
          cancelConfirmed: true,
          prepareOnly: true,
          displayText: trimmed,
        },
      };
    }
    if (intent === 'no') {
      return {
        kind: 'continue',
        transcript: context.transcript,
        continuation: {
          correlationId,
          robotId: context.result.activeMission?.robotId ?? baseRobotId,
          cancelMissionId,
          cancelDeclined: true,
          prepareOnly: true,
          displayText: trimmed,
        },
      };
    }
    return { kind: 'new_command' };
  }

  if (
    status === 'NEEDS_CLARIFICATION' &&
    context.result.intent === 'SPEAK_TEXT' &&
    !(context.speechText ?? context.result.speechText) &&
    (context.result.options?.length ?? 0) === 0
  ) {
    if (intent === 'no') {
      return {
        kind: 'cancelled_locally',
        message: vi ? 'Đã hủy yêu cầu phát nội dung qua loa.' : 'Canceled the speaker message.',
      };
    }
    return {
      kind: 'continue',
      transcript: context.transcript,
      continuation: {
        correlationId,
        robotId: baseRobotId,
        speechText: trimmed,
        confirmed: false,
        prepareOnly: true,
        displayText: trimmed,
      },
    };
  }

  const options = context.result.options ?? [];
  if (options.length > 0) {
    const matches = matchSpokenOptions(trimmed, options);
    // Only accept a list of choices, not a new sentence mentioning a room.
    if (matches.length) {
      let rest = ` ${normalizeSpokenText(trimmed)} `;
      const labels = matches.flatMap(o => [o.label, o.parentZoneLabel || ''])
        .map(normalizeSpokenText).filter(Boolean).sort((a, b) => b.length - a.length);
      for (const label of labels) rest = rest.replaceAll(` ${label} `, ' ');
      if (rest.replace(/\b(?:chon|va|roi|sau do|tiep theo|giup minh|nhe|please|and|then|select)\b/g, '').trim()) {
        return { kind: 'new_command' };
      }
    }
    if (matches.length === 1) {
      const option = matches[0];
      const continuation: CommandContinuation = {
        correlationId,
        robotId: baseRobotId,
        prepareOnly: true,
        displayText: trimmed,
      };
      if (option.type === 'ROBOT') {
        continuation.robotId = Number(option.id.replace(/^ROBOT:/, ''));
      } else {
        continuation.selectedOptionId = option.id;
      }
      return { kind: 'continue', transcript: context.transcript, continuation };
    }
    if (matches.length > 1) {
      const normalized = normalizeSpokenText(trimmed);
      const ordered = matches
        .map((option) => ({ option, at: normalized.indexOf(normalizeSpokenText(option.label)) }))
        .sort((a, b) => a.at - b.at);
      const unique =
        ordered.every((item) => item.at >= 0) &&
        ordered.length <= 12 &&
        new Set(ordered.map((item) => item.option.id)).size === ordered.length;
      if (!unique || ordered.some((item) => item.option.type === 'ROBOT')) {
        return {
          kind: 'error',
          message: vi
            ? 'Tên vừa nhập khớp nhiều lựa chọn. Hãy chọn trực tiếp từ danh sách bên trên.'
            : 'That name matches multiple choices. Please tap directly from the list above.',
        };
      }
      return {
        kind: 'continue',
        transcript: context.transcript,
        continuation: {
          correlationId,
          robotId: baseRobotId,
          selectedOptionIds: ordered.map((item) => item.option.id),
          prepareOnly: true,
          displayText: trimmed,
        },
      };
    }
  }

  return { kind: 'new_command' };
}

export function normalizeVoiceTranscript(value: string, vi: boolean): string {
  const trimmed = value.trim();
  if (!trimmed || !vi) return trimmed;
  const patrolMishearing = '(?:tình cha|tình trà|tình chà|tình tra|tuần cha|tuần trà|tuần chà)';
  const isStandalonePatrol = new RegExp(`^${patrolMishearing}$`, 'iu').test(trimmed);
  const hasRobotCommandContext =
    /(robot|hãy|bắt đầu|cho robot|tuần tra|kiểm tra|đi đến|đi tới)/iu.test(trimmed) ||
    new RegExp(`${patrolMishearing}\\s+(?:phòng|khu vực|cửa|an ninh)`, 'iu').test(trimmed);
  if (
    !isStandalonePatrol &&
    !hasRobotCommandContext &&
    trimmed.toLocaleLowerCase('vi-VN') !== 'phòng ngủ hay'
  ) {
    return trimmed;
  }
  return trimmed
    .replace(new RegExp(`(^|[\\s,.;!?])${patrolMishearing}(?=$|[\\s,.;!?])`, 'giu'), '$1tuần tra')
    .replace(/(phòng ngủ(?:\s+(?:số|thứ))?\s+)hay(?=$|[,.;!?])/giu, '$1hai')
    .trim();
}

export function mergeVoiceTranscriptIntoDraft(baseDraft: string, spoken: string): string {
  const base = baseDraft.trim();
  const next = spoken.trim();
  if (!next) return base;
  if (!base) return next;
  return `${base} ${next}`;
}

export function formatSpeechErrorMessage(
  errorCode: string | null | undefined,
  vi: boolean,
  options?: { noAudioDetected?: boolean },
): string {
  const code = String(errorCode || '').trim().toLowerCase();
  if ((code === 'no-speech' || code === 'speech-timeout') && options?.noAudioDetected) {
    return vi
      ? 'Micro không thu được âm thanh. Hãy kiểm tra xem có cuộc gọi hoặc ứng dụng thoại khác đang dùng micro không rồi thử lại.'
      : 'No sound reached the microphone. Check if another call or voice app is using the mic, then try again.';
  }
  const map: Record<string, { vi: string; en: string }> = {
    'not-allowed': {
      vi: 'Quyền sử dụng micro đang bị tắt. Hãy cấp quyền Micro trong Cài đặt ứng dụng để nói lệnh.',
      en: 'Microphone permission is denied. Enable Microphone access in App Settings to speak commands.',
    },
    'audio-capture': {
      vi: 'Không tìm thấy micro hoặc thiết bị ghi âm đang bận. Vui lòng thử lại.',
      en: 'No microphone was found or audio capture is currently busy.',
    },
    'no-speech': {
      vi: 'Chưa nghe thấy giọng nói. Hãy nhấn lại biểu tượng micro và nói rõ hơn.',
      en: 'No speech detected. Tap the microphone again and speak clearly.',
    },
    'speech-timeout': {
      vi: 'Hết thời gian chờ giọng nói. Hãy nhấn micro và nói lệnh ngay nhé.',
      en: 'Timed out waiting for speech. Tap the microphone and speak your command.',
    },
    busy: {
      vi: 'Micro đang bận bởi ứng dụng khác. Hãy đóng cuộc gọi hoặc thử lại sau vài giây.',
      en: 'The microphone is busy in another app. Close any active call or try again in a moment.',
    },
    interrupted: {
      vi: 'Quá trình nghe bị gián đoạn. Hãy nhấn micro để thử lại.',
      en: 'Listening was interrupted. Tap the microphone to try again.',
    },
    'too-many-requests': {
      vi: 'Bạn vừa thử quá nhanh. Hãy chờ vài giây rồi nhấn micro lại nhé.',
      en: 'Too many voice attempts. Please wait a few seconds and try again.',
    },
    client: {
      vi: 'Chưa kết nối được với micro. Hãy thử nhấn micro lại nhé.',
      en: 'Could not connect to the microphone. Please tap the microphone to try again.',
    },
    network: {
      vi: 'Kết nối mạng không ổn định nên chưa nhận dạng được giọng nói. Vui lòng thử lại.',
      en: 'Speech recognition needs a stable connection. Please check your internet and try again.',
    },
    'service-not-allowed': {
      vi: 'Dịch vụ nhận dạng giọng nói trên điện thoại chưa sẵn sàng.',
      en: 'Speech recognition service is unavailable on this device.',
    },
    'language-not-supported': {
      vi: 'Điện thoại chưa hỗ trợ nhận dạng cho ngôn ngữ đang chọn.',
      en: 'The selected language is not supported for speech recognition on this phone.',
    },
  };
  if (map[code]) return vi ? map[code].vi : map[code].en;
  return vi
    ? 'Chưa nhận dạng được giọng nói. Bạn hãy thử nói lại hoặc nhập bằng bàn phím.'
    : 'Could not recognize speech. Please try again or type your command.';
}

export function getQuickCommandTemplates(vi: boolean): Array<{ label: string; text: string }> {
  return vi
    ? [
        { label: 'Tuần tra...', text: 'tuần tra ' },
        { label: 'Kiểm tra...', text: 'kiểm tra ' },
        { label: 'Đi đến...', text: 'đi đến ' },
        { label: 'Về trạm sạc', text: 'về trạm sạc' },
        { label: 'Nói qua loa', text: 'nói qua loa' },
      ]
    : [
        { label: 'Patrol...', text: 'patrol ' },
        { label: 'Inspect...', text: 'inspect ' },
        { label: 'Go to...', text: 'go to ' },
        { label: 'Return to dock', text: 'return to dock' },
        { label: 'Speak on speaker', text: 'speak ' },
      ];
}
