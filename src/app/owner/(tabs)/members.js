// Owner → Members & visits: joins per month with the forecast, renewed vs didn't renew, active members,
// and how members use the gym (how long they stay, busiest hours and days).
import { View } from 'react-native';
import { tl } from '../../../i18n';
import { Screen, Section, Card, Txt, Loading, ErrorBox, C, S } from '../../../ui';
import { Bars, ShareBars, TrendBars, PairBars } from '../../../ui/charts';
import { useOwner } from '../../../components/owner/useOwner';
import { SideSwitch, Kpi, Change, ForecastCard, MethodNote, trendData, monthName, DAYS, num, mins, pct } from '../../../components/owner/OwnerKit';

export default function OwnerMembers() {
  const { side, data, error, refresh } = useOwner();
  if (!data) return <Screen><SideSwitch side={side} branches={data?.branches} />{error ? <ErrorBox message={error} /> : <Loading />}</Screen>;
  const { monthly, forecast: f, visits: v } = data;
  const last12 = monthly.slice(-12);
  const hour = (h) => `${String(h).padStart(2, '0')}:00`;
  const dur = v.duration_buckets || {};
  return (
    <Screen onRefresh={refresh} refreshing={false}>
      <SideSwitch side={side} branches={data?.branches} />

      <Section title={tl('New members per month')}>
        <Card style={{ gap: S.sm }}>
          <TrendBars data={trendData(monthly, f.months, 'new_members')} format={num} />
        </Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, marginTop: S.sm }}>
          <ForecastCard title={tl('Expected next 12 months')} icon="person-add" f={f.next_12.new_members} />
          <Kpi label={tl('This month so far')} value={num(monthly.at(-1).new_members)} icon="today">
            <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Expected for the whole month: {0}', { 0: num(f.this_month.new_members?.value) })}</Txt>
          </Kpi>
        </View>
        <View style={{ marginTop: S.sm }}><MethodNote method={f.methods.new_members} /></View>
      </Section>

      <Section title={tl('Renewed vs didn’t renew')}>
        <Card style={{ gap: S.sm }}>
          <PairBars data={last12.map((m) => ({ ...m, label: monthName(m.month, true), short: monthName(m.month) }))}
            series={[{ key: 'renewals', label: tl('Renewed'), color: C.primaryContainer }, { key: 'not_renewed', label: tl('Didn’t renew'), color: C.outline }]} />
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>
            {tl('Renewal rate by month')}: {last12.filter((m) => m.renewal_rate != null).slice(-6).map((m) => `${monthName(m.month)} ${pct(m.renewal_rate)}`).join(' · ') || '—'}
          </Txt>
        </Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, marginTop: S.sm }}>
          <ForecastCard title={tl('Renewals expected (12 months)')} icon="autorenew" f={f.next_12.renewals} />
          <ForecastCard title={tl('Expected not to renew')} icon="person-remove" f={f.next_12.not_renewed} goodWhenUp={false} />
        </View>
      </Section>

      <Section title={tl('Active members at month end')}>
        <Card>
          <Bars data={last12.map((m) => ({ label: monthName(m.month), value: m.active_end }))} format={num} />
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 11, marginTop: 6 }}>{tl('Now: {0} active', { 0: num(data.kpis.active_members) })}</Txt>
        </Card>
      </Section>

      <Section title={tl('Time spent in the gym')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, marginBottom: S.sm }}>
          <Kpi label={tl('Average visit (30 days)')} value={mins(v.avg_visit_minutes_30d)} icon="timer">
            <Change value={v.avg_visit_minutes_prev_30d ? Math.round((v.avg_visit_minutes_30d - v.avg_visit_minutes_prev_30d) / v.avg_visit_minutes_prev_30d * 100) : null} label={tl('vs the 30 days before')} />
          </Kpi>
          <ForecastCard title={tl('Hours in the gym, next 12 months')} icon="schedule" f={f.next_12.hours_in_gym} />
        </View>
        <Card style={{ gap: S.sm }}>
          <Txt v="titleMd">{tl('How long members stay')}</Txt>
          <ShareBars format={num} rows={[
            { label: tl('Under 30 min'), value: dur.under_30 || 0 },
            { label: tl('30–60 min'), value: dur['30_60'] || 0 },
            { label: tl('1–1.5 hours'), value: dur['60_90'] || 0 },
            { label: tl('1.5–2 hours'), value: dur['90_120'] || 0 },
            { label: tl('Over 2 hours'), value: dur.over_120 || 0 },
          ]} />
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Visits in the last {0} days that were checked out.', { 0: v.days })}</Txt>
        </Card>
        <Card style={{ gap: S.sm, marginTop: S.sm }}>
          <Txt v="titleMd">{tl('Hours in the gym per month')}</Txt>
          <TrendBars data={trendData(monthly, f.months, 'hours_in_gym')} format={num} />
        </Card>
      </Section>

      <Section title={tl('When members come')}>
        <Card style={{ gap: S.sm }}>
          <Txt v="titleMd">{tl('Check-ins by hour')}</Txt>
          <Bars data={v.by_hour.map((n, h) => ({ label: String(h), value: n }))} labelEvery={3} format={num} highlight={v.busiest_hour} height={90} />
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{v.busiest_hour != null ? tl('Busiest: {0}', { 0: hour(v.busiest_hour) }) : tl('No check-ins yet.')}</Txt>
        </Card>
        <Card style={{ gap: S.sm, marginTop: S.sm }}>
          <Txt v="titleMd">{tl('Check-ins by day')}</Txt>
          <Bars data={v.by_weekday.map((n, d) => ({ label: DAYS()[d], value: n }))} format={num} highlight={v.busiest_weekday} height={90} />
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{v.busiest_weekday != null ? tl('Busiest: {0}', { 0: DAYS()[v.busiest_weekday] }) : tl('No check-ins yet.')} · {tl('Last {0} days', { 0: v.days })}</Txt>
        </Card>
      </Section>
    </Screen>
  );
}
