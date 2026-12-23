// Admin → Dashboard: period (7D / 30D / 90D / YTD), scorecards, check-ins by hour (today vs 30-day
// average), where revenue comes from, busy zones, facility load, recent platform events, export CSV.
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApi } from '../../../hooks/useApi';
import { adminService } from '../../../services/adminService';
import { downloadAndShare } from '../../../lib/files';
import { formatSAR } from '../../../utils/money';
import { tl } from '../../../i18n';
import { Screen, Card, Txt, Label, Row, Button, Badge, Chips, Section, Empty, Loading, Stat, StatGrid, Progress, LinkText, C, S } from '../../../ui';
import { Bars, ShareBars } from '../../../ui/charts';
import { toast, toastError } from '../../../ui/feedback';
import ClockCard from '../../../components/ClockCard';

const RANGES = [{ value: '7d', label: tl('7D') }, { value: '30d', label: tl('30D') }, { value: '90d', label: tl('90D') }, { value: 'ytd', label: tl('YTD') }];

export default function AdminDashboard() {
  const router = useRouter();
  const [range, setRange] = useState('30d');
  const [exporting, setExporting] = useState(false);
  const { data: o, loading, refetch: r1, refreshing, pull } = useApi(() => adminService.overview(range), [range], { poll: 60000 });
  const { data: flow, refetch: r2 } = useApi(() => adminService.flowAndRevenue(range), [range], { showError: false });
  const { data: heat, refetch: r3 } = useApi(() => adminService.arenaHeatmap(), [], { showError: false });
  const { data: audit, refetch: r4 } = useApi(() => adminService.auditFeed(20), [], { showError: false });
  const { data: nodes, refetch: r5 } = useApi(() => adminService.facilityNodes(), [], { showError: false });
  const refresh = () => { pull(); r2(); r3(); r4(); r5(); };
  const exportCsv = async () => {
    setExporting(true);
    try { await downloadAndShare('/admin/finance/transactions/export/', `smart-gym-transactions-${range}.csv`, 'text/csv', { range }); toast.success(tl('Export ready')); } catch (e) { toastError(e, tl('Export failed')); } finally { setExporting(false); }
  };
  const activePct = o?.members?.total > 0 ? Math.round((o.members.active_memberships / o.members.total) * 100) : 0;
  const today = flow?.flow?.today || [];
  const mean = flow?.flow?.rolling_mean || [];
  const peak = today.reduce((best, h) => (h.count > (best?.count ?? 0) ? h : best), null);
  const nodeList = Array.isArray(nodes) ? nodes : nodes?.nodes || [];
  const events = Array.isArray(audit) ? audit : audit?.results || [];

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <ClockCard style={{ marginBottom: S.md }} />
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Live operations, revenue, and member activity.')}</Txt>
      <Chips value={range} onChange={setRange} options={RANGES} />
      <Row style={{ marginBottom: S.md }}>
        <Button small variant="secondary" icon="download" title={exporting ? tl('Exporting…') : tl('Export CSV')} loading={exporting} onPress={exportCsv} />
        <Button small variant="ghost" icon="insights" title={tl('View insights →')} onPress={() => router.push('/admin/analytics')} />
      </Row>

      <StatGrid>
        <Stat icon="payments" tone="brand" label={tl('Revenue received')} value={o ? formatSAR(o.revenue?.last_30d) : '—'}
          hint={tl('{0} payments via card, STC Pay, top-ups', { 0: o?.revenue?.transaction_count ?? 0 })} />
        <Stat icon="stadium" label={tl('Active Memberships')} value={`${o?.members?.active_memberships ?? 0} / ${o?.members?.total ?? 0}`}
          hint={tl('{0} expiring in 14 days', { 0: o?.members?.expiring_soon ?? 0 })} onPress={() => router.push('/admin/members')} />
        <Stat icon="school" label={tl('Content Pipeline')} value={o?.content?.active_courses ?? 0}
          hint={(o?.content?.pending_approvals ?? 0) > 0 ? tl('{0} awaiting review', { 0: o.content.pending_approvals }) : tl('None awaiting review')} onPress={() => router.push('/admin/approvals')} />
        <Stat icon="fitness_center" tone="brand" label={tl('Member activity')} value={o?.activity?.workouts_30d ?? 0}
          hint={`${tl('Shop Orders')}: ${o?.activity?.orders_30d ?? 0} · ${tl('{0} check-ins today', { 0: o?.activity?.check_ins_today ?? 0 })}`} />
      </StatGrid>
      {loading && !o ? <Loading /> : (
        <Card style={{ gap: 6, marginBottom: S.md }}>
          <Row style={{ justifyContent: 'space-between' }}><Label>{tl('Active ratio')}</Label><Txt v="labelMd">{activePct}%</Txt></Row>
          <Progress value={activePct / 100} />
        </Card>
      )}

      <Section title={tl('Check-ins by hour')}>
        <Card style={{ gap: 8 }}>
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>
            {peak && peak.count > 0 ? tl('Check-ins by hour, today vs 30-day average. Peak {0} at {1}:00.', { 0: peak.count, 1: String(peak.hour).padStart(2, '0') }) : tl('Check-ins by hour, today vs 30-day average. No check-ins today.')}
          </Txt>
          <Bars data={today.map((h) => ({ label: String(h.hour).padStart(2, '0'), value: h.count, compare: mean.find((m) => m.hour === h.hour)?.count }))} labelEvery={3} highlight={peak ? today.indexOf(peak) : undefined} />
          <Row gap={S.md}><Row gap={4}><View style={{ width: 10, height: 10, backgroundColor: C.primaryContainer }} /><Txt style={{ fontSize: 11 }}>{tl('Today')}</Txt></Row><Row gap={4}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.outline }} /><Txt style={{ fontSize: 11 }}>{tl('30D Rolling Mean')}</Txt></Row></Row>
        </Card>
      </Section>

      <Section title={tl('Where revenue comes from')}>
        <Card style={{ gap: S.sm }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View><Label>{flow?.summary?.range_label || tl('Revenue')}</Label><Txt v="headlineMd">{formatSAR(flow?.summary?.total_30d)}</Txt></View>
            <View style={{ alignItems: 'flex-end' }}><Label>{tl('Annual run rate')}</Label><Txt v="titleMd">{formatSAR(flow?.summary?.arr)}</Txt></View>
          </Row>
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Avg per paying member')}: {formatSAR(flow?.summary?.avg_per_member)}</Txt>
          {(flow?.revenue_streams || []).length ? <ShareBars rows={flow.revenue_streams.map((r) => ({ label: tl(r.label), value: r.value, percent: r.percent }))} format={formatSAR} />
            : <Txt color={C.onSurfaceVariant}>{tl('No payments in this period')}</Txt>}
        </Card>
      </Section>

      <Section title={tl('Busy zones')}>
        <Card style={{ gap: S.sm }}>
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('{0} active · {1} today', { 0: heat?.active_now ?? 0, 1: heat?.total_today ?? 0 })}</Txt>
          {(heat?.zones || []).length ? heat.zones.map((z) => (
            <View key={z.title} style={{ gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd" style={{ flex: 1 }}>{z.title}</Txt><Txt v="labelMd">{z.load}</Txt></Row>
              <Progress value={(parseFloat(z.width) || 0) / 100} color={parseFloat(z.width) > 85 ? C.error : parseFloat(z.width) >= 60 ? C.warning : C.success} />
              {z.footer || z.description ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{z.footer || z.description}</Txt> : null}
            </View>
          )) : <Txt color={C.onSurfaceVariant}>{tl('No zone activity today')}</Txt>}
        </Card>
      </Section>

      <Section title={tl('Facilities right now')} action={<LinkText onPress={() => router.push('/admin/facilities')}>{tl('Manage facilities')}</LinkText>}>
        {!nodeList.length ? <Card><Txt color={C.onSurfaceVariant}>{tl('No facility activity yet')}</Txt></Card> : (
          <View style={{ gap: 6 }}>
            {nodeList.map((n) => (
              <Card key={n.name} style={{ gap: 4, padding: 12 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt v="titleMd" style={{ flex: 1 }}>{n.name}</Txt>
                  <Badge label={tl(n.status === 'congested' ? 'CONGESTED' : n.status === 'elevated' ? 'ELEVATED' : 'OPTIMAL')} tone={n.status === 'congested' ? 'bad' : n.status === 'elevated' ? 'warn' : 'good'} />
                </Row>
                <Progress value={(n.utilization || 0) / 100} />
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{n.active_now ?? 0}/{n.capacity ?? '—'} · {tl('{0}% utilization', { 0: n.utilization ?? 0 })} · {tl('{0} visits today', { 0: n.visits_today ?? 0 })}</Txt>
              </Card>
            ))}
          </View>
        )}
      </Section>

      <Section title={tl('Recent Platform Events')}>
        {!events.length ? <Empty icon="history" title={tl('No recent events')} /> : (
          <View style={{ gap: 6 }}>
            {events.map((e, i) => (
              <Card key={i} style={{ padding: 12, gap: 2 }}>
                <Row style={{ justifyContent: 'space-between' }}><Txt v="labelMd" color={C.onSurfaceVariant}>{e.time} · {e.node}</Txt><Badge status={e.status} label={tl(e.status)} /></Row>
                <Txt v="titleMd">{e.event}</Txt>
                {e.detail ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{e.detail}</Txt> : null}
              </Card>
            ))}
          </View>
        )}
      </Section>
    </Screen>
  );
}
