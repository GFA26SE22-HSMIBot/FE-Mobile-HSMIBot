import { authApi } from './authApi';
import { getApiBaseUrl } from './apiConfig';
import { authStorage } from './authStorage';

export interface RobotCameraStatus {
  available: boolean;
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

function unwrapData<T>(json: any): T {
  return (json && typeof json === 'object' && 'data' in json ? json.data : json) as T;
}

export const robotApi = {
  async getCameraStatus(robotId: number, signal?: AbortSignal): Promise<RobotCameraStatus> {
    const res = await authApi.authFetch(`/api/robots/${robotId}/camera/status`, { method: 'GET', signal });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(json?.message || `Camera unavailable (${res.status})`);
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
    if (!res.ok) return [];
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
};
