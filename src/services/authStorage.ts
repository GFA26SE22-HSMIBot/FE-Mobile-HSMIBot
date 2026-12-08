import AsyncStorage from '@react-native-async-storage/async-storage';
import { BackendAccount, MobileUserProfile } from '../types';

const ACCESS_TOKEN_KEY = 'hsmibot_mobile_access_token';
const REFRESH_TOKEN_KEY = 'hsmibot_mobile_refresh_token';
const USER_KEY = 'hsmibot_mobile_user_profile';
const ACCOUNT_KEY = 'hsmibot_mobile_backend_account';
const selectedHouseKey = (accountId: number, serverUrl: string) =>
  `hsmibot_mobile_selected_house:${encodeURIComponent(serverUrl)}:${accountId}`;

export const authStorage = {
  async getAccessToken(): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(ACCESS_TOKEN_KEY);
    } catch {
      return null;
    }
  },

  async setAccessToken(token: string): Promise<void> {
    try {
      await AsyncStorage.setItem(ACCESS_TOKEN_KEY, token);
    } catch (e) {
      console.warn('Failed to save access token', e);
    }
  },

  async getRefreshToken(): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(REFRESH_TOKEN_KEY);
    } catch {
      return null;
    }
  },

  async setRefreshToken(token: string): Promise<void> {
    try {
      await AsyncStorage.setItem(REFRESH_TOKEN_KEY, token);
    } catch (e) {
      console.warn('Failed to save refresh token', e);
    }
  },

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

  async clearAll(): Promise<void> {
    try {
      await AsyncStorage.multiRemove([
        ACCESS_TOKEN_KEY,
        REFRESH_TOKEN_KEY,
        USER_KEY,
        ACCOUNT_KEY,
      ]);
    } catch (e) {
      console.warn('Failed to clear auth storage', e);
    }
  },
};
