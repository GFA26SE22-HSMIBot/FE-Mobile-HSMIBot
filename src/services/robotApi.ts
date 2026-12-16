import { authApi } from './authApi';
import { getApiBaseUrl } from './apiConfig';
import { authStorage } from './authStorage';
import { RuntimeApiError } from './runtimeClient';

export interface RobotCameraStatus {
  available?: boolean;
  cameraConnected?: boolean;
  streamAvailable?: boolean;
  lastFrameAgeMs?: number | null;
  robotId?: number;
  status?: string;
  mode?: string;
  reason?: string;
  errorCode?: string;
  message?: string;
}

export interface LiveRecognitionEvent {
  eventId: number;
  houseId: number;
  robotId: number;
  status: 'KNOWN' | 'VISITOR' | 'UNKNOWN' | 'UNVERIFIED' | string;
  reason?: string | null;
  subjectKind?: string | null;
  subjectId?: number | null;
  displayName?: string | null;
  similarity?: number | null;
  capturedAt?: string | null;
  hasEvidence?: boolean;
}

export interface LiveFireEvent {
  eventId: number;
  houseId: number;
  robotId: number;
  label: string;
  confidence?: number | null;
  status?: string | null;
  capturedAt?: string | null;
  hasEvidence?: boolean;
}

export function bytesToBase64(bytes: Uint8Array): string {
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

function unwrapData<T>(json: any): T {
  return (json && typeof json === 'object' && 'data' in json ? json.data : json) as T;
}

export const robotApi = {
  async getCameraStatus(robotId: number, signal?: AbortSignal): Promise<RobotCameraStatus> {
    const res = await authApi.authFetch(`/api/robots/${robotId}/camera/status`, { method: 'GET', signal });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new RuntimeApiError(json?.message || 'Camera trên Robot hiện chưa sẵn sàng.', res.status, json?.code);
    }
    return unwrapData<RobotCameraStatus>(json);
  },

  async openCameraStream(robotId: number, signal?: AbortSignal): Promise<Response> {
    return authApi.authFetch(`/api/robots/${robotId}/camera/stream`, {
      method: 'GET',
      signal,
      headers: { Accept: 'multipart/x-mixed-replace, image/jpeg' },
    });
  },

  async getCameraStreamSource(robotId: number): Promise<{ uri: string; headers: Record<string, string> }> {
    const token = await authStorage.getAccessToken();
    const base = getApiBaseUrl().replace(/\/$/, '');
    return {
      uri: `${base}/api/robots/${robotId}/camera/stream`,
      headers: {
        'X-Client-Type': 'mobile',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    };
  },

  async listLiveRecognitionEvents(houseId: number, limit = 12, signal?: AbortSignal): Promise<LiveRecognitionEvent[]> {
    const res = await authApi.authFetch(`/api/houses/${houseId}/live-recognition/events?limit=${limit}`, { method: 'GET', signal });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new RuntimeApiError(json?.message || 'Không thể tải lịch sử nhận diện.', res.status, json?.code);
    }
    const data = unwrapData<any>(json);
    return Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : Array.isArray(data?.content) ? data.content : [];
  },

  async listLiveFireEvents(houseId: number, limit = 12, signal?: AbortSignal): Promise<LiveFireEvent[]> {
    const res = await authApi.authFetch(`/api/houses/${houseId}/live-fire/events?limit=${limit}`, { method: 'GET', signal });
    const json = await res.json().catch(() => null);
    if (!res.ok) return [];
    const data = unwrapData<any>(json);
    return Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : Array.isArray(data?.content) ? data.content : [];
  },

  async fetchLiveRecognitionEvidenceDataUri(houseId: number, eventId: number, signal?: AbortSignal): Promise<string | null> {
    const res = await authApi.authFetch(
      `/api/houses/${houseId}/live-recognition/events/${eventId}/evidence`,
      { method: 'GET', signal }
    );
    if (!res.ok) return null;
    const mime = res.headers.get('content-type') || 'image/jpeg';
    const buf = await res.arrayBuffer();
    return `data:${mime};base64,${bytesToBase64(new Uint8Array(buf))}`;
  },
};
