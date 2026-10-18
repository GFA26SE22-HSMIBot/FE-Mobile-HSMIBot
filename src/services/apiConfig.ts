import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SERVER_URL_STORAGE_KEY = 'hsmibot_custom_server_url';

/**
 * Cấu hình URL Backend HSMIBot cho ứng dụng Mobile
 * Thứ tự ưu tiên:
 * 1. customBaseUrl: Được lưu trong AsyncStorage (khi người dùng đổi URL trên UI)
 * 2. process.env.EXPO_PUBLIC_API_URL: Được cấu hình từ file .env
 * 3. Fallback theo nền tảng:
 *    - Android Emulator: 10.0.2.2:8080
 *    - iOS / Web / Default: localhost:8080
 */
declare const process: {
  env: {
    [key: string]: string | undefined;
    EXPO_PUBLIC_API_URL?: string;
  };
};

const envApiUrl = typeof process !== 'undefined' ? process.env.EXPO_PUBLIC_API_URL : undefined;

export const DEFAULT_API_BASE_URL: string = (
  envApiUrl && envApiUrl.trim()
    ? envApiUrl.trim().replace(/\/+$/, '')
    : Platform.select({
        android: 'http://10.0.2.2:8080',
        default: 'http://localhost:8080',
      })
) || 'http://localhost:8080';

let activeBaseUrl: string = DEFAULT_API_BASE_URL;

/**
 * Khởi tạo Base URL từ AsyncStorage khi ứng dụng bật
 */
export const initApiBaseUrl = async (): Promise<string> => {
  try {
    const saved = await AsyncStorage.getItem(SERVER_URL_STORAGE_KEY);
    if (saved && saved.trim()) {
      activeBaseUrl = saved.trim().replace(/\/+$/, '');
      return activeBaseUrl;
    }
  } catch {
    // Bỏ qua lỗi đọc AsyncStorage
  }
  activeBaseUrl = DEFAULT_API_BASE_URL;
  return activeBaseUrl;
};

/**
 * Cập nhật Base URL và lưu bền vững vào AsyncStorage
 */
export const setApiBaseUrl = async (url: string): Promise<string> => {
  const clean = url.trim().replace(/\/+$/, '');
  activeBaseUrl = clean || DEFAULT_API_BASE_URL;
  try {
    if (clean) {
      await AsyncStorage.setItem(SERVER_URL_STORAGE_KEY, clean);
    } else {
      await AsyncStorage.removeItem(SERVER_URL_STORAGE_KEY);
    }
  } catch (e) {
    console.warn('Failed to save custom server URL', e);
  }
  return activeBaseUrl;
};

/**
 * Khôi phục về Base URL mặc định (từ .env hoặc fallback platform)
 */
export const resetApiBaseUrl = async (): Promise<string> => {
  activeBaseUrl = DEFAULT_API_BASE_URL;
  try {
    await AsyncStorage.removeItem(SERVER_URL_STORAGE_KEY);
  } catch {
    // ignore
  }
  return activeBaseUrl;
};

/**
 * Lấy URL hiện hành đang dùng
 */
export const getApiBaseUrl = (): string => {
  return activeBaseUrl;
};
