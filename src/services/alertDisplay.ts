export interface AlertDisplayInput {
  type?: unknown;
  category?: unknown;
  title?: unknown;
  message?: unknown;
  zoneNameSnapshot?: string | null;
  locationStatus?: string | null;
  location?: { zoneName?: string | null } | null;
}

const UNKNOWN_LOCATION_CLAUSE_PATTERNS: RegExp[] = [
  /(?:^|\s*)Khu vực robot ghi nhận:\s*(?:chưa xác định|không xác định(?:\s+được\s+vị trí)?|khu vực chưa(?:\s+được)?\s+đặt tên|chưa đặt tên)\s*(?:[.;•·—–-]+\s*|$)/giu,
  /(?:^|\s*)(?:Khu vực|Vị trí)(?:\s+ước tính|\s+robot\s+ghi\s+nhận)?:\s*(?:chưa xác định|không xác định(?:\s+được\s+vị trí)?|khu vực chưa(?:\s+được)?\s+đặt tên|chưa đặt tên)\s*(?:[.;•·—–-]+\s*|$)/giu,
  /(?:^|\s*)(?:không xác định được vị trí|chưa xác định được vị trí|khu vực chưa xác định|vị trí chưa xác định)\s*(?:[.;•·—–-]+\s*|$)/giu,
  /(?:^|\s*)(?:Robot-recorded area|Estimated area|Area|Location):\s*(?:unknown|unnamed|unavailable)\s*(?:[.;•·—–-]+\s*|$)/gi,
  /(?:^|\s*)(?:Area unknown|Unnamed area|Location unavailable)\s*(?:[.;•·—–-]+\s*|$)/gi,
];

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function isStrangerAlert(alert?: AlertDisplayInput | null): boolean {
  if (!alert || typeof alert !== 'object') return false;
  const type = asText(alert.type).toUpperCase();
  if (type.includes('UNKNOWN_PERSON') || type.includes('STRANGER') || type.includes('INTRUSION')) {
    return true;
  }
  const category = asText(alert.category).toUpperCase();
  if (category === 'INTRUSION') return true;
  const title = asText(alert.title);
  return /người\s*lạ|stranger/i.test(title);
}

/**
 * Cleans alert body copy for end users:
 * - Hides unsettling "unknown location" clauses on stranger-detection alerts.
 * - Replaces raw sensor/technical labels (MQ-2, MQ-135, Raw ADC, raw coords) with friendly wording.
 */
export function sanitizeAlertMessage(alert?: AlertDisplayInput | null, vi = true): string {
  const raw = asText(alert?.message);
  if (!raw) return '';

  let cleaned = raw
    .replace(/camera robot nhận diện khuôn mặt chưa có trong gallery\.?/giu,
      vi ? 'Robot phát hiện khuôn mặt chưa có trong danh sách.' : 'The robot detected an unfamiliar face.')
    .replace(/\bgallery\b/gi, vi ? 'danh sách khuôn mặt' : 'face list')
    .replace(/\bSensor\b/gi, vi ? 'cảm biến' : 'sensor')
    .replace(/\b(CRITICAL|HIGH|MEDIUM|LOW|INFO)\b/g, (key) => {
      const labels: Record<string, string> = vi
        ? { CRITICAL: 'khẩn cấp', HIGH: 'cao', MEDIUM: 'trung bình', LOW: 'thấp', INFO: 'thông tin' }
        : { CRITICAL: 'critical', HIGH: 'high', MEDIUM: 'medium', LOW: 'low', INFO: 'information' };
      return labels[key];
    });
  if (isStrangerAlert(alert)) {
    for (const pattern of UNKNOWN_LOCATION_CLAUSE_PATTERNS) {
      cleaned = cleaned.replace(pattern, ' ');
    }
  }

  cleaned = cleaned
    .replace(/(?:cảm biến\s+|sensor\s+)?\bMQ-?2\b(?:\s*\([^)]*\))?/gi, vi ? 'cảm biến khói' : 'smoke sensor')
    .replace(/(?:cảm biến\s+|sensor\s+)?\bMQ-?135\b(?:\s*\([^)]*\))?/gi, vi ? 'cảm biến chất lượng khí' : 'air quality sensor')
    .replace(/\b(?:Raw\s*)?ADC\b/gi, vi ? 'chỉ số cảm biến' : 'sensor level')
    .replace(/\(\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?(?:\s*m)?\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[.;•·—–:\-\s]+|[•·—–:\-\s]+$/g, '')
    .trim();

  if (!cleaned && isStrangerAlert(alert)) {
    return vi ? 'Robot vừa phát hiện có người lạ trong khu vực.' : 'A stranger was spotted in your home.';
  }
  return cleaned;
}

