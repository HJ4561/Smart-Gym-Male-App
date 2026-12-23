// Owner → Overview: this month at a glance, the next 12 months' forecast, and the two gyms side by side.
import { ScrollView, View } from 'react-native';
import { tl } from '../../../i18n';
import { formatDateTime } from '../../../utils/format';
import { Screen, Section, Card, Txt, Row, Loading, ErrorBox, Badge, C, S } from '../../../ui';
import { useOwner } from '../../../components/owner/useOwner';
import { SideSwitch, Kpi, Change, ForecastCard, MethodNote, branchName, money, num, mins, pct } from '../../../components/owner/OwnerKit';

function Compare({ by, branches }) {
  if (!by) return null;
  const list = (branches || []).filter((b) => by[b.id]);
  const rows = [
    [tl('Active members'), (k) => num(k.active_members)],
    [tl('New this month'), (k) => num(k.new_this_month)],
    [tl('Renewal rate (3 months)'), (k) => pct(k.renewal_rate_3m)],
    [tl('Revenue this month'), (k) => money(k.revenue_this_month)],
    [tl('Revenue this year'), (k) => money(k.revenue_this_year)],
    [tl('Average visit (30 days)'), (k) => mins(k.avg_visit_minutes_30d)],
    [tl('In the gym now'), (k) => num(k.in_gym_now)],
    [tl('Staff'), (k) => `${num(k.staff_total)} · ${tl('{0} on shift', { 0: k.on_shift_now })}`],
  ];
  return (
    <Section title={list.length > 2 ? tl('Branches side by side') : tl('Male vs female gym')}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Card style={{ padding: 0, minWidth: '100%' }}>
          <Row style={{ paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.surfaceHigh }}>
            <View style={{ width: 130 }} />
            {list.map((b) => <Txt key={b.id} v="labelMd" style={{ width: 110, textAlign: 'right' }}>{branchName(b)}</Txt>)}
          </Row>
          {rows.map(([label, f], i) => (
            <Row key={label} style={{ paddingHorizontal: 12, paddingVertical: 9, borderBottomWidth: i < rows.length - 1 ? 1 : 0, borderBottomColor: C.surfaceHigh }}>
              <Txt color={C.onSurfaceVariant} style={{ width: 130, fontSize: 12 }}>{label}</Txt>
              {list.map((b) => <Txt key={b.id} style={{ width: 110, textAlign: 'right', fontSize: 13 }}>{f(by[b.id])}</Txt>)}
            </Row>
          ))}
        </Card>
      </ScrollView>
    </Section>
  );
}

export default function OwnerOverview() {
  const { side, data, loading, error, refresh } = useOwner();
  const k = data?.kpis;
  const f = data?.forecast;
  return (
    <Screen onRefresh={refresh} refreshing={false}>
      <SideSwitch side={side} branches={data?.branches} />
      {error ? <ErrorBox message={error} /> : null}
      {!data ? <Loading /> : (
        <>
          {loading ? <Badge label={tl('Updating…')} style={{ alignSelf: 'flex-start', marginBottom: S.sm }} /> : null}
          <Section title={tl('This month')}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm }}>
              <Kpi label={tl('Active members')} value={num(k.active_members)} icon="groups">
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('{0} members in total', { 0: num(k.members_total) })}</Txt>
              </Kpi>
              <Kpi label={tl('New members')} value={num(k.new_this_month)} icon="person-add">
                <Change value={k.new_change_pct} label={tl('vs the same days last month')} />
              </Kpi>
              <Kpi label={tl('Renewed')} value={num(k.renewals_this_month)} icon="autorenew">
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('{0} didn’t renew', { 0: num(k.not_renewed_this_month) })}</Txt>
              </Kpi>
              <Kpi label={tl('Renewal rate (3 months)')} value={pct(k.renewal_rate_3m)} icon="verified" />
              <Kpi label={tl('Revenue')} value={money(k.revenue_this_month)} icon="payments">
                <Change value={k.revenue_change_pct} label={tl('vs the same days last month')} />
              </Kpi>
              <Kpi label={tl('Revenue this year')} value={money(k.revenue_this_year)} icon="account-balance" />
              <Kpi label={tl('Average visit')} value={mins(k.avg_visit_minutes_30d)} icon="timer">
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Last 30 days')}</Txt>
              </Kpi>
              <Kpi label={tl('In the gym now')} value={num(k.in_gym_now)} icon="sensor-door" />
              <Kpi label={tl('Staff on shift')} value={`${num(k.on_shift_now)} / ${num(k.staff_total)}`} icon="badge">
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('{0} coaches', { 0: num(k.coaches) })}</Txt>
              </Kpi>
              <Kpi label={tl('Hours in the gym')} value={num(k.hours_in_gym_this_month)} icon="schedule">
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('{0} visits', { 0: num(k.visits_this_month) })}</Txt>
              </Kpi>
            </View>
          </Section>

          <Section title={tl('Next 12 months (forecast)')}>
            <MethodNote method={f.methods.new_members} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, marginTop: S.sm }}>
              <ForecastCard title={tl('New members')} icon="person-add" f={f.next_12.new_members} />
              <ForecastCard title={tl('Revenue')} icon="payments" f={f.next_12.revenue} format={money} />
              <ForecastCard title={tl('Renewals')} icon="autorenew" f={f.next_12.renewals} />
              <ForecastCard title={tl('Won’t renew')} icon="person-remove" f={f.next_12.not_renewed} goodWhenUp={false} />
              <ForecastCard title={tl('Visits')} icon="login" f={f.next_12.visits} />
              <ForecastCard title={tl('Hours in the gym')} icon="schedule" f={f.next_12.hours_in_gym} />
            </View>
            <Card style={{ marginTop: S.sm, padding: 12, gap: 4 }}>
              <Txt v="titleMd">{tl('Expected renewal rate: {0}', { 0: pct(f.next_12.renewal_rate?.value) })}</Txt>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Last 12 months: {0}', { 0: pct(f.next_12.renewal_rate?.last_12) })}
                {f.next_12.avg_visit_minutes ? ` · ${tl('Expected average visit: {0}', { 0: mins(f.next_12.avg_visit_minutes) })}` : ''}</Txt>
            </Card>
          </Section>

          {side === 'all' ? <Compare by={data.by_branch} branches={data.branches} /> : null}
          <Txt color={C.outline} style={{ fontSize: 11, textAlign: 'center' }}>{tl('Updated {0} · pull down to refresh', { 0: formatDateTime(data.generated_at) })}</Txt>
        </>
      )}
    </Screen>
  );
}
