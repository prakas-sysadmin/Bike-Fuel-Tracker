import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ReminderType = 'refuel' | 'service' | 'insurance' | 'pollution';

export type Reminder = {
  id: string;
  type: ReminderType;
  title: string;
  body: string;
  triggerAt: number; // epoch ms
  notificationId?: string;
  createdAt: number;
};

const KEY = 'bft.reminders.v1';

export const TYPE_META: Record<ReminderType, { label: string; icon: any; color: string }> = {
  refuel: { label: 'Refuel', icon: 'gas-station', color: '#00E676' },
  service: { label: 'Service', icon: 'wrench-outline', color: '#00839B' },
  insurance: { label: 'Insurance', icon: 'shield-check-outline', color: '#FFB300' },
  pollution: { label: 'Pollution Certificate', icon: 'leaf', color: '#4DD0E1' },
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensurePermission(): Promise<boolean> {
  const s = await Notifications.getPermissionsAsync();
  if (s.status === 'granted') return true;
  if (!s.canAskAgain) return false;
  const r = await Notifications.requestPermissionsAsync();
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', {
      name: 'Reminders',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  return r.status === 'granted';
}

export async function getReminders(): Promise<Reminder[]> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  try { return JSON.parse(raw); } catch { return []; }
}

async function saveReminders(list: Reminder[]): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(list));
}

export async function scheduleReminder(r: Omit<Reminder, 'notificationId' | 'createdAt'>): Promise<Reminder> {
  const secondsUntil = Math.max(1, Math.round((r.triggerAt - Date.now()) / 1000));
  let notificationId: string | undefined;
  try {
    notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: r.title,
        body: r.body,
        sound: 'default',
        data: { type: r.type, reminderId: r.id },
      },
      trigger: { seconds: secondsUntil, channelId: Platform.OS === 'android' ? 'reminders' : undefined } as any,
    });
  } catch {
    notificationId = undefined;
  }
  const stored: Reminder = { ...r, notificationId, createdAt: Date.now() };
  const list = await getReminders();
  list.push(stored);
  await saveReminders(list);
  return stored;
}

export async function cancelReminder(id: string): Promise<void> {
  const list = await getReminders();
  const t = list.find((x) => x.id === id);
  if (t?.notificationId) {
    try { await Notifications.cancelScheduledNotificationAsync(t.notificationId); } catch {}
  }
  await saveReminders(list.filter((x) => x.id !== id));
}

export function newReminderId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
