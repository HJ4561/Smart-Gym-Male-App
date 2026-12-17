// One course: what it is, who teaches it, the week-by-week syllabus, reviews; enrol / buy / open.
import { useMemo, useState } from 'react';
import { Image, View } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useApi } from '../../../hooks/useApi';
import { catalogService } from '../../../services/catalogService';
import PaySheet from '../../../components/PaySheet';
import ReviewForm, { ReviewList } from '../../../components/ReviewForm';
import { categoryLabel, LEVEL_LABEL } from '../../../utils/courseOptions';
import { formatSAR } from '../../../utils/money';
import { getLocalized, tl } from '../../../i18n';
import { Screen, Card, Txt, Label, Row, Button, Section, Empty, Loading, Icon, Avatar, StatGrid, Stat, C, S } from '../../../ui';
import { toast, toastError } from '../../../ui/feedback';

export default function CourseDetail() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [buying, setBuying] = useState(false);
  const [busy, setBusy] = useState(false);
  const { data: c, loading, error, refetch, refreshing, pull } = useApi(() => catalogService.course(id), [id], { showError: false });
  const weeks = useMemo(() => {
    const out = new Map();
    (c?.modules || []).forEach((m) => { if (!out.has(m.week_number)) out.set(m.week_number, []); out.get(m.week_number).push(m); });
    return [...out.entries()].sort((a, b) => a[0] - b[0]);
  }, [c]);
  const openPlayer = () => router.push(`/member/player/${c.id}`);
  const enroll = async () => {
    if (!c.free_for_me) { setBuying(true); return; }
    setBusy(true);
    try { await catalogService.enroll(c.id); toast.success(tl('Enrolled in {0}! Opening player...', { 0: getLocalized(c, 'title') })); openPlayer(); } catch (e) {
      if (e.response?.status === 402) setBuying(true); else toastError(e, tl('Failed to enroll'));
    } finally { setBusy(false); }
  };
  if (loading && !c) return <Screen><Loading /></Screen>;
  if (error || !c) return <Screen><Empty icon="menu-book" title={tl('This course isn’t available.')} action={<Button title={tl('Browse courses →')} variant="outline" onPress={() => router.replace('/member/courses')} />} /></Screen>;
  const price = Number(c.price) > 0 ? formatSAR(c.price) : tl('Free');
  return (
    <Screen padded={false} onRefresh={pull} refreshing={refreshing}>
      <Stack.Screen options={{ title: getLocalized(c, 'title') }} />
      <View style={{ height: 210, backgroundColor: C.surfaceHigh }}>
        {c.cover_image_url ? <Image source={{ uri: c.cover_image_url }} style={{ width: '100%', height: '100%' }} /> : null}
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: S.md, backgroundColor: 'rgba(14,14,15,0.7)' }}>
          <Label color={C.primary}>{categoryLabel(c.category)} · {LEVEL_LABEL[c.level] || c.level}</Label>
          <Txt v="headlineLg" upper>{getLocalized(c, 'title')}</Txt>
          {getLocalized(c, 'subtitle') ? <Txt color={C.onSurfaceVariant}>{getLocalized(c, 'subtitle')}</Txt> : null}
        </View>
      </View>
      <View style={{ padding: S.md }}>
        <Row style={{ justifyContent: 'space-between', marginBottom: S.md }}>
          <Txt v="headlineLg" color={C.primary}>{price}</Txt>
          {c.enrolled ? <Button icon="play-circle" title={tl('Open in player')} onPress={openPlayer} />
            : <Button icon="touch-app" loading={busy} title={c.free_for_me ? tl('Enroll free') : tl('Buy for {0}', { 0: price })} onPress={enroll} />}
        </Row>
        <StatGrid>
          <Stat label={tl('Length')} value={tl('{0} weeks', { 0: c.duration_weeks })} />
          <Stat label={tl('Days per week')} value={c.days_per_week} />
          <Stat label={tl('Per session')} value={tl('{0} min', { 0: c.estimated_minutes_per_session })} />
          <Stat label={tl('Lessons')} value={c.modules?.length || 0} />
        </StatGrid>
        {c.trainer ? (
          <Card onPress={() => router.push(`/member/trainers/${c.trainer.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm, marginBottom: S.md }}>
            <Avatar uri={c.trainer.photo_url} name={c.trainer.user?.full_name} />
            <View style={{ flex: 1 }}><Txt v="titleMd">{c.trainer.user?.full_name}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{getLocalized(c.trainer, 'title')}</Txt></View>
            <Icon name="chevron-right" />
          </Card>
        ) : null}
        {getLocalized(c, 'description') ? <Section title={tl('About this course')}><Txt color={C.onSurfaceVariant}>{getLocalized(c, 'description')}</Txt></Section> : null}
        <Section title={tl('Syllabus')}>
          {!c.enrolled ? <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Videos and notes unlock when you enroll.')}</Txt> : null}
          {weeks.length === 0 ? <Txt color={C.onSurfaceVariant}>{tl('No lessons yet.')}</Txt> : weeks.map(([week, mods]) => (
            <Card key={week} style={{ marginBottom: S.sm, gap: 8 }}>
              <Txt v="headlineMd" upper>{tl('Week {0}', { 0: week })}</Txt>
              {mods.map((m) => (
                <Row key={m.id} style={{ alignItems: 'flex-start' }}>
                  <Label color={C.primary} style={{ width: 52 }}>{tl('Day {0}', { 0: m.day_number })}</Label>
                  <View style={{ flex: 1 }}>
                    <Txt v="titleMd">{getLocalized(m, 'title')}</Txt>
                    {getLocalized(m, 'description') ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{getLocalized(m, 'description')}</Txt> : null}
                  </View>
                  {!c.enrolled ? <Icon name="lock" size={16} /> : null}
                  <Txt v="labelMd" color={C.onSurfaceVariant}>{tl('{0} min', { 0: m.duration_minutes })}</Txt>
                </Row>
              ))}
            </Card>
          ))}
        </Section>
        <Section title={tl('Reviews')}>
          <ReviewForm target={c} onSaved={refetch} heading={tl('Rate this course')} placeholder={tl('What did you think of the course? (optional)')} send={(body) => catalogService.reviewCourse(c.id, body)} />
          <ReviewList reviews={c.reviews} />
        </Section>
      </View>
      <PaySheet request={buying ? { purpose: 'course', course_id: c.id } : null} title={getLocalized(c, 'title')} allowCredit
        onPaid={() => { toast.success(tl('Enrolled! Opening player...')); setBuying(false); openPlayer(); }}
        onClose={() => { setBuying(false); refetch(); }} />
    </Screen>
  );
}
