// Nutrition portal → Clients: members with a plan from me; open one for meals, scans and the plan.
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useApi, useDebounced } from '../../../hooks/useApi';
import { nutritionistService as api } from '../../../services/nutritionistService';
import { tl } from '../../../i18n';
import { Screen, Card, Txt, Row, Chips, SearchBar, Empty, Loading, Avatar, Badge, C, S } from '../../../ui';

export const STATUSES = [['active', tl('Active')], ['to_review', tl('To review')], ['paused', tl('Paused')], ['completed', tl('Completed')], ['archived', tl('Archived')]];
export function PlanBadge({ plan }) {
  if (!plan) return null;
  const review = plan.status === 'active' && !plan.reviewed_at;
  return <Badge label={review ? tl('To review') : tl(plan.status)} tone={review ? 'warn' : plan.status === 'active' ? 'good' : plan.status === 'paused' ? 'warn' : 'neutral'} />;
}

export default function NutritionClients() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(params.status || '');
  const search = useDebounced(q);
  const { data, loading, pull, refreshing } = useApi(() => api.clients({ q: search || undefined, status: status || undefined }), [search, status], { poll: 30000 });
  const rows = Array.isArray(data) ? data : data?.results || [];
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Members with a plan from you. Open one to see their meals, scans and progress, and adjust their plan.')}</Txt>
      <Chips value={status} onChange={setStatus} options={[{ value: '', label: tl('All') }, ...STATUSES.map(([value, label]) => ({ value, label }))]} />
      <SearchBar value={q} onChangeText={setQ} placeholder={tl('Search name or email…')} />
      {loading && !data ? <Loading /> : !rows.length ? <Empty icon="groups" title={q || status ? tl('No clients match.') : tl('No clients yet. Members choose you from the Nutritionists page.')} /> : (
        <View style={{ gap: S.sm }}>
          {rows.map((r) => (
            <Card key={r.id} onPress={() => router.push(`/nutrition/clients/${r.id}`)} style={{ gap: 4 }}>
              <Row><Avatar name={r.name} size={38} /><View style={{ flex: 1 }}><Txt v="titleMd">{r.name}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{r.email}</Txt></View><PlanBadge plan={r.plan} /></Row>
              <Txt style={{ fontSize: 12 }}>{r.plan ? `${tl(r.plan.goal_label)} · ${r.plan.target_calories} kcal · ${r.plan.target_protein_g} g` : '—'}</Txt>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Meals logged (14 days)')}: {r.meals_14d}</Txt>
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}
