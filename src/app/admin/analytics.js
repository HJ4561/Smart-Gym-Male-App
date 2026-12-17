// Admin → Insights: membership health, visits, what needs attention (with a link to act on it),
// new and lapsed members per month.
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApi } from '../../hooks/useApi';
import { adminService } from '../../services/adminService';
import { appPath } from '../../utils/links';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Badge, Section, Loading, Icon, Stat, StatGrid, Empty, C, S } from '../../ui';
import { Bars } from '../../ui/charts';

const PRIORITY = { high: 'brand', medium: 'warn', low: 'neutral' };

export default function AdminAnalytics() {
  const router = useRouter();
  const { data: k, loading, pull, refreshing } = useApi(() => adminService.analyticsKPIs(), []);
  const { data: growth, refetch: r2 } = useApi(() => adminService.analyticsGrowth(), [], { showError: false });
  const { data: insights, loading: iLoading, refetch: r3 } = useApi(() => adminService.aiInsights(), [], { showError: false });
  const months = Array.isArray(growth) ? growth : [];
  const list = Array.isArray(insights) ? insights : [];
  return (
    <Screen onRefresh={() => { pull(); r2(); r3(); }} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('How the membership is doing and what needs attention — worked out from live data.')}</Txt>
      {loading && !k ? <Loading /> : (
        <StatGrid>
          <Stat icon="group" tone="good" label={tl('Active members')} value={k?.active_members} hint={k?.total_members != null ? tl('of {0} accounts', { 0: k.total_members }) : ''} />
          <Stat icon="person-add" tone="brand" label={tl('New members')} value={k?.new_members_30d} hint={tl('last 30 days')} />
          <Stat icon="person-off" tone="bad" label={tl('Lapsed')} value={k?.lapsed_90d} hint={tl('ended in 90 days, not renewed')} onPress={() => router.push('/admin/members?status=expired')} />
          <Stat icon="directions-run" tone="info" label={tl('Visited the gym')} value={k?.visit_rate == null ? '—' : `${k.visit_rate}%`} hint={k?.active_visitors_30d != null ? tl('{0} active members, last 30 days', { 0: k.active_visitors_30d }) : ''} />
          <Stat icon="door-front" label={tl('Visits')} value={k?.visits_30d} hint={tl('last 30 days')} />
          <Stat icon="timer" tone="warn" label={tl('Average visit')} value={k?.avg_visit_minutes == null ? '—' : tl('{0} min', { 0: k.avg_visit_minutes })} hint={tl('checked-out visits')} />
        </StatGrid>
      )}
      <Section title={tl('Needs attention')} action={<Txt color={C.onSurfaceVariant}>{list.length} {tl(list.length === 1 ? 'item' : 'items')}</Txt>}>
        {iLoading && !insights ? <Loading /> : !list.length ? <Empty icon="task-alt" title={tl('All clear — nothing needs attention right now.')} /> : (
          <View style={{ gap: S.sm }}>
            {list.map((ins, i) => {
              const target = appPath(ins.path);
              return (
                <Card key={i} accent={PRIORITY[ins.priority] || 'neutral'} onPress={target ? () => router.push(target) : undefined} style={{ flexDirection: 'row', gap: S.sm }}>
                  <Icon name={ins.icon || 'insights'} color={C.primary} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd" style={{ flex: 1 }}>{ins.title}</Txt><Badge label={tl(ins.priority || 'low')} tone={PRIORITY[ins.priority] || 'neutral'} /></Row>
                    <Txt color={C.onSurfaceVariant}>{ins.description}</Txt>
                    {ins.action ? <Txt v="labelMd" color={C.primary} upper>{ins.action} →</Txt> : null}
                  </View>
                </Card>
              );
            })}
          </View>
        )}
      </Section>
      <Section title={tl('New members per month')}>
        <Card>{months.some((m) => m.new_members) ? <Bars data={months.map((m) => ({ label: m.short, value: m.new_members }))} /> : <Txt color={C.onSurfaceVariant}>{tl('No sign-ups in the last 12 months.')}</Txt>}</Card>
      </Section>
      <Section title={tl('Memberships lapsed per month')}>
        <Card>{months.some((m) => m.ended) ? <Bars data={months.map((m) => ({ label: m.short, value: m.ended }))} color={C.error} /> : <Txt color={C.onSurfaceVariant}>{tl('No memberships lapsed in the last 12 months.')}</Txt>}</Card>
      </Section>
    </Screen>
  );
}
