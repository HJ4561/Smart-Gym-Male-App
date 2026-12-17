// Admin → Trainers & Courses: trainer profiles (verify, visibility, portal access, photo) and the
// course catalogue (draft → in review → published → archived, lessons, cover).
import { useState } from 'react';
import { Image, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useApi, useDebounced } from '../../hooks/useApi';
import { adminService } from '../../services/adminService';
import PersonEditor from '../../components/admin/PersonEditor';
import CourseEditor, { NEW_COURSE } from '../../components/CourseEditor';
import { categoryLabel } from '../../utils/courseOptions';
import { errorMessage } from '../../utils/apiError';
import { formatSAR } from '../../utils/money';
import { formatDay } from '../../utils/format';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Chips, SearchBar, Empty, Loading, Avatar, Icon, Stat, StatGrid, LinkText, C, S } from '../../ui';
import { toast } from '../../ui/feedback';

const TRAINER_API = {
  create: (b) => adminService.createTrainer(b), update: (id, b) => adminService.updateTrainer(id, b),
  upload: (id, f) => adminService.uploadTrainerPhoto(id, f), remove: (id) => adminService.deleteTrainer(id),
  portalAccess: (id, b) => adminService.trainerPortalAccess(id, b),
};
const COURSE_API = {
  create: (b) => adminService.createCourse(b), update: (id, b) => adminService.updateCourse(id, b),
  remove: (id) => adminService.deleteCourse(id), upload: (id, f) => adminService.uploadCourseCover(id, f),
};
const NEW_TRAINER = { email: '', first_name: '', last_name: '', phone: '', title: '', credentials: '', bio: '', specialties: [], years_experience: 0, hourly_rate: '', is_verified: false, is_accepting_clients: true, offers_1on1: true, is_active: true };

function TrainersTab({ onChanged }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState(null);
  const q = useDebounced(search);
  const { data, loading, refetch } = useApi(() => adminService.trainersAdmin({ search: q || undefined, status: status || undefined }), [q, status]);
  const list = Array.isArray(data) ? data : data?.results || [];
  return (
    <>
      <Chips value={status} onChange={setStatus} options={[['', tl('All')], ['verified', tl('Verified')], ['unverified', tl('Not verified')], ['hidden', tl('Hidden')]].map(([value, label]) => ({ value, label }))} />
      <SearchBar value={search} onChangeText={setSearch} placeholder={tl('Search name, email, title…')} />
      <Button small icon="person-add" title={tl('+ Add trainer')} onPress={() => setEditing(NEW_TRAINER)} style={{ alignSelf: 'flex-start', marginBottom: S.sm }} />
      {loading ? <Loading /> : !list.length ? <Empty title={search || status ? tl('No trainers match.') : tl('No trainers yet — add your first one.')} /> : (
        <View style={{ gap: S.sm }}>
          {list.map((t) => (
            <Card key={t.id} onPress={() => setEditing(t)} style={{ gap: 6 }}>
              <Row>
                <Avatar uri={t.photo_url} name={t.user_name} />
                <View style={{ flex: 1 }}>
                  <Row gap={4}><Txt v="titleMd">{t.user_name}</Txt>{t.is_verified ? <Icon name="verified" size={16} color={C.info} /> : null}</Row>
                  <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{t.title}</Txt>
                </View>
                {!t.is_active ? <Badge label={tl('Hidden')} tone="neutral" /> : null}
              </Row>
              {t.specialties?.length ? <Row wrap gap={4}>{t.specialties.slice(0, 4).map((s) => <Badge key={s} label={s} tone="neutral" />)}</Row> : null}
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>
                {tl('1:1 rate')}: {t.offers_1on1 ? `${formatSAR(t.hourly_rate)}/h` : tl('No 1:1')} · {tl('Courses')}: {t.courses} · {tl('Upcoming')}: {t.upcoming_sessions}
              </Txt>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{t.total_reviews ? tl('★ {0} · {1} reviews', { 0: Number(t.rating).toFixed(1), 1: t.total_reviews }) : tl('No reviews yet')}{!t.is_accepting_clients ? tl(' · not taking new clients') : ''}</Txt>
            </Card>
          ))}
        </View>
      )}
      {editing ? <PersonEditor person={editing} kind="trainer" api={TRAINER_API} onClose={() => setEditing(null)} onSaved={() => { refetch(); onChanged(); }} /> : null}
    </>
  );
}

