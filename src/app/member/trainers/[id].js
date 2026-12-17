// A coach's profile: banner, specialties, philosophy, impact, their courses, reviews, booking.
import { Image, View } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useApi } from '../../../hooks/useApi';
import { catalogService } from '../../../services/catalogService';
import BookingPanel from '../../../components/BookingPanel';
import ReviewForm, { ReviewList } from '../../../components/ReviewForm';
import { formatSAR } from '../../../utils/money';
import { getLocalized, tl } from '../../../i18n';
import { Screen, Card, Txt, Label, Row, Badge, Section, Empty, Loading, Icon, Avatar, Stat, StatGrid, Button, C, S } from '../../../ui';

export default function TrainerProfile() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { data: t, loading, refetch, refreshing, pull } = useApi(() => catalogService.trainer(id), [id]);
  if (loading) return <Screen><Loading /></Screen>;
  if (!t) return <Screen><Empty icon="person-off" title={tl('Trainer not found')} text={tl('This profile may have been moved or is no longer available.')} action={<Button title={tl('Back to Directory')} variant="outline" onPress={() => router.replace('/member/trainers')} />} /></Screen>;
  const name = t.user?.full_name || t.user_name || t.name;
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Stack.Screen options={{ title: name }} />
      <Card style={{ alignItems: 'center', gap: 6, marginBottom: S.md }}>
        <Avatar uri={t.photo_url} name={name} size={96} />
        <Row gap={6}><Txt v="headlineLg" upper>{name}</Txt>{t.is_verified ? <Icon name="verified" color={C.info} /> : null}</Row>
        <Txt color={C.onSurfaceVariant}>{getLocalized(t, 'title') || tl('Coach')}</Txt>
        <Row wrap style={{ justifyContent: 'center' }}>
          {t.is_verified ? <Badge label={tl('Verified Coach')} tone="info" /> : null}
          <Badge label={t.is_accepting_clients ? tl('Accepting Athletes') : tl('Not taking new clients')} tone={t.is_accepting_clients ? 'good' : 'neutral'} />
        </Row>
      </Card>
      <StatGrid>
        <Stat label={tl('Athlete Rating')} value={Number(t.rating) > 0 ? Number(t.rating).toFixed(1) : tl('New')} hint={tl('{0} Reviews', { 0: t.total_reviews || 0 })} icon="star" />
        <Stat label={tl('Athletes Coached')} value={t.total_students ?? 0} icon="groups" />
        <Stat label={tl('Experience')} value={`${t.years_experience ?? 0} ${tl('YRS')}`} icon="workspace-premium" />
        <Stat label={tl('Session Rate')} value={Number(t.hourly_rate) > 0 ? formatSAR(t.hourly_rate) : tl('Free')} hint={tl('Per 60-min session')} icon="payments" />
      </StatGrid>
      <BookingPanel trainer={t} />
      {getLocalized(t, 'specialties')?.length ? <Row wrap gap={6} style={{ marginBottom: S.md }}>{getLocalized(t, 'specialties').map((s) => <Badge key={s} label={s} tone="brand" />)}</Row> : null}
      {getLocalized(t, 'bio') ? <Section title={tl('Coaching Philosophy')}><Card><Txt color={C.onSurfaceVariant}>{getLocalized(t, 'bio')}</Txt></Card></Section> : null}
      <Section title={tl('Courses by this trainer')}>
        {(t.courses || []).length ? (
          <View style={{ gap: S.sm }}>
            {t.courses.map((c) => (
              <Card key={c.id} onPress={() => router.push(`/member/courses/${c.id}`)} style={{ flexDirection: 'row', gap: S.sm, alignItems: 'center' }}>
                {c.cover_image_url ? <Image source={{ uri: c.cover_image_url }} style={{ width: 64, height: 64, borderRadius: 8 }} /> : <Icon name="school" size={28} />}
                <View style={{ flex: 1 }}>
                  <Txt v="titleMd">{getLocalized(c, 'title')}</Txt>
                  <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{c.duration_weeks} {tl('Weeks')} · {Number(c.price) > 0 ? formatSAR(c.price) : tl('Free')}</Txt>
                </View>
                <Icon name="chevron-right" />
              </Card>
            ))}
          </View>
        ) : <Txt color={C.onSurfaceVariant}>{tl('This trainer hasn\'t published any courses yet.')}</Txt>}
      </Section>
      <Section title={tl('Reviews')}>
        {!t.my_review?.id ? <ReviewForm target={t} onSaved={refetch} /> : null}
        <ReviewList reviews={t.reviews} />
      </Section>
    </Screen>
  );
}
