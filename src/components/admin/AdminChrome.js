// The admin console's header extras, as on the website: live gym load, global search, the bell with
// "needs attention" alerts + unread notifications, and the new-item counts per menu section (a
// section counts as seen once it's opened).
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect, usePathname, useRouter } from 'expo-router';
import api from '../../services/api';
import { dashboardService } from '../../services/dashboardService';
import { notificationsService, NOTIFICATIONS_CHANGED } from '../../services/notificationsService';
import { emit, on } from '../../lib/events';
import { tl } from '../../i18n';
import { IconBtn, C, F } from '../../ui';

// ---- new-item counts per section (GET/POST /admin/activity/) ----
let counts = {};
const COUNTS = 'admin:counts';
export async function loadCounts() {
  try { const { data } = await api.get('/admin/activity/'); counts = data || {}; emit(COUNTS, counts); } catch { /* offline */ }
}
export function useAdminCounts() {
  const [c, setC] = useState(counts);
  useEffect(() => {
    const off = on(COUNTS, (x) => setC({ ...x }));
    loadCounts();
    const id = setInterval(loadCounts, 60000);
    return () => { off(); clearInterval(id); };
  }, []);
  return c;
}
/** Marks the opened section as seen (its badge clears). Mounted once in the admin layout. */
export function SeenTracker() {
  const path = usePathname();
  const section = String(path || '').split('/')[2] || '';
  useEffect(() => {
    if (!section || !counts[section]) return;
    api.post('/admin/activity/', { section }).then(() => { counts = { ...counts, [section]: 0 }; emit(COUNTS, counts); }).catch(() => {});
  }, [section]);
  return null;
}

// ---- alerts + unread (the bell) ----
export function useAdminAlerts() {
  const [state, setState] = useState({ alerts: { total: 0, items: [] }, news: [], occ: null });
  const load = useCallback(async () => {
    const [a, o, n] = await Promise.allSettled([api.get('/admin/alerts/'), dashboardService.occupancy(), notificationsService.list({ unread: 'true' })]);
    setState((s) => ({
      alerts: a.status === 'fulfilled' ? a.value.data : s.alerts,
      occ: o.status === 'fulfilled' ? o.value : s.occ,
      news: n.status === 'fulfilled' ? (Array.isArray(n.value) ? n.value : n.value?.results || []).slice(0, 10) : s.news,
    }));
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => {
    const off = on(NOTIFICATIONS_CHANGED, load);
    const id = setInterval(load, 15000);
    return () => { off(); clearInterval(id); };
  }, [load]);
  return { ...state, reload: load };
}

export function AdminHeaderRight() {
  const router = useRouter();
  const { alerts, news, occ } = useAdminAlerts();
  const count = (alerts?.total || 0) + news.length;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginEnd: 4 }}>
      <Pressable onPress={() => router.push('/admin/analytics')} style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: C.surfaceHigh, marginEnd: 2 }}
        accessibilityLabel={occ ? tl('Gym now: {0} of {1} capacity ({2}%)', { 0: occ.current, 1: occ.capacity ?? '—', 2: occ.percent ?? 0 }) : tl('Gym load loading')}>
        <Text style={{ color: C.onSurfaceVariant, fontFamily: F.bold, fontSize: 9 }}>{tl('Gym now')}</Text>
        <Text style={{ color: C.onSurface, fontFamily: F.bold, fontSize: 11 }}>{occ ? (occ.capacity ? `${occ.current}/${occ.capacity} · ${occ.percent}%` : tl('{0} in', { 0: occ.current })) : '—'}</Text>
      </Pressable>
      <IconBtn icon="search" color={C.onSurface} label={tl('Search members, Iqama, orders, machines…')} onPress={() => router.push('/admin/search')} />
      <IconBtn icon="notifications" color={C.onSurface} badge={count} label={tl('Needs attention')} onPress={() => router.push('/admin/alerts')} />
    </View>
  );
}
