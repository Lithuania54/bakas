import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';

import { supabase } from './supabase';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
  });
}

/** Tapping a price alert opens that station. */
export function listenForNotificationTaps() {
  if (Platform.OS === 'web') return () => {};
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    const id = r.notification.request.content.data?.stationId;
    if (typeof id === 'string') router.push({ pathname: '/station/[id]', params: { id } });
  });
  return () => sub.remove();
}

export type PushResult = 'ok' | 'denied' | 'unavailable';

/** Ask for permission and store this device's Expo push token for the signed-in user. */
export async function registerForPush(): Promise<PushResult> {
  if (Platform.OS === 'web' || !Device.isDevice) return 'unavailable';
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', { name: 'Kainos', importance: Notifications.AndroidImportance.HIGH, lightColor: '#FFC21A' });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return 'denied';
  const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
  if (!projectId) return 'unavailable'; // set once the app is linked to EAS (eas init)
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  const { error } = await supabase.from('push_tokens').upsert({ token, platform: Platform.OS, updated_at: new Date().toISOString() });
  return error ? 'unavailable' : 'ok';
}