function CoursesTab({ onChanged, initialStatus = '', pending = 0 }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(initialStatus);
  const [editing, setEditing] = useState(null);
  const q = useDebounced(search);
  const { data, loading, refetch } = useApi(() => adminService.coursesAdmin({ q: q || undefined, status: status || undefined }), [q, status]);
  const { data: trainers } = useApi(() => adminService.trainersAdmin(), [], { showError: false });
  const list = Array.isArray(data) ? data : data?.results || [];
  const tr = Array.isArray(trainers) ? trainers : trainers?.results || [];
  const open = async (c) => { try { setEditing(await adminService.courseAdmin(c.id)); } catch (e) { toast.error(errorMessage(e, tl('Could not open the course'))); } };
  return (
    <>
      <Chips value={status} onChange={setStatus} options={[['', tl('All')], ['published', tl('Published')], ['draft', tl('Drafts')], ['pending', tl('In review')], ['archived', tl('Archived')]]
        .map(([value, label]) => ({ value, label, count: value === 'pending' && pending ? pending : undefined }))} />
      <SearchBar value={search} onChangeText={setSearch} placeholder={tl('Search title, category…')} />
      <Button small icon="add" title={tl('+ New course')} disabled={!tr.length} onPress={() => setEditing(NEW_COURSE)} style={{ alignSelf: 'flex-start', marginBottom: S.sm }} />
      {loading ? <Loading /> : !list.length ? <Empty title={search || status ? tl('No courses match.') : tl('No courses yet.')} /> : (
        <View style={{ gap: S.sm }}>
          {list.map((c) => (
            <Card key={c.id} onPress={() => open(c)} style={{ flexDirection: 'row', gap: S.sm }}>
              {c.cover_image_url ? <Image source={{ uri: c.cover_image_url }} style={{ width: 72, height: 72, borderRadius: 8 }} /> : <View style={{ width: 72, height: 72, borderRadius: 8, backgroundColor: C.surfaceHigh }} />}
              <View style={{ flex: 1, gap: 3 }}>
                <Row wrap gap={4}><Badge status={c.status} label={tl(c.status_label)} />{c.is_featured ? <Badge label={tl('Featured')} tone="brand" /> : null}</Row>
                <Txt v="titleMd">{c.title}</Txt>
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{categoryLabel(c.category)} · {c.level_label} · {c.trainer_name}</Txt>
                {c.status === 'pending' && c.submitted_at ? <Txt color={C.warning} style={{ fontSize: 11 }}>{tl('Sent for review {0}', { 0: formatDay(c.submitted_at) })}</Txt> : null}
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{Number(c.price) > 0 ? formatSAR(c.price) : tl('Free')}{c.is_included_with_pro ? tl(' · in plan') : ''} · {c.module_count} {tl('lessons ·')} {c.total_enrolled} {tl('enrolled')}</Txt>
              </View>
            </Card>
          ))}
        </View>
      )}
      {editing ? <CourseEditor course={editing} mode="admin" api={COURSE_API} trainers={tr} onClose={() => setEditing(null)} onSaved={() => { refetch(); onChanged(); }} /> : null}
    </>
  );
}

export default function AdminTrainers() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const [tab, setTab] = useState(params.tab === 'courses' ? 'courses' : 'trainers');
  const { data: ts, refetch: r1, pull, refreshing } = useApi(() => adminService.trainerStats(), []);
  const { data: cs, refetch: r2 } = useApi(() => adminService.courseStats(), []);
  return (
    <Screen onRefresh={() => { pull(); r2(); }} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: 4 }}>{tl('Who members can book, and the programmes they can buy.')}</Txt>
      <LinkText onPress={() => router.push('/admin/trainer-hours')} style={{ marginBottom: S.sm }}>{tl('Weekly hours & 1:1 prices')}</LinkText>
      <StatGrid>
        <Stat label={tl('Trainers')} value={ts?.total ?? '—'} />
        <Stat label={tl('Verified')} value={ts?.verified ?? '—'} />
        <Stat label={tl('Taking clients')} value={ts?.accepting ?? '—'} />
        <Stat label={tl('Published courses')} value={cs?.published ?? '—'} />
        <Stat label={tl('Enrolments')} value={cs?.enrollments ?? '—'} />
        <Stat label={tl('Course sales')} value={cs ? formatSAR(cs.course_revenue) : '—'} />
      </StatGrid>
      <Chips value={tab} onChange={setTab} options={[{ value: 'trainers', label: tl('Trainers') }, { value: 'courses', label: tl('Courses'), count: cs?.pending || undefined }]} />
      {tab === 'trainers' ? <TrainersTab onChanged={r1} /> : <CoursesTab onChanged={r2} initialStatus={params.status || ''} pending={cs?.pending || 0} />}
    </Screen>
  );
}
