import { authApi } from './authApi';

export interface AlertItem {
  id: number;
  type: string;
  severity: string;
  title: string;
  message: string;
  source: string;
  status: string;
  createdAt: string;
  readAt: string | null;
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
  if (!res.ok) throw new Error(json?.message || 'Không thể tải cảnh báo.');
  return json?.data as T;
}

export const alertApi = {
  async listAlerts(params?: AlertQuery): Promise<AlertPage> {
    const data = await read<any>(`/api/alerts${queryString(params)}`);
    const content = Array.isArray(data?.content) ? data.content : Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
    return { content, totalElements: data?.totalElements ?? content.length, totalPages: data?.totalPages ?? 1, size: data?.size ?? 20, number: data?.number ?? data?.page ?? 0 };
  },
  getAlert(id: number) { return read<AlertItem>(`/api/alerts/${id}`); },
  markAlertRead(id: number) { return read<AlertItem>(`/api/alerts/${id}/read`, { method: 'PUT' }); },
  markAlertUnread(id: number) { return read<AlertItem>(`/api/alerts/${id}/read`, { method: 'DELETE' }); },
};
