import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BackendAccount, MobileUserProfile } from '../types';

const ACCESS_TOKEN_KEY = 'hsmibot_mobile_access_token';
const REFRESH_TOKEN_KEY = 'hsmibot_mobile_refresh_token';
const USER_KEY = 'hsmibot_mobile_user_profile';
const ACCOUNT_KEY = 'hsmibot_mobile_backend_account';
const selectedHouseKey = (accountId: number, serverUrl: string) =>
  `hsmibot_mobile_selected_house:${encodeURIComponent(serverUrl)}:${accountId}`;

// Serialize migration, rotation and logout so a late migration cannot restore a removed token.
let queue = Promise.resolve();
function serial<T>(operation: () => Promise<T>): Promise<T> {
  const result = queue.then(operation);
  queue = result.then(() => undefined, () => undefined);
  return result;
}
async function readToken(key: string) {
  if (Platform.OS === 'web') return AsyncStorage.getItem(key);
  const secure = await SecureStore.getItemAsync(key);
  if (secure) return secure;
  const legacy = await AsyncStorage.getItem(key);
  if (legacy) await writeToken(key, legacy);
  return legacy;
}
async function writeToken(key: string, value: string) {
  if (Platform.OS === 'web') return AsyncStorage.setItem(key, value);
  await SecureStore.setItemAsync(key, value);
  await AsyncStorage.removeItem(key);
}

export const authStorage = {
  rotateTokens: (expected: string, access: string, refresh?: string) => serial(async () => {
    if (!access || await readToken(REFRESH_TOKEN_KEY) !== expected) return false;
    if (refresh) await writeToken(REFRESH_TOKEN_KEY, refresh);
    await writeToken(ACCESS_TOKEN_KEY, access);
    return true;
  }),
  getAccessToken: () => serial(() => readToken(ACCESS_TOKEN_KEY)),
  setAccessToken: (value: string) => serial(() => writeToken(ACCESS_TOKEN_KEY, value)),
  getRefreshToken: () => serial(() => readToken(REFRESH_TOKEN_KEY)),
  setRefreshToken: (value: string) => serial(() => writeToken(REFRESH_TOKEN_KEY, value)),

  async getUser(): Promise<MobileUserProfile | null> {
    try {
      const data = await AsyncStorage.getItem(USER_KEY);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  },

  async setUser(user: MobileUserProfile): Promise<void> {
    try {
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch (e) {
      console.warn('Failed to save user profile', e);
    }
  },

  async getBackendAccount(): Promise<BackendAccount | null> {
    try {
      const data = await AsyncStorage.getItem(ACCOUNT_KEY);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  },

  async setBackendAccount(account: BackendAccount): Promise<void> {
    try {
      await AsyncStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
    } catch (e) {
      console.warn('Failed to save backend account', e);
    }
  },

  async getSelectedHouseId(accountId: number, serverUrl: string): Promise<number | null> {
    try {
      const id = Number(await AsyncStorage.getItem(selectedHouseKey(accountId, serverUrl)));
      return Number.isSafeInteger(id) && id > 0 ? id : null;
    } catch {
      return null;
    }
  },

  async setSelectedHouseId(accountId: number, serverUrl: string, houseId: number): Promise<void> {
    try {
      await AsyncStorage.setItem(selectedHouseKey(accountId, serverUrl), String(houseId));
    } catch (e) {
      console.warn('Failed to save selected house', e);
    }
  },

  clearAll: (expected?: string | null) => serial(async () => {
    if (expected !== undefined && await readToken(REFRESH_TOKEN_KEY) !== expected) return false;
    await Promise.all([
      AsyncStorage.multiRemove([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, USER_KEY, ACCOUNT_KEY]),
      ...(Platform.OS === 'web' ? [] : [ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY].map(key => SecureStore.deleteItemAsync(key))),
    ]);
    return true;
  }),
};
