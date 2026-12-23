// Owner → Staff: how many people work at the gym(s), who is on shift right now, and each person's hours,
// lateness and forgotten clock-outs this month (from their clock-in / clock-out).
import { useState } from 'react';
import { View } from 'react-native';
import { tl } from '../../../i18n';
import { formatDateTime } from '../../../utils/format';
import { Screen, Section, Card, Txt, Row, Badge, Chips, Loading, ErrorBox, Empty, Avatar, C, S } from '../../../ui';
import { ShareBars } from '../../../ui/charts';
import { useOwner } from '../../../components/owner/useOwner';
import { SideSwitch, Kpi, branchById, num } from '../../../components/owner/OwnerKit';

const ROLE = { admin: 'Admins', manager: 'Managers', trainer: 'Coaches', nutritionist: 'Nutritionists', receptionist: 'Front desk', shop_manager: 'Shop' };
const since = (iso) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 60 ? tl('{0} min', { 0: m }) : tl('{0} h {1} min', { 0: Math.floor(m / 60), 1: m % 60 });
};

export default function OwnerStaff() {
  const { side, data, error, refresh } = useOwner();
  const [sort, setSort] = useState('hours');
  if (!data) return <Screen><SideSwitch side={side} branches={data?.branches} />{error ? <ErrorBox message={error} /> : <Loading />}</Screen>;
  const st = data.staff;
  const people = [...st.people].sort((a, b) => (sort === 'hours' ? b.hours_month - a.hours_month
    : sort === 'late' ? b.late_days_month - a.late_days_month : a.name.localeCompare(b.name)));
  return (
    <Screen onRefresh={refresh} refreshing={false}>
      <SideSwitch side={side} branches={data?.branches} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, marginBottom: S.md }}>
        <Kpi label={tl('Staff')} value={num(st.total)} icon="badge">
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('{0} active', { 0: num(st.active) })}</Txt>
        </Kpi>
        <Kpi label={tl('Coaches')} value={num(st.coaches)} icon="sports">
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('{0} nutritionists', { 0: num(st.nutritionists) })}</Txt>
        </Kpi>
        <Kpi label={tl('On shift now')} value={num(st.on_shift_now.length)} icon="login" />
        <Kpi label={tl('Hours worked this month')} value={num(st.hours_month)} icon="schedule">
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('{0} late arrivals', { 0: num(st.late_days_month) })}</Txt>
        </Kpi>
      </View>

      <Section title={tl('On shift now')}>
        {!st.on_shift_now.length ? <Empty icon="event-busy" title={tl('Nobody is clocked in right now.')} /> : (
          <Card style={{ gap: 10 }}>
            {st.on_shift_now.map((p) => (
              <Row key={p.id} style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}><Txt v="titleMd">{p.name}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl(p.role_label)}{side === 'all' ? ` · ${branchById(data.branches, p.side)}` : ''}</Txt></View>
                <Badge tone="good" label={tl('In for {0}', { 0: since(p.since) })} />
              </Row>
            ))}
          </Card>
        )}
      </Section>

      <Section title={tl('Team')}>
        <Card><ShareBars format={num} rows={Object.entries(st.by_role).map(([r, n]) => ({ label: tl(ROLE[r] || r), value: n }))} /></Card>
      </Section>

      <Section title={tl('This month, person by person')}>
        <Chips value={sort} onChange={setSort} style={{ marginBottom: S.sm }}
          options={[{ value: 'hours', label: tl('Most hours') }, { value: 'late', label: tl('Most late') }, { value: 'name', label: tl('Name') }]} />
        {!people.length ? <Empty icon="badge" title={tl('No staff yet.')} /> : (
          <View style={{ gap: S.sm }}>
            {people.map((p) => (
              <Card key={p.id} style={{ gap: 6 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Row style={{ flex: 1 }}>
                    <Avatar name={p.name} size={34} />
                    <View style={{ flex: 1 }}>
                      <Txt v="titleMd" numberOfLines={1}>{p.name}</Txt>
                      <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl(p.role_label)}{side === 'all' ? ` · ${branchById(data.branches, p.side)}` : ''}{p.shift ? ` · ${tl('Shift {0}', { 0: p.shift })}` : ''}</Txt>
                    </View>
                  </Row>
                  {p.on_shift ? <Badge tone="good" label={tl('On shift')} /> : p.status !== 'active' ? <Badge status={p.status} label={tl(p.status.replace('_', ' '))} /> : null}
                </Row>
                <Row gap={S.md} wrap>
                  <Txt style={{ fontSize: 12 }}><Txt v="titleMd">{p.hours_month}</Txt> {tl('hours')}</Txt>
                  <Txt style={{ fontSize: 12 }}><Txt v="titleMd">{p.shifts_month}</Txt> {tl('shifts')}</Txt>
                  <Txt style={{ fontSize: 12 }} color={p.late_days_month ? C.error : C.onSurface}><Txt v="titleMd" color={p.late_days_month ? C.error : C.onSurface}>{p.late_days_month}</Txt> {tl('late')}{p.late_minutes_month ? ` (${tl('{0} min', { 0: p.late_minutes_month })})` : ''}</Txt>
                  {p.forgot_clock_out_month ? <Txt style={{ fontSize: 12 }} color={C.warning}>{tl('Forgot to clock out {0}×', { 0: p.forgot_clock_out_month })}</Txt> : null}
                </Row>
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{p.last_clock_in ? tl('Last clock-in: {0}', { 0: formatDateTime(p.last_clock_in) }) : tl('Hasn’t clocked in yet.')}</Txt>
              </Card>
            ))}
          </View>
        )}
      </Section>
    </Screen>
  );
}
