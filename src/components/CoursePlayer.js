// The course player: switch between enrolled courses, watch the day's video (or PDF), mark days
// done in order (or undo), coach notes, the whole syllabus, and start a workout for the day.
import { useEffect, useMemo, useState } from 'react';
import { Linking, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApi } from '../hooks/useApi';
import { catalogService } from '../services/catalogService';
import { workoutsService } from '../services/workoutsService';
import VideoPlayer from './VideoPlayer';
import { getLocalized, tl } from '../i18n';
import { Screen, Card, Txt, Label, Row, Button, Badge, Section, Empty, Loading, Icon, Avatar, Progress, C, S } from '../ui';
import { toast, toastError, confirm } from '../ui/feedback';

export default function CoursePlayer({ courseId }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [starting, setStarting] = useState(false);
  const { data: enrollments, loading: eLoading, refetch: refetchE, pull } = useApi(() => catalogService.enrollments(), []);
  const all = useMemo(() => (Array.isArray(enrollments) ? enrollments : []), [enrollments]);
  const active = useMemo(() => {
    if (!all.length) return null;
    if (courseId) return all.find((e) => e.course?.id === parseInt(courseId, 10)) || null;
    return all.find((e) => e.status === 'active') || all[0];
  }, [all, courseId]);
  const target = active?.course?.id;
  const { data: p, loading: pLoading, refetch: refetchP } = useApi(() => (target ? catalogService.coursePlayer(target) : Promise.resolve(null)), [target], { showError: false });

  useEffect(() => {
    if (courseId && !eLoading && Array.isArray(enrollments) && !active) router.replace(`/member/courses/${courseId}`);
  }, [courseId, eLoading, enrollments, active]); // eslint-disable-line react-hooks/exhaustive-deps

  const course = p?.course;
  const trainer = p?.trainer;
  const modules = p?.modules || [];
  const enrollment = p?.enrollment;
  const shown = modules.find((m) => m.id === selectedId) || modules.find((m) => m.id === p?.current_module?.id) || null;
  const canComplete = (m) => !!m && !m.is_completed && (!m.is_locked_until_prev || modules.filter((x) => x.order < m.order).every((x) => x.is_completed));

  const startWorkout = async () => {
    if (!course) { toast.error(tl('No active course. Enroll in one from the Courses page.')); return; }
    setStarting(true);
    try {
      await workoutsService.start({ name: shown ? `${getLocalized(course, 'title')} — ${getLocalized(shown, 'title')}` : getLocalized(course, 'title') });
      toast.success(tl('Workout started! Log sets in Machine Guide or here.'));
    } catch (e) { toastError(e, tl('Couldn’t start the workout.')); } finally { setStarting(false); }
  };
  const markDone = async (m) => {
    setBusy(true);
    try { await catalogService.completeModule(enrollment.id, m.id); toast.success(tl('“{0}” marked as done 🎉', { 0: getLocalized(m, 'title') })); setSelectedId(null); refetchP(); refetchE(); } catch (e) { toastError(e, tl('Couldn’t mark this day as done.')); } finally { setBusy(false); }
  };
  const undo = async (m) => {
    if (!(await confirm({ title: tl('Mark as not done'), message: tl('Mark “{0}” as not done?', { 0: getLocalized(m, 'title') }) }))) return;
    setBusy(true);
    try { await catalogService.uncompleteModule(enrollment.id, m.id); toast.success(tl('Day marked as not done')); refetchP(); refetchE(); } catch (e) { toastError(e, tl('Couldn’t undo that.')); } finally { setBusy(false); }
  };

  if (!eLoading && !all.length) {
    return <Screen><Empty icon="play-circle" title={tl('No Active Course')} text={tl('Enroll in a course to unlock the guided player with workout tracking, exercise videos, and progress monitoring.')}
      action={<Button icon="menu-book" title={tl('Browse Courses')} onPress={() => router.push('/member/courses')} />} /></Screen>;
  }

  const weeks = {};
  modules.forEach((m) => { (weeks[m.week_number] = weeks[m.week_number] || []).push(m); });
  const videoUrl = shown?.video_url || course?.promo_video_url;

  return (
    <Screen onRefresh={() => { pull(); refetchP(); }}>
      <Label style={{ marginBottom: 6 }}>{tl('My courses')} ({all.length})</Label>
      <View style={{ gap: 6, marginBottom: S.md }}>
        {all.map((e) => (
          <Card key={e.id} accent={e.course?.id === target ? 'brand' : undefined} onPress={() => { setSelectedId(null); router.replace(`/member/player/${e.course?.id}`); }} style={{ padding: 10, gap: 6 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="titleMd" style={{ flex: 1 }} numberOfLines={1}>{getLocalized(e.course, 'title')}</Txt>
              <Txt v="labelMd" color={e.status === 'completed' ? C.success : C.onSurfaceVariant}>{e.status === 'completed' ? tl('Completed') : tl('{0}% done', { 0: e.progress_percent || 0 })}</Txt>
            </Row>
            <Progress value={(e.progress_percent || 0) / 100} height={4} />
          </Card>
        ))}
      </View>

      {pLoading || eLoading || !course ? <Loading /> : (
        <>
          <Badge label={enrollment?.status === 'completed' ? tl('Course Complete') : tl('Live Curriculum')} tone={enrollment?.status === 'completed' ? 'good' : 'brand'} />
          <Txt v="headlineLg" upper style={{ marginTop: 6 }}>{getLocalized(course, 'title')}</Txt>
          {shown ? <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Week {0} · Day {1}', { 0: shown.week_number, 1: shown.day_number })} • {getLocalized(shown, 'title')}</Txt> : null}

          {videoUrl ? <VideoPlayer key={videoUrl} url={videoUrl} thumbnail={course.cover_image_url} /> : (
            <Card style={{ alignItems: 'center', padding: S.xl }}><Icon name="videocam-off" size={36} /><Txt color={C.onSurfaceVariant}>{tl('No video for this day.')}</Txt></Card>
          )}
          {shown && getLocalized(shown, 'description') ? <Txt color={C.onSurfaceVariant} style={{ marginTop: S.sm }}>{getLocalized(shown, 'description')}</Txt> : null}

          <Row wrap style={{ marginVertical: S.md }}>
            <Button icon="fitness_center" title={starting ? tl('Starting...') : tl('Start Workout')} loading={starting} onPress={startWorkout} />
            {shown?.pdf_url ? <Button icon="picture-as-pdf" variant="secondary" title={tl('Day PDF')} onPress={() => Linking.openURL(shown.pdf_url)} /> : null}
            <Button icon="precision_manufacturing" variant="ghost" title={tl('Machine guide')} onPress={() => router.push('/member/machine-guide')} />
          </Row>

          {shown ? (
            <Card style={{ gap: 8, marginBottom: S.md }}>
              <Label>{tl('Week {0} · Day {1}', { 0: shown.week_number, 1: shown.day_number })}</Label>
              <Txt v="titleMd">{getLocalized(shown, 'title')}</Txt>
              <Txt color={C.onSurfaceVariant}>{shown.is_completed ? tl('You’ve finished this day.') : canComplete(shown) ? tl('Watch the session, train, then mark the day as done.') : tl('Finish the earlier days first — days unlock in order.')}</Txt>
              {shown.is_completed ? <Button icon="undo" variant="secondary" title={tl('Mark as not done')} loading={busy} onPress={() => undo(shown)} />
                : <Button icon={canComplete(shown) ? 'task-alt' : 'lock'} title={busy ? tl('Saving…') : tl('Mark day as done')} disabled={!canComplete(shown)} loading={busy} onPress={() => markDone(shown)} />}
            </Card>
          ) : null}

          <Card style={{ flexDirection: 'row', gap: S.sm, marginBottom: S.md }}>
            <Avatar uri={trainer?.user?.avatar} name={trainer?.user?.full_name || course?.trainer_name} />
            <View style={{ flex: 1, gap: 4 }}>
              <Txt v="titleMd">{trainer?.user?.full_name || course?.trainer_name || tl('Your Coach')}</Txt>
              <Label>{trainer?.title || tl('Instructor')}</Label>
              <Txt color={C.onSurfaceVariant}>{trainer?.bio || getLocalized(course, 'description') || tl('Follow the day-by-day protocol. Log each set to sync your velocity and tonnage to your profile.')}</Txt>
              {trainer && getLocalized(trainer, 'credentials') ? <Txt style={{ fontSize: 12 }}>{tl('Credentials:')} {getLocalized(trainer, 'credentials')}</Txt> : null}
            </View>
          </Card>

          <Section title={tl('Course Syllabus')} action={<Txt v="labelMd" color={C.primary}>{enrollment?.progress_percent ?? 0}{tl('% Completed')}</Txt>}>
            <Txt color={C.onSurfaceVariant} style={{ marginBottom: 8, fontSize: 12 }}>{enrollment?.completed_count ?? 0} / {enrollment?.total_modules ?? modules.length} {tl('Modules')}</Txt>
            {Object.keys(weeks).sort((a, b) => a - b).map((w) => (
              <Card key={w} style={{ marginBottom: S.sm, gap: 4 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt v="headlineMd" upper>{tl('Week')} {String(w).padStart(2, '0')}</Txt>
                  {weeks[w].every((m) => m.is_completed) ? <Badge label={tl('Completed')} tone="good" /> : weeks[w].some((m) => m.is_current) ? <Badge label={tl('In Progress')} tone="brand" /> : null}
                </Row>
                {weeks[w].map((m) => (
                  <Card key={m.id} onPress={() => setSelectedId(m.id)} accent={shown?.id === m.id ? 'brand' : undefined} style={{ padding: 10, backgroundColor: C.surfaceContainer }}>
                    <Row>
                      <Icon name={m.is_completed ? 'check-circle' : m.is_current ? 'play-circle' : 'radio-button-unchecked'} color={m.is_completed ? C.success : m.is_current ? C.primary : C.outline} />
                      <View style={{ flex: 1 }}>
                        <Txt v="titleMd">{tl('Day {0}', { 0: m.day_number })} · {getLocalized(m, 'title')}</Txt>
                        <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('{0} min', { 0: m.duration_minutes })}</Txt>
                      </View>
                    </Row>
                  </Card>
                ))}
              </Card>
            ))}
          </Section>
        </>
      )}
    </Screen>
  );
}
