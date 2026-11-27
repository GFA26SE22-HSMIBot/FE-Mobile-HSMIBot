/**
 * Chuẩn hóa chuỗi thời gian từ Backend (UTC) sang giờ Việt Nam (UTC+7 / Asia/Ho_Chi_Minh).
 * Backend trả về LocalDateTime không có hậu tố 'Z' (ví dụ "2026-11-27T03:23:40"),
 * nên cần ép chuẩn UTC ('Z') trước khi định dạng sang múi giờ địa phương.
 */
export function parseBackendDate(value?: string | number | Date | null): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const str = String(value).trim();
  if (!str) return null;

  const isIsoWithoutTz = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(str);
  const normalizedStr = isIsoWithoutTz ? `${str}Z` : str;
  const d = new Date(normalizedStr);
  if (!Number.isNaN(d.getTime())) return d;

  const fallback = new Date(str);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

const VN_TZ = 'Asia/Ho_Chi_Minh';

export function formatDateTime(value?: string | number | Date | null, vi = true): string {
  const date = parseBackendDate(value);
  if (!date) return '—';
  try {
    return date.toLocaleString(vi ? 'vi-VN' : 'en-GB', {
      timeZone: VN_TZ,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    const shifted = new Date(date.getTime() + 7 * 3600 * 1000);
    return shifted.toISOString().replace('T', ' ').slice(0, 19);
  }
}

export function formatTimeOnly(value?: string | number | Date | null, vi = true): string {
  const date = parseBackendDate(value);
  if (!date) return '—';
  try {
    return date.toLocaleTimeString(vi ? 'vi-VN' : 'en-GB', {
      timeZone: VN_TZ,
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    const shifted = new Date(date.getTime() + 7 * 3600 * 1000);
    return shifted.toISOString().slice(11, 16);
  }
}
