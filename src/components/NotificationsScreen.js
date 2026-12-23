// Notifications for every portal: search, category tabs, unread, mark read / all read, remove,
// and the action button that opens the right screen in the app.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { NOTIFICATIONS_CHANGED, notificationsService } from '../services/notificationsService';
import { useApi, useDebounced } from '../hooks/useApi';
import { appPath } from '../utils/links';
import { timeAgo } from '../utils/format';
import { tl } from '../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Chips, SearchBar, Empty, Loading, Icon, IconBtn, Stat, StatGrid, C, S, TONES } from '../ui';
import { toast, confirm } from '../ui/feedback';

const TONE = { workout: 'brand', course: 'brand', recovery: 'info', payment: 'good', achievement: 'warn', nutrition: 'warn', trainer: 'info', shop: 'brand', attendance: 'brand', system: 'neutral' };
const MEMBER_TABS = ['workout', 'course', 'recovery', 'payment', 'achievement', 'nutrition', 'system'];

export default function NotificationsScreen({ base = '/member', categories }) {
  const router = useRouter();
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const search = useDebounced(q);
  const { data, loading, refetch, pull, refreshing } = useApi(() => notificationsService.list({ q: search.trim() || undefined }), [search], { poll: 15000, refreshOn: [NOTIFICATIONS_CHANGED] });
  const { data: unread, refetch: refetchUnread } = useApi(() => notificationsService.unreadCount(), [], { refreshOn: [NOTIFICATIONS_CHANGED] });
  const list = useMemo(() => (Array.isArray(data) ? data : data?.results || []), [data]);
  const unreadCount = unread?.unread_count || 0;
  const cats = categories || [...new Set([...(base === '/member' ? MEMBER_TABS : []), ...list.map((n) => n.category).filter(Boolean)])];
  const shown = cat === 'all' ? list : cat === 'unread' ? list.filter((n) => !n.is_read) : list.filter((n) => n.category === cat);
  const refresh = () => { refetch(); refetchUnread(); };

  const markAll = async () => { try { await notificationsService.markAllRead(); toast.success(tl('All marked as read')); refresh(); } catch { toast.error(tl('Failed to mark all as read')); } };
  const read = async (n) => { if (n.is_read) return; try { await notificationsService.markRead(n.id); refresh(); } catch { toast.error(tl('Failed to update')); } };
  const remove = async (id) => {
    if (!(await confirm({ title: tl('Remove notification'), confirmText: tl('Remove'), destructive: true, message: tl('Remove this notification?') }))) return;
    try { await notificationsService.remove(id); toast.success(tl('Notification removed')); refresh(); } catch { toast.error(tl('Failed to remove')); } };
  const open = (n) => {
    read(n);
    let p = n.action_path;
    if (p && base === '/member' && !/^\/(dashboard|admin|coach|desk|shop|nutrition|member)/.test(p)) p = `/dashboard${p.startsWith('/') ? '' : '/'}${p}`;
    const target = appPath(p);
    if (target) router.push(target);
  };

  const today = new Date().toDateString();
  return (
    <Screen onRefresh={() => { pull(); refetchUnread(); }} refreshing={refreshing}>
      <StatGrid>
        <Stat icon="mark-email-unread" tone={unreadCount ? 'brand' : undefined} label={tl('Unread')} value={unreadCount} />
        <Stat icon="inbox" label={tl('Total')} value={list.length} />
        <Stat icon="priority-high" label={tl('High Priority')} value={list.filter((n) => n.priority === 'high').length} />
        <Stat icon="today" label={tl('Today')} value={list.filter((n) => new Date(n.created_at).toDateString() === today).length} />
      </StatGrid>
      {unreadCount ? <Button small variant="outline" icon="done-all" title={tl('Mark All Read')} onPress={markAll} style={{ alignSelf: 'flex-start', marginBottom: S.sm }} /> : null}
      <SearchBar value={q} onChangeText={setQ} placeholder={tl('Search notifications…')} />
      <Chips value={cat} onChange={setCat} options={[
        { value: 'all', label: tl('All'), count: list.length || undefined },
        { value: 'unread', label: tl('Unread'), count: unreadCount || undefined },
        ...cats.map((c) => ({ value: c, label: tl(c.charAt(0).toUpperCase() + c.slice(1)), count: list.filter((n) => n.category === c).length || undefined })),
      ]} />
      {loading ? <Loading label={tl('Loading notifications...')} /> : !list.length ? <Empty icon="notifications-off" title={tl('All Clear')} text={tl('You have no notifications. Everything is running smoothly.')} />
        : !shown.length ? <Empty icon="filter-alt-off" title={tl('No Matches')} /> : (
          <View style={{ gap: S.sm }}>
            {shown.map((n) => {
              const t = TONES[TONE[n.category] || 'neutral'];
              return (
                <Card key={n.id} onPress={() => (n.action_path ? open(n) : read(n))} accent={!n.is_read ? 'brand' : undefined} style={{ flexDirection: 'row', gap: S.sm, alignItems: 'flex-start' }}>
                  <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={n.icon || 'notifications'} color={t.fg} /></View>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Row gap={6} wrap>
                      <Txt v="titleMd" style={{ flexShrink: 1 }}>{n.title}</Txt>
                      {n.priority === 'high' ? <Badge label={tl('Priority')} tone="bad" /> : null}
                    </Row>
                    <Txt color={C.onSurfaceVariant}>{n.message}</Txt>
                    <Row gap={6}><Icon name="schedule" size={12} /><Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{timeAgo(n.created_at)}</Txt>{n.category ? <Badge label={tl(n.category)} tone="neutral" /> : null}</Row>
                    {n.action_label && appPath(n.action_path?.startsWith('/') && base === '/member' && !/^\/(dashboard|admin|coach|desk|shop|nutrition)/.test(n.action_path) ? `/dashboard${n.action_path}` : n.action_path)
                      ? <Txt v="labelMd" color={C.primary} upper style={{ marginTop: 2 }}>{n.action_label} →</Txt> : null}
                  </View>
                  <View>
                    {!n.is_read ? <IconBtn icon="drafts" size={18} onPress={() => read(n)} label={tl('Mark as read')} /> : null}
                    <IconBtn icon="close" size={18} onPress={() => remove(n.id)} label={tl('Remove')} />
                  </View>
                </Card>
              );
            })}
          </View>
        )}
    </Screen>
  );
}
