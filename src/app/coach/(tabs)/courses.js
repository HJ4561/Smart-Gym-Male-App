// Coach → My courses: write a draft, send it for review, the gym publishes it (or sends it back).
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useApi, useDebounced } from '../../../hooks/useApi';
import { coachService } from '../../../services/coachService';
import CourseEditor, { NEW_COURSE } from '../../../components/CourseEditor';
import { categoryLabel } from '../../../utils/courseOptions';
import { formatSAR } from '../../../utils/money';
import { errorMessage } from '../../../utils/apiError';
import { tl } from '../../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Chips, SearchBar, Empty, Loading, C, S } from '../../../ui';
import { toast } from '../../../ui/feedback';

const API = { create: (b) => coachService.createCourse(b), update: (id, b) => coachService.updateCourse(id, b), remove: (id) => coachService.deleteCourse(id), upload: (id, f) => coachService.uploadCourseCover(id, f), submit: (id) => coachService.submitCourse(id) };

export function CoachCoursesScreen({ courseId }) {
  const params = useLocalSearchParams();
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState(null);
  const [q, setQ] = useState('');
  const search = useDebounced(q);
  const { data, loading, refetch, pull, refreshing } = useApi(() => coachService.courses({ status: status || undefined, q: search || undefined }), [status, search], { poll: 15000 });
  const list = data?.courses || [];
  const open = async (id) => { try { setEditing(await coachService.course(id)); } catch (e) { toast.error(errorMessage(e, tl('Could not open the course'))); } };
  useEffect(() => { if (courseId) open(courseId); else if (params.new) setEditing(NEW_COURSE); }, [courseId, params.new]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Write a programme day by day, then send it for review. The gym checks it and publishes it to members.')}</Txt>
      <Button small icon="add" title={tl('+ New course')} onPress={() => setEditing(NEW_COURSE)} style={{ alignSelf: 'flex-start', marginBottom: S.sm }} />
      <Chips value={status} onChange={setStatus} options={[['', tl('All')], ['draft', tl('Drafts')], ['pending', tl('In review')], ['published', tl('Live')], ['archived', tl('Archived')]].map(([value, label]) => ({ value, label }))} />
      <SearchBar value={q} onChangeText={setQ} placeholder={tl('Search courses…')} />
      {loading && !data ? <Loading /> : !list.length ? <Empty icon="school" title={status ? tl('No courses here.') : tl('No courses yet — create your first programme.')} /> : (
        <View style={{ gap: S.sm }}>
          {list.map((c) => (
            <Card key={c.id} onPress={() => open(c.id)} style={{ flexDirection: 'row', gap: S.sm }}>
              {c.cover_image_url ? <Image source={{ uri: c.cover_image_url }} style={{ width: 72, height: 72, borderRadius: 8 }} /> : <View style={{ width: 72, height: 72, borderRadius: 8, backgroundColor: C.surfaceHigh }} />}
              <View style={{ flex: 1, gap: 3 }}>
                <Badge status={c.status} label={tl(c.status_label)} />
                <Txt v="titleMd">{c.title}</Txt>
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{categoryLabel(c.category)} · {c.level_label}</Txt>
                {c.status === 'draft' && c.review_note ? <Txt color={C.warning} style={{ fontSize: 12 }}>{tl('Gym asked for changes:')} {c.review_note}</Txt> : null}
                {c.status === 'pending' ? <Txt color={C.warning} style={{ fontSize: 12 }}>{tl('Waiting for the gym to review')}</Txt> : null}
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{Number(c.price) > 0 ? formatSAR(c.price) : tl('Free')} · {tl('{0} lessons · {1} enrolled', { 0: c.module_count ?? 0, 1: c.total_enrolled })}</Txt>
              </View>
            </Card>
          ))}
        </View>
      )}
      {editing ? <CourseEditor key={editing.id || 'new'} course={editing} mode="coach" api={API} categories={data?.categories} onClose={() => setEditing(null)} onSaved={refetch} /> : null}
    </Screen>
  );
}

export default function CoachCourses() {
  return <CoachCoursesScreen />;
}
