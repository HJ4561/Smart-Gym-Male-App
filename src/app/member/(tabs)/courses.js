// Member → Courses: the course catalogue (search, level, sort), the featured course, enrol free
// courses (or ones included in the plan) and buy paid ones; enrolled courses open in the player.
import { useMemo, useState } from 'react';
import { Image, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApi, useDebounced } from '../../../hooks/useApi';
import { catalogService } from '../../../services/catalogService';
import { membersService } from '../../../services/membersService';
import PaySheet from '../../../components/PaySheet';
import { categoryLabel } from '../../../utils/courseOptions';
import { formatSAR } from '../../../utils/money';
import { getLocalized, tl } from '../../../i18n';
import { Screen, Card, Txt, Label, Row, Button, Badge, Chips, SearchBar, Select, Empty, Loading, Icon, Avatar, C, S } from '../../../ui';
import { toast, toastError } from '../../../ui/feedback';
import { BRAND } from '../../../variant';

const SORTS = [{ value: 'rating', label: tl('Top Rated') }, { value: 'price', label: tl('Price: Low to High') }, { value: '-price', label: tl('Price: High to Low') }];

export function CourseCard({ course, enrolled, onEnroll, onOpen }) {
  const image = course.cover_image_url || course.image;
  const trainer = course.trainer_name || BRAND;
  return (
    <Card onPress={onOpen} style={{ padding: 0, overflow: 'hidden' }}>
      <View style={{ height: 150, backgroundColor: C.surfaceHigh }}>
        {image ? <Image source={{ uri: image }} style={{ width: '100%', height: '100%' }} /> : null}
        <View style={{ position: 'absolute', top: 10, left: 10, right: 10, flexDirection: 'row', justifyContent: 'space-between' }}>
          <Badge label={categoryLabel(course.category)} tone="brand" solid />
          <Badge icon="star" label={Number(course.rating) > 0 ? `${Number(course.rating).toFixed(1)}${course.total_reviews ? ` (${course.total_reviews})` : ''}` : tl('New')} tone="neutral" solid />
        </View>
        {enrolled ? <Badge label={tl('Enrolled')} tone="brand" solid style={{ position: 'absolute', bottom: 10, left: 10 }} /> : null}
      </View>
      <View style={{ padding: S.md, gap: 6 }}>
        <Row gap={8}>
          <Avatar uri={course.trainer_avatar} name={trainer} size={26} />
          <Txt v="labelMd" color={C.onSurfaceVariant} style={{ flex: 1 }} numberOfLines={1}>{trainer}{getLocalized(course, 'trainer_title') ? ` · ${getLocalized(course, 'trainer_title')}` : ''}</Txt>
        </Row>
        <Txt v="titleLg">{getLocalized(course, 'title')}</Txt>
        <Txt color={C.onSurfaceVariant} numberOfLines={2}>{getLocalized(course, 'subtitle') || getLocalized(course, 'description')}</Txt>
        <Row gap={S.md}>
          <Row gap={4}><Icon name="calendar-today" size={14} /><Txt v="labelMd" color={C.onSurfaceVariant}>{course.duration_weeks ? tl('{0} weeks', { 0: course.duration_weeks }) : ''}</Txt></Row>
          <Row gap={4}><Icon name="signal-cellular-alt" size={14} /><Txt v="labelMd" color={C.onSurfaceVariant}>{tl(course.level?.replace('_', ' ') || 'All Levels')}</Txt></Row>
        </Row>
        <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
          <View>
            <Txt v="headlineMd" color={C.primary}>{course.free_for_me ? tl('Free') : formatSAR(course.price)}</Txt>
            <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{course.free_for_me && Number(course.price) > 0 ? tl('Included in your plan') : tl('Lifetime access')}</Txt>
          </View>
          <Button small icon={enrolled ? 'check-circle' : 'touch-app'} variant={enrolled ? 'success' : 'primary'}
            title={enrolled ? tl('Open') : course.free_for_me ? tl('Enroll') : tl('Buy & enroll')} onPress={enrolled ? onOpen : () => onEnroll(course)} />
        </Row>
      </View>
    </Card>
  );
}

