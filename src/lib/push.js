// Phone notifications. After sign-in the app asks permission once, gets this phone's Expo push token and
// gives it to the backend (POST /notifications/devices/); every notification the gym sends then also
// pops up on the phone. Tapping one opens the screen it points to. At sign-out the token is removed so
// the next person on this phone doesn't get the previous account's notifications.
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import api from '../services/api';
import { NOTIFICATIONS_CHANGED } from '../services/notificationsService';
import { emit } from './events';
import { appPath } from '../utils/links';
import { homeFor } from '../utils/roleHome';
import { C } from '../ui/theme';
import { BRAND } from '../variant';

const KEY = 'push_token';
const native = Platform.OS === 'android' || Platform.OS === 'ios';

if (native) {
  // Show notifications that arrive while the app is open, too.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

async function channel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: BRAND,
    importance: Notifications.AndroidImportance.HIGH, // eslint-disable-line import/namespace
    vibrationPattern: [0, 250, 150, 250],
    lightColor: C.primaryContainer,
  });
}

/** Ask permission (once) and register this phone for the signed-in account. Quietly does nothing if refused. */
export async function registerForPush() {
  if (!native) return null;
  try {
    await channel();
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== 'granted') return null;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.post('/notifications/devices/', { token, platform: Platform.OS });
    localStorage.setItem(KEY, token);
    return token;
  } catch (e) {
    console.warn('Push registration failed', e?.message || e);
    return null;
  }
}

/** Called at sign-out, while still signed in. */
export async function unregisterPush() {
  const token = native ? localStorage.getItem(KEY) : null;
  if (!token) return;
  try { await api.delete('/notifications/devices/', { data: { token } }); } catch { /* token expires server-side when the app is gone */ }
  localStorage.removeItem(KEY);
}

/** Mounted once in the root layout: registers the phone, refreshes the bell on arrival, opens tapped ones. */
export function usePush(user) {
  const router = useRouter();
  const [response, setResponse] = useState(null);   // the latest tap (also the one that launched the app)
  const handled = useRef(null);

  useEffect(() => {
    if (user?.id && !user.must_change_password) registerForPush();
  }, [user?.id, user?.must_change_password]);

  useEffect(() => {
    if (!native) return undefined;
    Notifications.getLastNotificationResponseAsync().then((r) => { if (r) setResponse(r); }).catch(() => {});
    const got = Notifications.addNotificationReceivedListener(() => emit(NOTIFICATIONS_CHANGED));
    const tapped = Notifications.addNotificationResponseReceivedListener(setResponse);
    return () => { got.remove(); tapped.remove(); };
  }, []);

  useEffect(() => {
    if (!user || user.must_change_password || !response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = response.notification.request.identifier;
    if (handled.current === id) return;   // each tap opens its screen once
    handled.current = id;
    const data = response.notification.request.content.data || {};
    if (data.notification_id) api.post(`/notifications/${data.notification_id}/read/`).then(() => emit(NOTIFICATIONS_CHANGED)).catch(() => {});
    const base = homeFor(user);
    const target = (data.path && appPath(data.path)) || `${base === '/' ? '' : base}/notifications`;
    setTimeout(() => router.push(target), 300);   // after the guard has put them in their portal
    Notifications.clearLastNotificationResponseAsync().catch(() => {});
  }, [response, user?.id, user?.must_change_password]); // eslint-disable-line react-hooks/exhaustive-deps
}
