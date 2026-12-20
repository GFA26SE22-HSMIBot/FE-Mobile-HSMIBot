import { authApi } from './authApi';
import { RuntimeApiError } from './runtimeClient';

export interface AlertEvidence {
  mediaId: number;
  mediaType: 'IMAGE' | 'VIDEO' | string;
  evidenceRole?: string | null;
  contentType?: string | null;
  fileSizeBytes?: number | null;
  thumbnailUrl?: string | null;
  contentUrl?: string | null;
  uploadStatus?: string | null;
}

export interface AlertItem {
  location?: { houseId?: number | null; zoneName?: string | null } | null;
  id: number;
  type: string;
  severity: string;
  title: string;
  message: string;
  source: string;
  status: string;
  createdAt: string;
  firstDetectedAt?: string | null;
  readAt: string | null;
  zoneNameSnapshot?: string | null;
  locationStatus?: string | null;
  location?: { zoneName?: string | null } | null;
  evidence?: AlertEvidence[];
  severityHistory?: {
    previousSeverity: string | null;
    newSeverity: string;
    changedAt: string;
  }[];
}

export interface AlertPage {
  content: AlertItem[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  first?: boolean;
  last?: boolean;
}

export interface AlertQuery {
  houseId?: number;
  type?: string;
  severity?: string;
  status?: string;
  unread?: boolean;
  page?: number;
  size?: number;
  sort?: string;
}

function queryString(params: AlertQuery = {}) {
  const values = Object.entries(params).filter(([, value]) => value !== undefined && value !== null);
  return values.length ? `?${values.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`).join('&')}` : '';
}

async function read<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await authApi.authFetch(path, init);
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new RuntimeApiError(json?.message || 'Không thể tải cảnh báo.', res.status, json?.code);
  return (json && typeof json === 'object' && 'data' in json && json.data !== undefined
    ? json.data
    : json) as T;
}

export interface AlertMediaItem {
  id: number;
  mediaType: 'IMAGE' | 'VIDEO' | string;
  fileName?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
  uploadStatus?: string | null;
  createdAt?: string | null;
}

function bytesToBase64(bytes: Uint8Array): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;
    out += chars[(triplet >> 18) & 63];
    out += chars[(triplet >> 12) & 63];
    out += i + 1 < bytes.length ? chars[(triplet >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? chars[triplet & 63] : '=';
  }
  return out;
}

export const alertApi = {
  async listAlerts(params?: AlertQuery): Promise<AlertPage> {
    const data = await read<any>(`/api/alerts${queryString(params)}`);
    const content = Array.isArray(data?.content) ? data.content : Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
    const totalElements = data?.totalElements ?? content.length;
    return { content, totalElements, totalPages: data?.totalPages ?? 1, size: data?.size ?? 20, number: data?.number ?? data?.page ?? 0 };
  },
  getAlert(id: number) {
    return read<AlertItem>(`/api/alerts/${id}`);
  },
  markAlertRead(id: number) {
    return read<AlertItem>(`/api/alerts/${id}/read`, { method: 'PUT' });
  },
  markAlertUnread(id: number) { return read<AlertItem>(`/api/alerts/${id}/read`, { method: 'DELETE' }); },
  async markAllAlertsRead(houseId?: number): Promise<number> {
    const qs = typeof houseId === 'number' ? `?houseId=${houseId}` : '';
    const res = await authApi.authFetch(`/api/alerts/read-all${qs}`, { method: 'PUT' });
    if (res.ok) {
      const json = await res.json().catch(() => null);
      return Number(json?.markedCount ?? json?.data?.markedCount ?? 0);
    }
    if (res.status !== 404 && res.status !== 405) {
      const json = await res.json().catch(() => null);
      throw new Error(json?.message || 'Không thể đánh dấu tất cả đã đọc.');
    }
    // Fallback when deployed BE does not yet expose PUT /api/alerts/read-all
    let totalMarked = 0;
    for (let guard = 0; guard < 10; guard++) {
      const page = await alertApi.listAlerts({ houseId, unread: true, page: 0, size: 50 });
      if (!page.content.length) break;
      await Promise.all(page.content.map((a) => alertApi.markAlertRead(a.id)));
      totalMarked += page.content.length;
      if (page.content.length < 50) break;
    }
    return totalMarked;
  },
  async getAlertMedia(alertId: number): Promise<AlertMediaItem[]> {
    const res = await authApi.authFetch(`/api/media/alert/${alertId}`, { method: 'GET' });
    const json = await res.json().catch(() => null);
    if (!res.ok) return [];
    const data = json && typeof json === 'object' && 'data' in json ? json.data : json;
    return Array.isArray(data) ? data : [];
  },
  async fetchMediaDataUri(
    mediaId: number,
    fallbackMime = 'image/jpeg',
    preferThumbnail = false
  ): Promise<string | null> {
    // Try thumbnail first for list previews, or full content first for detail inspection.
    const paths = preferThumbnail
      ? [`/api/media/${mediaId}/thumbnail`, `/api/media/${mediaId}/content`]
      : [`/api/media/${mediaId}/content`, `/api/media/${mediaId}/thumbnail`];
    for (const path of paths) {
      const res = await authApi.authFetch(path, { method: 'GET' }).catch(() => null);
      if (res && res.ok) {
        const mime = res.headers.get('content-type') || fallbackMime;
        const buf = await res.arrayBuffer();
        if (buf.byteLength > 0) {
          return `data:${mime};base64,${bytesToBase64(new Uint8Array(buf))}`;
        }
      }
    }
    // 2. Fallback to signed download URL (same as Web FE)
    try {
      const dlRes = await authApi.authFetch(`/api/media/${mediaId}/download-url?ttlSeconds=900`, { method: 'GET' });
      if (dlRes.ok) {
        const json = await dlRes.json().catch(() => null);
        const url = json?.url || json?.data?.url;
        if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
          return url;
        }
      }
    } catch {
      // Ignore signed URL fallback errors
    }
    return null;
  },
};
