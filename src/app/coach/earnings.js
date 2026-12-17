// Coach → Earnings: what members paid for my sessions, courses, classes and videos.
import { useApi } from '../../hooks/useApi';
import { coachService } from '../../services/coachService';
import { formatSAR } from '../../utils/money';
import { tl, locale } from '../../i18n';
import { Screen, Card, Txt, Row, Section, Loading, Stat, StatGrid, C, S } from '../../ui';
import { Bars } from '../../ui/charts';

const PARTS = [['sessions', tl('1-on-1 sessions'), 'event_available'], ['courses', tl('Courses'), 'school'], ['classes', tl('Classes'), 'event'], ['videos', tl('Machine videos'), 'smart_display']];

export default function CoachEarnings() {
  const { data, loading, pull, refreshing } = useApi(() => coachService.earnings(), [], { poll: 15000 });
  if (loading && !data) return <Screen><Loading /></Screen>;
  if (!data) return <Screen />;
  const month = (m) => { try { return new Date(`${m}-01T12:00:00`).toLocaleDateString(locale, { month: 'short' }); } catch { return m; } };
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('What members paid for your sessions, courses, classes and videos. Payouts are arranged with the gym.')}</Txt>
      <StatGrid>{PARTS.map(([k, label, icon]) => <Stat key={k} icon={icon} label={`${label} · ${tl('30 days')}`} value={formatSAR(data.last_30_days?.[k])} />)}</StatGrid>
      <Section title={tl('Last 6 months')}><Card><Bars data={(data.by_month || []).map((m) => ({ label: month(m.month), value: m.total }))} color={C.success} /></Card></Section>
      <Section title={tl('All time')}>
        <Card>
          {PARTS.map(([k, label]) => <Row key={k} style={{ justifyContent: 'space-between', paddingVertical: 4 }}><Txt>{label}</Txt><Txt>{formatSAR(data.all_time?.[k])}</Txt></Row>)}
          <Row style={{ justifyContent: 'space-between', paddingTop: 6, borderTopWidth: 1, borderTopColor: C.surfaceHigh }}><Txt v="titleMd">{tl('Total')}</Txt><Txt v="titleMd" color={C.success}>{formatSAR(data.all_time?.total)}</Txt></Row>
        </Card>
      </Section>
    </Screen>
  );
}
