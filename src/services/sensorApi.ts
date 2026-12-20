import { authApi } from './authApi';
import { RuntimeApiError } from './runtimeClient';

export interface SensorThresholdConfig {
  warningThreshold: number;
  criticalThreshold: number;
  unit: string;
  enabled: boolean;
}

export interface SensorThresholdItem {
  thresholdId: number;
  metricType: 'TEMPERATURE' | 'HUMIDITY' | 'SMOKE' | 'AIR_QUALITY' | string;
  configuration: SensorThresholdConfig;
}

export interface SensorMetricCatalogItem {
  unit: string;
  sensorType: string;
  minimum: number;
  maximum: number;
}

function unwrap<T>(json: any): T {
  return (json && typeof json === 'object' && 'data' in json ? json.data : json) as T;
}

export type MqSensor = 'MQ2' | 'MQ135';
export interface MqReading {
  sensorType: MqSensor;
  adc: number | null;
  status: string;
  observedAt: string | null;
  policy: { enabled: boolean; warning: number | null; critical: number | null;
    warningClear: number | null; criticalClear: number | null; direction: 'RISE' | 'FALL' | null };
}
export interface MqHistoryPoint { adc: number; status: string; observedAt: string }

async function adcData<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await authApi.authFetch(path, { method: 'GET', signal });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new RuntimeApiError(json?.message || 'Không thể tải dữ liệu ADC.', res.status, json?.code);
  return unwrap<T>(json);
}

export const sensorApi = {
  mqAdc(house: number, robot: number, signal?: AbortSignal) {
    return adcData<MqReading[]>(`/api/houses/${house}/mq-adc/robots/${robot}`, signal);
  },
  mqHistory(house: number, robot: number, sensor: MqSensor, signal?: AbortSignal) {
    return adcData<MqHistoryPoint[]>(`/api/houses/${house}/mq-adc/robots/${robot}/${sensor}/history`, signal);
  },
  async getThresholds(houseId: number, signal?: AbortSignal): Promise<SensorThresholdItem[]> {
    const res = await authApi.authFetch(`/api/houses/${houseId}/sensor-thresholds`, { method: 'GET', signal });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new RuntimeApiError(json?.message || 'Không thể tải ngưỡng cảm biến.', res.status, json?.code);
    }
    const data = unwrap<SensorThresholdItem[]>(json);
    return Array.isArray(data) ? data : [];
  },

  async getMetrics(houseId: number, signal?: AbortSignal): Promise<Record<string, SensorMetricCatalogItem>> {
    const res = await authApi.authFetch(`/api/houses/${houseId}/sensor-metrics`, { method: 'GET', signal });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new RuntimeApiError(json?.message || 'Không thể tải danh mục cảm biến.', res.status, json?.code);
    }
    return unwrap<Record<string, SensorMetricCatalogItem>>(json) || {};
  },
};
