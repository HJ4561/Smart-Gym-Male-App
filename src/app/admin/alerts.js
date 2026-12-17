// Admin → the bell: new notifications and everything that needs attention (signups to approve,
// approvals waiting, payments to review, low stock…), each linking to where it is handled.
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAdminAlerts } from '../../components/admin/AdminChrome';
import { notificationsService } from '../../services/notificationsService';
import { appPath } from '../../utils/links';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Section, Empty, Icon, LinkText, C, S } from '../../ui';

export default function AdminAlerts() {
  const router = useRouter();
  const { alerts, news, reload } = useAdminAlerts();
  const go = (p) => { const t = appPath(p); if (t) router.push(t); };
  const openNews = async (n) => { try { await notificationsService.markRead(n.id); } catch { /* ignore */ } reload(); go(n.action_path); };
  const clearNews = async () => { try { await notificationsService.markAllRead(); } catch { /* ignore */ } reload(); };
  return (
    <Screen onRefresh={reload} refreshing={false}>
      {news.length ? (
        <Section title={tl('New')} action={<LinkText onPress={clearNews}>{tl('Mark all read')}</LinkText>}>
          <View style={{ gap: 6 }}>
            {news.map((n) => (
              <Card key={n.id} onPress={() => openNews(n)} style={{ flexDirection: 'row', gap: S.sm, padding: 12 }}>
                <Icon name={n.icon || 'notifications'} color={C.primary} />
                <View style={{ flex: 1 }}><Txt v="titleMd">{n.title}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{n.message}</Txt></View>
              </Card>
            ))}
          </View>
        </Section>
      ) : null}
      <Button small variant="outline" title={`${tl('See all notifications')} →`} onPress={() => router.push('/admin/notifications')} style={{ alignSelf: 'flex-start', marginBottom: S.md }} />
      <Section title={tl('Needs attention')}>
        {!alerts.items?.length ? <Empty icon="task-alt" title={tl('All caught up — nothing waiting.')} /> : (
          <View style={{ gap: 6 }}>
            {alerts.items.map((a) => (
              <Card key={a.key} onPress={() => go(a.path)} accent={a.priority === 'high' ? 'bad' : undefined} style={{ flexDirection: 'row', gap: S.sm, padding: 12 }}>
                <Icon name={a.icon || 'warning'} color={a.priority === 'high' ? C.error : C.warning} />
                <View style={{ flex: 1 }}>
                  <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd" style={{ flex: 1 }}>{a.title}</Txt><Badge label={String(a.count)} tone={a.priority === 'high' ? 'bad' : 'warn'} /></Row>
                  <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{a.message}</Txt>
                </View>
              </Card>
            ))}
          </View>
        )}
      </Section>
    </Screen>
  );
}
