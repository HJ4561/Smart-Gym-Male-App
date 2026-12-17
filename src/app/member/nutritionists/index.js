// Member → Nutritionists ("Nutrition & Macro Sync"): today's macros vs targets, add water, log a
// meal, latest DEXA scan; the featured nutritionist and the rest (search name / specialty).
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApi, useDebounced } from '../../../hooks/useApi';
import { nutritionService } from '../../../services/nutritionService';
import MealForm from '../../../components/MealForm';
import { formatSAR } from '../../../utils/money';
import { getLocalized, tl } from '../../../i18n';
import { Screen, Card, Txt, Label, Row, Button, Badge, SearchBar, Section, Empty, Loading, Avatar, Progress, ErrorBox, Icon, C, S } from '../../../ui';
import { toast, toastError } from '../../../ui/feedback';

function NutritionistCard({ n, featured, assigned, onOpen }) {
  const photo = n.photo_url || n.user?.avatar;
  return (
    <Card onPress={onOpen} accent={featured ? 'brand' : undefined} style={{ gap: 8 }}>
      <Row>
        <Avatar uri={photo} name={n.user?.full_name} size={featured ? 64 : 50} />
        <View style={{ flex: 1 }}>
          <Row gap={6}><Txt v="titleLg" numberOfLines={1}>{n.user?.full_name}</Txt>{assigned ? <Badge label={tl('Assigned')} tone="good" /> : null}</Row>
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }} numberOfLines={1}>{getLocalized(n, 'title')}{getLocalized(n, 'credentials') ? ` · ${getLocalized(n, 'credentials')}` : ''}</Txt>
        </View>
      </Row>
      <Txt color={C.onSurfaceVariant} numberOfLines={3}>{getLocalized(n, 'bio') || tl('Sports nutrition specialist')}</Txt>
      {Array.isArray(getLocalized(n, 'specialties')) && getLocalized(n, 'specialties').length ? <Row wrap gap={4}>{getLocalized(n, 'specialties').slice(0, 3).map((s) => <Badge key={s} label={s} tone="neutral" />)}</Row> : null}
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={4}><Icon name="star" size={15} color="#fbbf24" /><Txt v="labelMd">{Number(n.rating) > 0 ? Number(n.rating).toFixed(1) : tl('New')} ({n.total_reviews || 0})</Txt></Row>
        <Txt v="titleMd" color={C.primary}>{formatSAR(n.hourly_rate)} <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>/ {tl('consultation')}</Txt></Txt>
      </Row>
    </Card>
  );
}

