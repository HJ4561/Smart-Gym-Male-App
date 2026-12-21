// src/components/Portal.js — the frame every portal shares: bottom tabs, a header with the
// notification bell, and the "More" menu (every page of the portal, the account, language, sign out).
import { useCallback, useEffect, useState } from 'react';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { BRAND, FEMALE } from '../variant';
import { Linking, Pressable, Text, View } from 'react-native';
import { Stack, Tabs, useFocusEffect, useRouter } from 'expo-router';
import { notificationsService, NOTIFICATIONS_CHANGED } from '../services/notificationsService';
import { on } from '../lib/events';
import { useAuth } from '../context/auth';
import { Avatar, Icon, IconBtn, Screen, Txt, Card, Row, C, F, S, T, brand } from '../ui';
import { confirm } from '../ui/feedback';
import LangToggle from './LangToggle';
import { tl, isAr } from '../i18n';

export const headerOptions = {
  headerStyle: { backgroundColor: C.surfaceLowest },
  headerTintColor: C.onSurface,
  headerTitleStyle: { fontFamily: F.head, fontSize: 22, color: C.onSurface },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: C.surface },
  headerBackButtonDisplayMode: 'minimal',
};

/** Unread notifications, refreshed every 30 s and whenever notifications change. */
export function useUnread() {
  const [n, setN] = useState(0);
  const load = useCallback(async () => {
    try { const d = await notificationsService.unreadCount(); setN(d?.unread ?? d?.count ?? d?.unread_count ?? 0); } catch { /* offline */ }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => {
    const off = on(NOTIFICATIONS_CHANGED, load);
    const id = setInterval(load, 30000);
    return () => { off(); clearInterval(id); };
  }, [load]);
  return n;
}

export function Bell({ base }) {
  const router = useRouter();
  const n = useUnread();
  return <IconBtn icon="notifications" color={C.onSurface} badge={n} label={tl('Notifications')} onPress={() => router.push(`${base}/notifications`)} style={{ marginEnd: 6 }} />;
}

/** The portal's stack (tabs + every page pushed over them). */
export function PortalStack({ base, titles = {}, headerRight }) {
  return (
    <Stack screenOptions={{ ...headerOptions, headerRight: headerRight || (() => <Bell base={base} />) }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      {Object.entries(titles).map(([name, title]) => <Stack.Screen key={name} name={name} options={{ title }} />)}
    </Stack>
  );
}

/** Bottom tabs. tabs: [{ name, title, icon, hidden? }] */
export function PortalTabs({ base, tabs, title, headerRight }) {
  return (
    <Tabs
      screenOptions={{
        ...headerOptions,
        headerTitleAlign: 'left',
        headerRight: headerRight || (() => <Bell base={base} />),
        tabBarStyle: { backgroundColor: C.surfaceLowest, borderTopColor: C.surfaceHigh, height: 64, paddingTop: 6, paddingBottom: 8 },
        tabBarActiveTintColor: C.primary,
        tabBarInactiveTintColor: C.onSurfaceVariant,
        tabBarLabelStyle: { fontFamily: F.bold, fontSize: 10, letterSpacing: isAr ? 0 : 0.4 },
        sceneStyle: { backgroundColor: C.surface },
      }}
    >
      {tabs.map((t) => (
        <Tabs.Screen key={t.name} name={t.name}
          options={{
            title: t.title,
            headerTitle: t.headerTitle || (t.name === 'index' ? title : t.title),
            href: t.hidden ? null : undefined,
            tabBarBadge: t.badge ? (t.badge > 99 ? '99+' : t.badge) : undefined,
            tabBarBadgeStyle: { backgroundColor: C.primaryContainer, color: C.onPrimaryContainer, fontSize: 10 },
            tabBarIcon: ({ color }) => <Icon name={t.icon} color={color} size={23} />,
          }} />
      ))}
    </Tabs>
  );
}

function MenuItem({ item, onPress, badge }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, paddingHorizontal: 4, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ width: 36, height: 36, borderRadius: 8, backgroundColor: brand(0.12), alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={item.icon} size={20} color={C.primary} />
      </View>
      <Text style={[T.titleMd, { color: C.onSurface, flex: 1, textAlign: isAr ? 'right' : 'left' }]}>{item.label}</Text>
      {badge ? <View style={{ minWidth: 22, paddingHorizontal: 6, height: 20, borderRadius: 10, backgroundColor: C.primaryContainer, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.onPrimaryContainer, fontFamily: F.bold, fontSize: 11 }}>{badge > 99 ? '99+' : badge}</Text></View> : null}
      <Icon name={isAr ? 'chevron-left' : 'chevron-right'} size={22} color={C.outline} />
    </Pressable>
  );
}

/** groups: [{ label, items: [{ label, icon, path }] }] */
export function MoreMenu({ groups, portalName, badges = {} }) {
  const router = useRouter();
  const { user, logout } = useAuth();
  const signOut = async () => {
    if (!(await confirm({ title: tl('Sign out'), message: tl('Sign out of Smart Gym on this phone?'), confirmText: tl('Sign out'), destructive: true }))) return;
    await logout();
    router.replace('/login');
  };
  return (
    <Screen>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: S.md, marginBottom: S.lg }}>
        <Avatar uri={user?.avatar_url || user?.avatar || user?.photo_url} name={user?.full_name || user?.email} size={54} />
        <View style={{ flex: 1 }}>
          <Txt v="titleLg" numberOfLines={1}>{user?.full_name || user?.first_name || user?.email}</Txt>
          <Txt color={C.onSurfaceVariant} numberOfLines={1} style={{ fontSize: 12 }}>{user?.email}</Txt>
          <Txt v="labelMd" color={C.primary} upper style={{ marginTop: 4 }}>{portalName}</Txt>
        </View>
      </Card>
      {groups.map((g) => (
        <View key={g.label || 'main'} style={{ marginBottom: S.md }}>
          {g.label ? <Txt v="labelMd" color={C.onSurfaceVariant} upper style={{ marginBottom: 4 }}>{g.label}</Txt> : null}
          <Card style={{ paddingVertical: 2 }}>
            {g.items.map((it) => <MenuItem key={it.path} item={it} badge={badges[String(it.path).split('/')[2]]} onPress={() => (it.url ? Linking.openURL(it.url) : router.push(it.path))} />)}
          </Card>
        </View>
      ))}
      <Card style={{ marginBottom: S.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={10}><Icon name="translate" color={C.primary} /><Txt v="titleMd">{tl('Language')}</Txt></Row>
          <LangToggle />
        </Row>
      </Card>
      <Card onPress={signOut}>
        <Row gap={10}><Icon name="logout" color={C.error} /><Txt v="titleMd" color={C.error}>{tl('Sign out')}</Txt></Row>
      </Card>
      <Txt color={C.outline} style={{ textAlign: 'center', marginTop: S.lg, fontSize: 11 }}>{BRAND} · {FEMALE ? tl('Female gym') : tl('Male gym')} · v{Constants.expoConfig?.version || '1.0.0'}{Updates.isEnabled && !Updates.isEmbeddedLaunch && Updates.createdAt ? ` · ${tl('updated')} ${Updates.createdAt.toISOString().slice(0, 10)}` : ''}</Txt>
    </Screen>
  );
}
