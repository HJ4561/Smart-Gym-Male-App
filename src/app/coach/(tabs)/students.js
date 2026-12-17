// Coach → Students: members in my courses (with progress) and 1-on-1 clients; open one for details.
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApi, useDebounced } from '../../../hooks/useApi';
import { coachService } from '../../../services/coachService';
import { formatDay } from '../../../utils/format';
import { tl } from '../../../i18n';
import { Screen, Card, Txt, Row, Chips, Select, SearchBar, Empty, Loading, Progress, Avatar, C, S } from '../../../ui';

export default function CoachStudents() {
  const router = useRouter();
  const [tab, setTab] = useState('courses');
  const [q, setQ] = useState('');
  const [course, setCourse] = useState('');
  const [state, setState] = useState('');
  const search = useDebounced(q);
  const { data, loading, pull, refreshing } = useApi(() => coachService.students({ q: search || undefined, course: course || undefined, status: state || undefined }), [search, course, state], { poll: 15000 });
  const { data: mine } = useApi(() => coachService.courses(), [], { showError: false });
  const enrolments = data?.enrolments || [];
  const clients = data?.clients || [];
  const open = (id) => router.push(`/coach/students/${id}`);
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Who is following your courses, how far they are, and your 1-on-1 clients. Open a name for their progress and insights.')}</Txt>
      <Chips value={tab} onChange={setTab} options={[{ value: 'courses', label: tl('In my courses ({0})', { 0: enrolments.length }) }, { value: 'clients', label: tl('1-on-1 clients ({0})', { 0: clients.length }) }]} />
      {tab === 'courses' ? (
        <Row center={false}>
          <Select style={{ flex: 1 }} value={course} onChange={setCourse} allowClear placeholder={tl('All courses')} options={(mine?.courses || []).map((c) => ({ value: c.id, label: c.title }))} />
          <Select style={{ flex: 1 }} value={state} onChange={setState} allowClear placeholder={tl('Any status')} options={[{ value: 'active', label: tl('Active') }, { value: 'completed', label: tl('Completed') }, { value: 'refunded', label: tl('Refunded') }]} />
        </Row>
      ) : null}
      <SearchBar value={q} onChangeText={setQ} placeholder={tl('Search name, email, course…')} />
      {loading && !data ? <Loading /> : tab === 'courses' ? (!enrolments.length ? <Empty icon="groups" title={tl('No students yet.')} /> : (
        <View style={{ gap: S.sm }}>
          {enrolments.map((e) => (
            <Card key={e.id} onPress={() => open(e.member_id)} style={{ gap: 4 }}>
              <Row><Avatar name={e.name} size={36} /><View style={{ flex: 1 }}><Txt v="titleMd">{e.name}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{e.course} · {tl('since {0}', { 0: formatDay(e.enrolled_at) })}</Txt></View></Row>
              <Row style={{ justifyContent: 'space-between' }}><Txt style={{ fontSize: 12 }}>{e.status === 'completed' ? tl('Completed') : tl('Day {0} of {1}', { 0: e.completed_days, 1: e.total_days })}</Txt><Txt v="labelMd" color={C.primary}>{e.progress_percent}%</Txt></Row>
              <Progress value={(e.progress_percent || 0) / 100} />
            </Card>
          ))}
        </View>
      )) : !clients.length ? <Empty icon="groups" title={tl('No 1-on-1 clients yet.')} /> : (
        <View style={{ gap: S.sm }}>
          {clients.map((c) => (
            <Card key={c.member_id} onPress={() => open(c.member_id)} style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
              <Avatar name={c.name} size={36} />
              <View style={{ flex: 1 }}><Txt v="titleMd">{c.name}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{c.email}</Txt><Txt style={{ fontSize: 12 }}>{tl('{0} sessions · {1} completed', { 0: c.sessions, 1: c.completed })}</Txt></View>
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}