export default function Nutritionists() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [mealOpen, setMealOpen] = useState(false);
  const search = useDebounced(q);
  const { data: list0, loading, error, refetch, refreshing, pull } = useApi(() => nutritionService.nutritionists({ q: search.trim() || undefined }), [search]);
  const { data: summary, refetch: refetchSummary } = useApi(() => nutritionService.dailySummary(), [], { showError: false });
  const { data: plan } = useApi(() => nutritionService.myPlan(), [], { showError: false });
  const { data: myPlans } = useApi(() => nutritionService.myPlans(), [], { showError: false });
  const { data: dexa } = useApi(() => nutritionService.latestDexa(), [], { showError: false });
  const mine = new Set((Array.isArray(myPlans) ? myPlans : []).map((p) => Number(p.nutritionist_id)));
  const list = Array.isArray(list0) ? list0 : [];
  const consumed = summary?.consumed || {};
  const targets = summary?.targets || {};
  const featured = list.find((n) => n.is_featured) || [...list].sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0))[0] || null;
  const others = list.filter((n) => n.id !== featured?.id);
  const macros = [
    [tl('Calories'), consumed.calories || 0, targets.calories || 0, 'kcal'],
    [tl('Protein'), Math.round(consumed.protein_g || 0), targets.protein_g || 0, 'g'],
    [tl('Carbs'), Math.round(consumed.carbs_g || 0), targets.carbs_g || 0, 'g'],
    [tl('Fats'), Math.round(consumed.fats_g || 0), targets.fats_g || 0, 'g'],
  ];
  const remaining = (targets.calories || 0) - (consumed.calories || 0);
  const addWater = async (ml) => { try { await nutritionService.addWater(ml); toast.success(tl('+{0}ml', { 0: ml })); refetchSummary(); } catch (e) { toastError(e, tl('Failed to add water')); } };
  const logMeal = async (body) => { await nutritionService.logMeal(body); toast.success(tl('Meal logged!')); refetchSummary(); };

  return (
    <Screen onRefresh={() => { pull(); refetchSummary(); }} refreshing={refreshing}>
      <Label color={C.primary}>{tl('Clinical Sports Nutrition')}</Label>
      <Txt v="headlineLg" upper>{tl('Nutrition &')} <Txt v="headlineLg" upper color={C.primaryContainer}>{tl('Macro Sync')}</Txt></Txt>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.md }}>{tl('Track macros, log meals, and consult certified sports dietitians.')}</Txt>

      <Card style={{ gap: S.sm, marginBottom: S.md }}>
        <Label color={C.primary}>{tl('Live Telemetry')}</Label>
        <Txt v="headlineMd" upper>{tl('Today\'s Macros')}</Txt>
        {plan ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{plan.reviewed_at ? tl('Targets set by {0}.', { 0: plan.nutritionist_name || tl('your nutritionist') }) : tl('Starter targets for your goal — {0} will review them shortly.', { 0: plan.nutritionist_name || tl('your nutritionist') })}</Txt> : null}
        {!plan ? <Txt color={C.onSurfaceVariant}>{tl('No active plan — request one from a nutritionist to unlock tracking.')}</Txt> : (
          <>
            <Card accent="brand" style={{ backgroundColor: C.surfaceContainer }}>
              <Label>{tl('Daily Target')} · {tl(plan.goal)}</Label>
              <Txt v="displayXl">{targets.calories || 0}</Txt>
              <Txt color={C.onSurfaceVariant}>{consumed.calories || 0} {tl('consumed')} · {remaining > 0 ? tl('{0} left', { 0: remaining }) : tl('Complete')}</Txt>
            </Card>
            {macros.map(([label, done, target, unit]) => {
              const pct = target > 0 ? Math.min(100, Math.round((done / target) * 100)) : 0;
              return (
                <View key={label} style={{ gap: 4 }}>
                  <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd">{label}</Txt><Txt color={C.onSurfaceVariant}>{done} / {target} {unit}</Txt></Row>
                  <Progress value={pct / 100} />
                  <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{pct}{tl('% of target')} · {target - done > 0 ? tl('{0} left', { 0: target - done }) : tl('Complete')}</Txt>
                </View>
              );
            })}
            <View style={{ gap: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd">{tl('Water')}</Txt><Txt color={C.onSurfaceVariant}>{consumed.water_ml || 0} / {targets.water_ml || 4000} ml</Txt></Row>
              <Progress value={Math.min(1, (consumed.water_ml || 0) / (targets.water_ml || 4000))} color={C.info} />
              <Row>{[250, 500, 750].map((ml) => <Button key={ml} small variant="secondary" icon="water_drop" title={`+${ml}ml`} onPress={() => addWater(ml)} />)}</Row>
            </View>
            <View style={{ gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd" style={{ flex: 1 }}>{tl('Body Composition / Biometrics (DEXA)')}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{dexa?.scan_date || tl('No data')}</Txt></Row>
              {dexa ? (
                <Row gap={S.lg}>
                  <View><Label>{tl('Body Fat')}</Label><Txt v="titleLg">{Number(dexa.body_fat_percent).toFixed(1)}%</Txt></View>
                  <View><Label>{tl('Lean')}</Label><Txt v="titleLg">{Number(dexa.lean_mass_kg).toFixed(1)}kg</Txt></View>
                  <View><Label>{tl('Visceral')}</Label><Txt v="titleLg">{dexa.visceral_fat_kg ? tl('{0}kg', { 0: Number(dexa.visceral_fat_kg).toFixed(1) }) : tl('N/A')}</Txt></View>
                </Row>
              ) : <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('No DEXA scan on record — upload one to track body composition.')}</Txt>}
            </View>
            <Button icon="restaurant" title={tl('Log a Meal')} onPress={() => setMealOpen(true)} full />
          </>
        )}
      </Card>

      {error ? <ErrorBox message={tl('Failed to load nutritionists.')} onRetry={refetch} /> : null}
      <SearchBar value={q} onChangeText={setQ} placeholder={tl('Search name or specialty…')} />
      {loading ? <Loading /> : !list.length ? <Empty icon="restaurant" title={q ? tl('No matches') : tl('No Nutritionists Yet')} /> : (
        <>
          {featured ? <View style={{ marginBottom: S.md }}><NutritionistCard n={featured} featured assigned={mine.has(Number(featured.id))} onOpen={() => router.push(`/member/nutritionists/${featured.id}`)} /></View> : null}
          {others.length ? (
            <Section title={plan?.nutritionist_name ? tl('Additional Specialists') : tl('Elite Specialists')}>
              <View style={{ gap: S.sm }}>{others.map((n) => <NutritionistCard key={n.id} n={n} assigned={mine.has(Number(n.id))} onOpen={() => router.push(`/member/nutritionists/${n.id}`)} />)}</View>
            </Section>
          ) : null}
        </>
      )}
      <MealForm open={mealOpen} onClose={() => setMealOpen(false)} onSubmit={logMeal} />
    </Screen>
  );
}
