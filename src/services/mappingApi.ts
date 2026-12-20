import { authApi } from './authApi';
import { bytesToBase64 } from './robotApi';

export interface Point { x: number; y: number; }
export interface MapView {
  mapId: number;
  houseId: number;
  mapName: string;
  robotMapKey: string;
  frameId: string;
  status: string;
  resolution: number;
  originX: number;
  originY: number;
  originYaw: number;
  width: number;
  height: number;
  imageUrl: string;
  imageSha256?: string | null;
}
export interface ZoneView {
  zoneType?: string;
  zoneId: number;
  zoneKey: string;
  name: string;
  frameId: string;
  wallFollowingEnabled: boolean;
  polygon: Point[];
}
export interface EndpointView {
  zoneId?: number | null;
  navigationBlocked?: boolean;
  endpointType?: string;
  endpointId: number;
  endpointKey: string;
  name: string;
  frameId: string;
  x: number;
  y: number;
  yaw: number;
}

const mapByIdCache = new Map<number, MapView>();
const mapImageCache = new Map<number, string>();

async function read<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await authApi.authFetch(path, { signal });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(json?.message || 'Không thể tải bản đồ.'), { code: json?.code });
  return json?.data as T;
}

export const mappingApi = {
  getCachedMapById(mapId: number): MapView | null {
    return mapByIdCache.get(mapId) ?? null;
  },
  getCachedMapImageDataUri(mapId: number): string | null {
    return mapImageCache.get(mapId) ?? null;
  },
  getMap(houseId: number, signal?: AbortSignal) {
    return read<MapView>(`/api/houses/${houseId}/map`, signal);
  },
  async getMapById(mapId: number, signal?: AbortSignal): Promise<MapView> {
    const cached = mapByIdCache.get(mapId);
    if (cached) return cached;
    const data = await read<MapView>(`/api/maps/${mapId}`, signal);
    mapByIdCache.set(mapId, data);
    return data;
  },
  async getMapImageDataUri(mapId: number, signal?: AbortSignal): Promise<string | null> {
    const cached = mapImageCache.get(mapId);
    if (cached) return cached;
    const res = await authApi.authFetch(`/api/maps/${mapId}/image`, { method: 'GET', signal });
    if (!res.ok) return null;
    const mime = res.headers.get('content-type') || 'image/png';
    const buf = await res.arrayBuffer();
    if (buf.byteLength === 0) return null;
    const uri = `data:${mime};base64,${bytesToBase64(new Uint8Array(buf))}`;
    mapImageCache.set(mapId, uri);
    return uri;
  },
  listZones(mapId: number, signal?: AbortSignal) {
    return read<ZoneView[]>(`/api/maps/${mapId}/zones`, signal);
  },
  listEndpoints(mapId: number, signal?: AbortSignal) {
    return read<EndpointView[]>(`/api/maps/${mapId}/endpoints`, signal);
  },
};
