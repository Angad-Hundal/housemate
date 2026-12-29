import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications/build/NotificationChannelManager.types';
import { Platform } from 'react-native';
import { supabase } from './supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function enableReminders(): Promise<string | null> {
  if (!Device.isDevice) throw new Error('Push notifications require a physical device.');
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', {
      name: 'Reminders',
      importance: AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
    });
  }
  const existing = await Notifications.getPermissionsAsync();
  let finalStatus = existing.status;
  if (existing.status !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    finalStatus = requested.status;
  }
  if (finalStatus !== 'granted') throw new Error('Notification permission was not granted.');

  const projectId = (Constants.expoConfig?.extra as { easProjectId?: string } | undefined)?.easProjectId;
  const token = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;
  const { error } = await supabase.rpc('register_push_token', { p_token: token });
  if (error) throw error;
  return token;
}

export async function disableReminders(token: string | null): Promise<void> {
  if (!token) return;
  await supabase.from('push_tokens').delete().eq('token', token);
}