export function formatAlertSource(source: string | null | undefined, vi: boolean): string {
  const code = (source || '').trim().toUpperCase();
  switch (code) {
    case 'ROBOT':
      return 'Robot';
    case 'SENSOR_THRESHOLD':
    case 'ENVIRONMENT':
    case 'SENSOR':
      return vi ? 'Cảm biến an toàn' : 'Safety sensor';
    case 'FIRE_AI':
    case 'FIRE':
      return vi ? 'Cảnh báo cháy & khói' : 'Fire & smoke detection';
    case 'FACE_RECOGNITION':
    case 'VISION':
    case 'AI':
      return vi ? 'Camera nhận diện' : 'Smart camera';
    case 'MISSION':
    case 'NAVIGATION':
    case 'PATROL':
      return vi ? 'Tuần tra' : 'Patrol';
    case 'SYSTEM':
    case 'BACKEND':
    case 'MANUAL':
    case '':
      return vi ? 'Hệ thống' : 'System';
    default:
      return vi ? 'Hệ thống' : 'System';
  }
}

export function alertAreaLabel(alert: AlertDisplayInput, vi: boolean): string | null {
  if (alert.locationStatus === 'PENDING') return vi ? 'Đang xác định khu vực…' : 'Finding the area…';
  const name = asText(alert.zoneNameSnapshot) || asText(alert.location?.zoneName);
  if (name) return alert.locationStatus === 'ESTIMATED'
    ? (vi ? `Khu vực ước tính: ${name}` : `Estimated area: ${name}`)
    : (vi ? `Khu vực: ${name}` : `Area: ${name}`);
  if (isStrangerAlert(alert)) return null;
  if (alert.locationStatus === 'TRANSITION') return vi ? 'Giữa hai khu vực' : 'Between areas';
  if (alert.locationStatus === 'UNNAMED') return vi ? 'Ngoài khu vực đã thiết lập' : 'Outside configured areas';
  return alert.locationStatus === 'UNKNOWN' ? (vi ? 'Khu vực chưa xác định' : 'Area unknown') : null;
}

export function formatMemberStatus(status: string | null | undefined, vi: boolean): string {
  switch ((status || '').trim().toUpperCase()) {
    case 'ACTIVE':
      return vi ? 'Đang hoạt động' : 'Active';
    case 'LEFT':
      return vi ? 'Đã rời nhà' : 'Left';
    case 'REMOVED':
      return vi ? 'Đã xóa' : 'Removed';
    default:
      return vi ? 'Đang hoạt động' : 'Active';
  }
}

export function formatInvitationStatus(
  status: string | null | undefined,
  emailDeliveryStatus: string | null | undefined,
  vi: boolean,
): string {
  const statusCode = (status || '').trim().toUpperCase();
  const statusText =
    statusCode === 'PENDING'
      ? vi ? 'Đang chờ phản hồi' : 'Waiting for response'
      : statusCode === 'ACCEPTED'
      ? vi ? 'Đã tham gia' : 'Accepted'
      : statusCode === 'REJECTED'
      ? vi ? 'Đã từ chối' : 'Declined'
      : statusCode === 'EXPIRED'
      ? vi ? 'Đã hết hạn' : 'Expired'
      : statusCode === 'REVOKED'
      ? vi ? 'Đã thu hồi' : 'Revoked'
      : vi ? 'Đang chờ' : 'Pending';

  const deliveryCode = (emailDeliveryStatus || '').trim().toUpperCase();
  if (!deliveryCode) return statusText;

  const deliveryText =
    deliveryCode === 'SENT' || deliveryCode === 'DELIVERED'
      ? vi ? 'Đã gửi email' : 'Email sent'
      : deliveryCode === 'FAILED'
      ? vi ? 'Chưa gửi được email' : 'Email not delivered'
      : deliveryCode === 'PENDING' || deliveryCode === 'QUEUED'
      ? vi ? 'Đang gửi email' : 'Sending email'
      : '';

  return deliveryText ? `${statusText} · ${deliveryText}` : statusText;
}
