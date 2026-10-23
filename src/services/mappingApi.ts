import { authApi } from './authApi';
export interface Point { x: number; y: number; }
export interface MapView { mapId: number; houseId: number; mapName: string; robotMapKey: string; frameId: string; status: string; resolution: number; originX: number; originY: number; originYaw: number; width: number; height: number; imageUrl: string; }
export interface ZoneView { zoneId: number; zoneKey: string; name: string; frameId: string; wallFollowingEnabled: boolean; polygon: Point[]; }
export interface EndpointView { endpointId: number; endpointKey: string; name: string; frameId: string; x: number; y: number; yaw: number; }
async function read<T>(path: string): Promise<T> { const res = await authApi.authFetch(path); const json = await res.json().catch(() => null); if (!res.ok) throw new Error(json?.message || 'Không thể tải bản đồ.'); return json?.data as T; }
export const mappingApi = {
  getMap(houseId: number) { return read<MapView>(`/api/houses/${houseId}/map`); },
  listZones(mapId: number) { return read<ZoneView[]>(`/api/maps/${mapId}/zones`); },
  listEndpoints(mapId: number) { return read<EndpointView[]>(`/api/maps/${mapId}/endpoints`); },
};
