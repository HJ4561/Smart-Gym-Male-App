// Coach → one student: membership, insights, course progress lesson by lesson, 1-on-1 history,
// personal records, recent workouts, classes.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams, Stack } from 'expo-router';
import { useApi } from '../../../hooks/useApi';
import { coachService } from '../../../services/coachService';
import { formatDateTime, formatDay, formatNumber } from '../../../utils/format';
import { SESSION } from '../../../utils/sessionStatus';
import { tl } from '../../../i18n';
import { Screen, Card, Txt, Row, Badge, Section, Loading, Empty, Stat, StatGrid, Progress, Icon, C, S } from '../../../ui';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function CourseProgress({ c, startOpen }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <Card style={{ gap: 6, marginBottom: S.sm }}>
      <Pressable onPress={() => setOpen(!open)} style={{ gap: 4 }}>
        <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd" style={{ flex: 1 }}>{c.course}</Txt><Icon name={open ? 'expand-less' : 'expand-more'} /></Row>
        <Row style={{ justifyContent: 'space-between' }}><Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('{0} of {1} lessons', { 0: c.done, 1: c.total })}</Txt><Txt v="labelMd" color={C.primary}>{c.progress_percent}%</Txt></Row>
        <Progress value={(c.progress_percent || 0) / 100} />
      </Pressable>
      {open ? c.lessons.map((l) => (
        <Row key={l.id} gap={6}><Icon name={l.done ? 'check-circle' : 'radio-button-unchecked'} size={16} color={l.done ? C.success : C.outline} /><Txt style={{ fontSize: 12, flex: 1 }}>{tl('Week {0} · Day {1}', { 0: l.week, 1: l.day })} — {l.title}</Txt></Row>
      )) : null}
    </Card>
  );
}

export default function CoachStudent() {
  const { memberId } = useLocalSearchParams();
  const { data, loading, pull, refreshing } = useApi(() => coachService.student(memberId), [memberId], { poll: 15000 });
  if (loading && !data) return <Screen><Loading /></Screen>;
  if (!data) return <Screen><Empty title={tl('Student not found.')} /></Screen>;
  const { member: m, membership: ms, insights: i } = data;
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Stack.Screen options={{ title: m.name }} />
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{m.email}{m.phone ? ` · ${m.phone}` : ''} · {tl('member since {0}', { 0: formatDay(m.joined) })}</Txt>
      <StatGrid>
        <Stat icon="login" label={tl('Gym visits, 30 days')} value={i.visits_30d} />
        <Stat icon="fitness_center" label={tl('Workouts, 30 days')} value={i.workouts_30d} />
        <Stat icon="monitor-weight" label={tl('Kg lifted, 30 days')} value={formatNumber(i.tonnage_30d_kg)} />
        <Stat icon="schedule" tone={i.days_since_visit == null || i.days_since_visit > 14 ? 'warn' : undefined} label={tl('Last visit')} value={i.last_visit ? formatDay(i.last_visit) : '—'} />
        <Stat icon="task-alt" label={tl('Sessions completed')} value={i.sessions_completed} />
        <Stat icon="event-busy" tone={i.sessions_missed ? 'bad' : undefined} label={tl('Missed sessions')} value={i.sessions_missed} />
        <Stat icon="event" label={tl('Upcoming sessions')} value={i.upcoming_sessions} />
        <Stat icon="card-membership" tone={ms && ms.days_remaining <= 7 ? 'warn' : undefined} label={tl('Membership')} value={ms ? ms.plan : tl('None')} hint={ms ? tl('{0} · until {1} ({2} days left)', { 0: tl(ms.status), 1: formatDay(ms.expiry_date), 2: ms.days_remaining }) : undefined} />
      </StatGrid>
      {data.courses?.length ? <Section title={tl('Course progress')}>{data.courses.map((c) => <CourseProgress key={c.course_id} c={c} startOpen={data.courses.length === 1} />)}</Section> : null}
      <Section title={tl('1-on-1 sessions')}>
        {!data.sessions?.length ? <Txt color={C.onSurfaceVariant}>{tl('No sessions with you yet.')}</Txt> : data.sessions.map((s) => (
          <Row key={s.id} style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
            <View style={{ flex: 1 }}><Txt>{formatDateTime(s.scheduled_at)}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{s.focus_area || s.notes || '—'}</Txt></View>
            <Badge label={(SESSION[s.status] || [s.status])[0]} tone={(SESSION[s.status] || [0, 'neutral'])[1]} />
          </Row>
        ))}
      </Section>
      <Section title={tl('Personal records')}>
        {!data.records?.length ? <Txt color={C.onSurfaceVariant}>{tl('No records logged yet.')}</Txt> : data.records.map((r) => (
          <Row key={r.exercise} style={{ justifyContent: 'space-between', paddingVertical: 4 }}><Txt style={{ flex: 1 }}>{r.exercise}</Txt><Txt style={{ fontSize: 12 }}>{r.best_weight_kg} kg × {r.best_reps} · 1RM ≈ {Math.round(r.estimated_1rm)} kg</Txt></Row>
        ))}
      </Section>
      <Section title={tl('Recent workouts')}>
        {!data.recent_workouts?.length ? <Txt color={C.onSurfaceVariant}>{tl('No workouts logged yet.')}</Txt> : data.recent_workouts.map((w) => (
          <View key={w.id} style={{ paddingVertical: 4 }}><Txt>{w.name} · {formatDay(w.completed_at)}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('{0} sets · {1} kg · {2} min', { 0: w.sets, 1: Math.round(w.tonnage_kg), 2: w.minutes ?? '—' })}</Txt></View>
        ))}
      </Section>
      <Section title={tl('Classes with you')}>
        {!data.classes?.length ? <Txt color={C.onSurfaceVariant}>{tl('Not in any of your classes.')}</Txt> : data.classes.map((c) => (
          <Row key={c.class_id} style={{ justifyContent: 'space-between', paddingVertical: 4 }}><Txt>{c.name} · {tl(DAYS[c.day])} {c.start_time}</Txt><Badge status={c.status} label={tl(c.status)} /></Row>
        ))}
      </Section>
    </Screen>
  );
}
