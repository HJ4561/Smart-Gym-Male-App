// Owner → Revenue: money per month with the forecast, what it comes from, and the year so far.
import { View } from 'react-native';
import { tl } from '../../../i18n';
import { Screen, Section, Card, Txt, Loading, ErrorBox, C, S } from '../../../ui';
import { ShareBars, TrendBars } from '../../../ui/charts';
import { useOwner } from '../../../components/owner/useOwner';
import { SideSwitch, Kpi, Change, ForecastCard, MethodNote, trendData, money } from '../../../components/owner/OwnerKit';

const KINDS = { subscription: 'Memberships & add-ons', coaching: 'Coaching, courses & classes', retail: 'Shop', topup: 'Locker credit', recovery: 'Recovery' };

function byType(months) {
  const sum = {};
  months.forEach((m) => Object.entries(m.revenue_by_type || {}).forEach(([k, v]) => { sum[k] = (sum[k] || 0) + v; }));
  return Object.entries(sum).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: tl(KINDS[k] || k), value: Math.round(v) }));
}

export default function OwnerRevenue() {
  const { side, data, error, refresh } = useOwner();
  if (!data) return <Screen><SideSwitch side={side} branches={data?.branches} />{error ? <ErrorBox message={error} /> : <Loading />}</Screen>;
  const { monthly, forecast: f, kpis: k } = data;
  return (
    <Screen onRefresh={refresh} refreshing={false}>
      <SideSwitch side={side} branches={data?.branches} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, marginBottom: S.md }}>
        <Kpi label={tl('This month so far')} value={money(k.revenue_this_month)} icon="payments">
          <Change value={k.revenue_change_pct} label={tl('vs the same days last month')} />
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Expected for the whole month: {0}', { 0: money(f.this_month.revenue?.value) })}</Txt>
        </Kpi>
        <Kpi label={tl('Revenue this year')} value={money(k.revenue_this_year)} icon="account-balance" />
      </View>

      <Section title={tl('Revenue per month')}>
        <Card><TrendBars data={trendData(monthly, f.months, 'revenue')} format={money} /></Card>
      </Section>

      <Section title={tl('Next 12 months (forecast)')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, marginBottom: S.sm }}>
          <ForecastCard title={tl('Expected revenue')} icon="trending-up" f={f.next_12.revenue} format={money} />
          <ForecastCard title={tl('Expected renewals')} icon="autorenew" f={f.next_12.renewals} />
        </View>
        <MethodNote method={f.methods.revenue} />
      </Section>

      <Section title={tl('Where the money comes from')}>
        <Card style={{ gap: S.sm }}>
          <Txt v="titleMd">{tl('This month')}</Txt>
          <ShareBars rows={byType(monthly.slice(-1))} format={money} />
        </Card>
        <Card style={{ gap: S.sm, marginTop: S.sm }}>
          <Txt v="titleMd">{tl('Last 12 months')}</Txt>
          <ShareBars rows={byType(monthly.slice(-12))} format={money} />
        </Card>
      </Section>
      <Txt color={C.outline} style={{ fontSize: 11 }}>{tl('Settled payments minus refunds, in SAR.')}</Txt>
    </Screen>
  );
}
