// Front desk → Today: look up a member, today's numbers, and the jobs this receptionist can do.
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApi } from '../../../hooks/useApi';
import { adminService } from '../../../services/adminService';
import { useAuth } from '../../../context/auth';
import { tl } from '../../../i18n';
import { Screen, Card, Txt, Row, Button, Field, Empty, Loading, Stat, StatGrid, Icon, C, S } from '../../../ui';
import ClockCard from '../../../components/ClockCard';

const PAGES = [
  ['gate', '/desk/gate', tl('Entrance'), 'qr_code_scanner'], ['registrations', '/desk/registrations', tl('Website signups'), 'how_to_reg'],
  ['walk_in', '/desk/walk-in', tl('Add a walk-in'), 'person_add'], ['members', '/desk/members', tl('Members'), 'groups'],
  ['classes', '/desk/classes', tl('Classes'), 'event'], ['inbox', '/desk/inbox', tl('Website messages'), 'mail'],
];

export default function DeskHome() {
  const router = useRouter();
  const { user } = useAuth();
  const [iqama, setIqama] = useState('');
  const { data, loading, pull, refreshing } = useApi(() => adminService.deskToday(), [], { poll: 20000 });
  const mine = new Set(user?.modules || []);
  const pages = PAGES.filter(([m]) => mine.has(m));
  const tiles = [
    ['gate', tl('In the gym now'), data?.checked_in_now, 'fitness_center'], ['gate', tl('Check-ins today'), data?.check_ins_today, 'login'],
    ['gate', tl('First visits to check'), data?.first_visits_waiting, 'badge', 'warn'], ['registrations', tl('Signups waiting'), data?.signups_waiting, 'how_to_reg', 'warn'],
    ['walk_in', tl('Walk-ins today'), data?.walk_ins_today, 'person_add'], ['inbox', tl('New messages'), data?.messages_new, 'mail'],
    ['classes', tl('Classes today'), data?.classes_today, 'event'],
  ].filter(([m]) => mine.has(m));
  const path = { gate: '/desk/gate', registrations: '/desk/registrations', walk_in: '/desk/walk-in', inbox: '/desk/inbox', classes: '/desk/classes' };
  if (!pages.length) return <Screen><ClockCard style={{ marginBottom: S.md }} /><Empty icon="lock" title={tl('Front Desk')} text={tl('You don’t have any front-desk modules yet. Ask an admin to give you access in Team → your name.')} /></Screen>;
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <ClockCard style={{ marginBottom: S.md }} />
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.md }}>{tl('Scan passes, check first-time visitors, approve signups and add walk-ins.')}</Txt>
      {mine.has('gate') ? (
        <Card style={{ marginBottom: S.md, gap: 6 }}>
          <Field value={iqama} onChangeText={setIqama} placeholder={tl('Iqama number or scan a pass…')} keyboardType="number-pad"
            onSubmitEditing={() => iqama.trim() && router.push(`/desk/gate?iqama=${encodeURIComponent(iqama.trim())}`)}
            right={<Button small title={tl('Look up')} onPress={() => iqama.trim() && router.push(`/desk/gate?iqama=${encodeURIComponent(iqama.trim())}`)} style={{ marginEnd: 6 }} />} />
          <Button icon="qr_code_scanner" variant="secondary" title={tl('Open scanner')} onPress={() => router.push('/desk/gate')} />
        </Card>
      ) : null}
      {loading && !data ? <Loading /> : tiles.length ? (
        <StatGrid>{tiles.map(([m, label, value, icon, tone]) => <Stat key={label} label={label} value={value ?? 0} icon={icon} tone={tone} onPress={path[m] ? () => router.push(path[m]) : undefined} />)}</StatGrid>
      ) : null}
      <View style={{ gap: S.sm }}>
        {pages.map(([, p, label, icon]) => (
          <Card key={p} onPress={() => router.push(p)} style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
            <Icon name={icon} color={C.primary} size={26} />
            <Txt v="titleMd" style={{ flex: 1 }}>{label}</Txt>
            <Icon name="chevron-right" />
          </Card>
        ))}
      </View>
    </Screen>
  );
}
