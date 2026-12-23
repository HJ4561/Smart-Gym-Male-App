// Nutrition portal → Today: clients, plans to set up, paused, awaiting payment.
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApi } from '../../../hooks/useApi';
import { nutritionistService as api } from '../../../services/nutritionistService';
import { formatDay } from '../../../utils/format';
import { tl } from '../../../i18n';
import { Screen, Card, Txt, Row, Section, Loading, Stat, StatGrid, Notice, LinkText, Icon, C, S } from '../../../ui';
import ClockCard from '../../../components/ClockCard';

export default function NutritionHome() {
  const router = useRouter();
  const { data, loading, pull, refreshing } = useApi(() => api.me(), [], { poll: 30000 });
  const { data: toReview, refetch } = useApi(() => api.plans({ status: 'to_review' }), [], { poll: 30000 });
  const s = data?.stats || {};
  const list = Array.isArray(toReview) ? toReview : toReview?.results || [];
  return (
    <Screen onRefresh={() => { pull(); refetch(); }} refreshing={refreshing}>
      <ClockCard style={{ marginBottom: S.md }} />
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('New plans to set up, your clients and their progress. Plans you set go straight to the member.')}</Txt>
      {loading && !data ? <Loading /> : (
        <StatGrid>
          <Stat icon="groups" label={tl('Active clients')} value={s.active_clients} onPress={() => router.push('/nutrition/clients?status=active')} />
          <Stat icon="pending-actions" tone="warn" label={tl('Plans to review')} value={s.to_review} onPress={() => router.push('/nutrition/clients?status=to_review')} />
          <Stat icon="pause-circle" label={tl('Paused')} value={s.paused} onPress={() => router.push('/nutrition/clients?status=paused')} />
          <Stat icon="hourglass-top" label={tl('Awaiting payment')} value={s.awaiting_payment} />
        </StatGrid>
      )}
      {data?.profile?.pending_change ? <Notice tone="warn">{tl('Your profile change is waiting for an admin. Members see your current profile until then.')}</Notice> : null}
      <Section title={tl('Plans to review')} action={<LinkText onPress={() => router.push('/nutrition/clients?status=to_review')}>{tl('See all')}</LinkText>}>
        {!toReview ? <Loading /> : !list.length ? <Txt color={C.onSurfaceVariant}>{tl('You’re up to date — no new plans to set up.')}</Txt> : (
          <View style={{ gap: 6 }}>
            {list.slice(0, 8).map((p) => (
              <Card key={p.id} onPress={() => router.push(`/nutrition/clients/${p.member_id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm, padding: 12 }}>
                <View style={{ flex: 1 }}><Txt v="titleMd">{p.member}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl(p.goal_label)} · {formatDay(p.created_at)}</Txt></View>
                <Icon name="chevron-right" />
              </Card>
            ))}
          </View>
        )}
      </Section>
    </Screen>
  );
}
