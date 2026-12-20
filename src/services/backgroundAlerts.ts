import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import * as Notifications from 'expo-notifications';
import { authStorage } from './authStorage';
import { initApiBaseUrl } from './apiConfig';
import { alertApi, type AlertItem } from './alertApi';
import { alertAreaLabel, sanitizeAlertMessage } from './alertDisplay';

const TASK = 'hsmibot-unread-alerts';
const CONTEXT = 'hsmibot_notification_context';
type Context = { accountId: number; houseId: number; server: string; vi: boolean };
const cursorKey = (c: Context) => `alert-cursor:${c.server}:${c.accountId}:${c.houseId}`;
export async function configureBackgroundAlerts(context: Context | null) {
  if (Platform.OS === 'web') return;
  if (context) {
    await AsyncStorage.setItem(CONTEXT, JSON.stringify(context));
    await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 });
  } else {
    await AsyncStorage.removeItem(CONTEXT);
    await BackgroundTask.unregisterTaskAsync(TASK);
  }
}

export async function alertCursor(context: Context, current: number): Promise<number | null> {
  const key = cursorKey(context);
  const previous = await AsyncStorage.getItem(key);
  if (previous === null || current > Number(previous)) await AsyncStorage.setItem(key, String(current));
  return previous === null ? null : Number(previous);
}

export async function notifyAlert(alert: AlertItem, { vi, accountId, houseId, server }: Context) {
  const message = sanitizeAlertMessage(alert, vi);
  const zoneName = alert.zoneNameSnapshot || alert.location?.zoneName;
  const area = zoneName && !message.includes(zoneName) ? alertAreaLabel(alert, vi) : null;
  await Notifications.scheduleNotificationAsync({
    identifier: 'house-alert-' + alert.id,
    content: {
      title: alert.title, body: [area, message].filter(Boolean).join('\n'),
      ...(Platform.OS === 'ios' ? {sound: 'default'} : {}), data: { alertId: alert.id, accountId, houseId, server },
    },
    trigger: Platform.OS === 'android' ? {channelId:'hsmibot-alerts'} : null,
  });
}

const foreground = () => AppState.currentState === 'active';
if (Platform.OS !== 'web') TaskManager.defineTask(TASK, async () => {
  const { Success, Failed } = BackgroundTask.BackgroundTaskResult;
  try {
    if (foreground()) return Success;
    const raw = await AsyncStorage.getItem(CONTEXT);
    if (!raw || !(await Notifications.getPermissionsAsync()).granted) return Success;
    const c: Context = JSON.parse(raw);
    if ((await authStorage.getBackendAccount())?.accountId !== c.accountId ||
        (await initApiBaseUrl()) !== c.server || !await authStorage.getRefreshToken()) return Success;
    // The alerts endpoint checks current house membership and history permission.
    const page = await alertApi.listAlerts({ houseId:c.houseId, unread:true, page:0, size:20, sort:'createdAt,desc' });
    if (foreground() || await AsyncStorage.getItem(CONTEXT) !== raw) return Success;
    const prev = await alertCursor(c, Math.max(0,...page.content.map(a => a.id)));
    if (prev !== null) {
      for (const alert of page.content.filter(a => a.id > prev).reverse()) {
        if (await AsyncStorage.getItem(CONTEXT) !== raw) break;
        await notifyAlert(alert, c);
      }
    }
    return Success;
  } catch { return Failed; }
});
