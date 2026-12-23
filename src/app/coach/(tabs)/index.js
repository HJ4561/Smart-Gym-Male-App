// Coach → Dashboard: the day at a glance — stats, next sessions, classes today, new students, earnings.
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApi } from '../../../hooks/useApi';
import { coachService } from '../../../services/coachService';
import { formatDateTime, formatDay } from '../../../utils/format';
import { formatSAR } from '../../../utils/money';
import { tl } from '../../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Section, Loading, Stat, StatGrid, Notice, LinkText, Empty, C, S } from '../../../ui';

import { SESSION } from '../../../utils/sessionStatus';
import ClockCard from '../../../components/ClockCard';

export default function CoachDashboard() {
  const router = useRouter();
  const { data, loading, pull, refreshing } = useApi(() => coachService.dashboard(), [], { poll: 15000 });
  if (loading && !data) return <Screen><Loading /></Screen>;
  if (!data) return <Screen><Empty /></Screen>;
  const p = data.profile;
  const s = p.stats;
  const e = data.earnings?.last_30_days || {};
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <ClockCard style={{ marginBottom: S.md }} />
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{p.is_accepting_clients ? tl('You’re taking new clients.') : tl('You’re not taking new 1-on-1 clients right now — change it on My hours.')}</Txt>
      <Button small icon="add" title={tl('+ New course')} onPress={() => router.push('/coach/courses?new=1')} style={{ alignSelf: 'flex-start', marginBottom: S.sm }} />
      {!p.photo_url || !p.bio ? <Card onPress={() => router.push('/coach/profile')} accent="warn" style={{ marginBottom: S.sm }}><Txt color={C.warning}>{tl('Members see your photo and bio when they choose a coach. Finish your profile →')}</Txt></Card> : null}
      <StatGrid>
        <Stat icon="event_available" label={tl('Upcoming sessions')} value={s.upcoming_sessions} onPress={() => router.push('/coach/sessions')} />
        <Stat icon="groups" label={tl('Active students')} value={s.active_students} onPress={() => router.push('/coach/students')} />
        <Stat icon="school" label={tl('Live courses')} value={s.courses_published} />
        <Stat icon="rate_review" tone="warn" label={tl('In review')} value={s.courses_in_review} />
        <Stat icon="star" tone="warn" label={tl('Rating')} value={s.reviews ? `${Number(s.rating).toFixed(1)} (${s.reviews})` : tl('No reviews')} onPress={() => router.push('/coach/reviews')} />
        <Stat icon="payments" tone="good" label={tl('Last 30 days')} value={formatSAR(s.earnings_30d)} onPress={() => router.push('/coach/earnings')} />
      </StatGrid>
      <Section title={tl('Next 1-on-1 sessions')} action={<LinkText onPress={() => router.push('/coach/sessions')}>{tl('All sessions →')}</LinkText>}>
        {!data.next_sessions.length ? <Txt color={C.onSurfaceVariant}>{tl('No sessions booked yet. Members book inside your weekly hours.')}</Txt> : (
          <View style={{ gap: 6 }}>
            {data.next_sessions.map((x) => (
              <Card key={x.id} style={{ padding: 12, gap: 2 }}>
                <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd">{formatDateTime(x.scheduled_at)}</Txt><Badge label={(SESSION[x.status] || [x.status])[0]} tone={(SESSION[x.status] || [0, 'neutral'])[1]} /></Row>
                <Txt>{x.member?.name}{x.focus_area ? ` · ${x.focus_area}` : ''}</Txt>
              </Card>
            ))}
          </View>
        )}
      </Section>
      <Section title={tl('Classes today')} action={<LinkText onPress={() => router.push('/coach/classes')}>{tl('My classes →')}</LinkText>}>
        {!data.classes_today.length ? <Txt color={C.onSurfaceVariant}>{tl('No classes today.')}</Txt> : data.classes_today.map((c) => (
          <Row key={c.id} style={{ justifyContent: 'space-between', paddingVertical: 4 }}><Txt>{c.start_time} · {c.name}</Txt><Txt color={C.onSurfaceVariant}>{c.booked}/{c.capacity}</Txt></Row>
        ))}
      </Section>
      <Section title={tl('New in your courses')} action={<LinkText onPress={() => router.push('/coach/students')}>{tl('Students →')}</LinkText>}>
        {!data.recent_students.length ? <Txt color={C.onSurfaceVariant}>{tl('Nobody has joined your courses yet.')}</Txt> : data.recent_students.map((r, i) => (
          <Row key={i} style={{ justifyContent: 'space-between', paddingVertical: 4 }}><Txt style={{ flex: 1 }}>{r.member} {tl('started')} {r.course}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{formatDay(r.enrolled_at)}</Txt></Row>
        ))}
      </Section>
      <Section title={tl('Earnings')} action={<LinkText onPress={() => router.push('/coach/earnings')}>{tl('Details →')}</LinkText>}>
        <Card>
          {[['sessions', tl('1-on-1 sessions')], ['courses', tl('Courses')], ['classes', tl('Classes')], ['videos', tl('Videos')]].map(([k, label]) => (
            <Row key={k} style={{ justifyContent: 'space-between', paddingVertical: 4 }}><Txt>{label}</Txt><Txt>{formatSAR(e[k])}</Txt></Row>
          ))}
          <Row style={{ justifyContent: 'space-between', paddingTop: 6, borderTopWidth: 1, borderTopColor: C.surfaceHigh }}><Txt v="titleMd">{tl('Last 30 days')}</Txt><Txt v="titleMd" color={C.success}>{formatSAR(e.total)}</Txt></Row>
        </Card>
      </Section>
    </Screen>
  );
}