export default function MemberCourses() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [level, setLevel] = useState('all');
  const [sort, setSort] = useState('rating');
  const [buying, setBuying] = useState(null);
  const q = useDebounced(search);
  const { data: courses, loading, refreshing, pull } = useApi(() => catalogService.courses(), []);
  const { data: found, loading: finding } = useApi(() => catalogService.courses({ q: q.trim() || undefined, level: level !== 'all' ? level : undefined, sort }), [q, level, sort]);
  const { data: enrollments, refetch: refetchEnrollments } = useApi(() => catalogService.enrollments(), []);
  const { data: membership } = useApi(() => membersService.myMembership(), [], { showError: false });
  const list = Array.isArray(courses) ? courses : [];
  const enrolledIds = useMemo(() => new Set((Array.isArray(enrollments) ? enrollments : []).map((e) => e.course?.id).filter(Boolean)), [enrollments]);
  const filtered = Array.isArray(found) ? found : [];
  const featured = list.find((c) => c.is_featured) || list[0];

  const openPlayer = (id) => router.push(`/member/player/${id}`);
  const enroll = async (course) => {
    if (!course.free_for_me) { setBuying(course); return; }
    try {
      await catalogService.enroll(course.id);
      toast.success(tl('Enrolled in {0}! Opening player...', { 0: getLocalized(course, 'title') }));
      refetchEnrollments();
      setTimeout(() => openPlayer(course.id), 600);
    } catch (e) { if (e.response?.status === 402) setBuying(course); else toastError(e, tl('Failed to enroll')); }
  };

  return (
    <Screen onRefresh={() => { pull(); refetchEnrollments(); }} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>
        {tl('{0} courses', { 0: list.length })}{membership?.plan?.display_name ? ` · ${membership.plan.display_name}` : ''}
      </Txt>
      {featured ? (
        <View style={{ marginBottom: S.md }}>
          <Label color={C.primary} style={{ marginBottom: 6 }}>{tl('Featured')}</Label>
          <CourseCard course={featured} enrolled={enrolledIds.has(featured.id)} onEnroll={enroll} onOpen={() => router.push(`/member/courses/${featured.id}`)} />
        </View>
      ) : null}
      <SearchBar value={search} onChangeText={setSearch} placeholder={tl('Search courses by name or category...')} />
      <Chips value={level} onChange={setLevel} options={[{ value: 'all', label: tl('All Levels') }, { value: 'beginner', label: tl('Beginner') }, { value: 'intermediate', label: tl('Intermediate') }, { value: 'advanced', label: tl('Advanced') }]} />
      <Select label={tl('Sort by:')} value={sort} onChange={setSort} options={SORTS} />
      {loading || (finding && !filtered.length) ? <Loading /> : filtered.length === 0 ? (
        <Empty icon="search-off" title={tl('No Courses Match')} text={tl('Try changing your filters or selecting a different discipline.')} />
      ) : (
        <View style={{ gap: S.md }}>
          {filtered.map((c) => <CourseCard key={c.id} course={c} enrolled={enrolledIds.has(c.id)} onEnroll={enroll} onOpen={() => router.push(`/member/courses/${c.id}`)} />)}
        </View>
      )}
      <PaySheet request={buying ? { purpose: 'course', course_id: buying.id } : null} title={buying ? getLocalized(buying, 'title') : ''} allowCredit
        onPaid={() => { const id = buying?.id; toast.success(tl('Enrolled! Opening player...')); refetchEnrollments(); setBuying(null); setTimeout(() => openPlayer(id), 600); }}
        onClose={() => { setBuying(null); refetchEnrollments(); }} />
    </Screen>
  );
}
