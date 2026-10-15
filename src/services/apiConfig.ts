import { Platform } from 'react-native';

/**
 * Cấu hình URL Backend HSMIBot cho ứng dụng Mobile
 * - Android Emulator: 10.0.2.2 trỏ về localhost máy tính host
 * - iOS Simulator / Web: localhost:8080
 * - Thiết bị thật: Có thể gán IP LAN (ví dụ: http://192.168.1.x:8080)
 */
export const DEFAULT_API_BASE_URL = Platform.select({
  android: 'http://10.0.2.2:8080',
  default: 'http://localhost:8080',
});

let customBaseUrl: string | null = null;

export const setApiBaseUrl = (url: string) => {
  customBaseUrl = url.replace(/\/+$/, '');
};

export const getApiBaseUrl = (): string => {
  return customBaseUrl || DEFAULT_API_BASE_URL;
};
