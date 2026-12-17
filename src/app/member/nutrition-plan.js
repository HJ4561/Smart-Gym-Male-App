// Member → My Nutrition: each active plan (one per nutritionist), daily targets vs today, the
// nutritionist's message.
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApi } from '../../hooks/useApi';
import { nutritionService } from '../../services/nutritionService';
import { formatDateTime, formatNumber } from '../../utils/format';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Label, Row, Button, Chips, Empty, Loading, Icon, Avatar, Progress, Notice, LinkText, C, S } from '../../ui';

export const GOAL_LABEL = { hypertrophy: 'Build muscle', fat_loss: 'Lose fat', recomp: 'Recomposition', maintenance: 'Maintain', endurance: 'Endurance' };

export default function NutritionPlan() {
  const router = useRouter();
  const { data: plans, loading, error, pull, refreshing } = useApi(() => nutritionService.myPlans(), [], { showError: false });
  const { data: summary, refetch: refetchSummary } = useApi(() => nutritionService.dailySummary(), [], { showError: false });
  const [picked, setPicked] = useState(null);
  const list = Array.isArray(plans) ? plans : [];
  const plan = list.find((p) => p.id === picked) || list[0];
  if (loading) return <Screen><Loading /></Screen>;
  if (error || !plan) {
    return <Screen><Empty icon="restaurant" title={tl('You don’t have a nutrition plan yet')}
      text={tl('Pick a nutritionist, choose your goal and you’ll get daily targets straight away. Your nutritionist then reviews them and leaves you a message here.')}
      action={<Button title={tl('Find a nutritionist')} onPress={() => router.push('/member/nutritionists')} />} /></Screen>;
  }
  const name = plan.nutritionist_name || tl('Your nutritionist');
  const c = summary?.consumed || {};
  const targets = [
    ['local_fire_department', tl('Calories'), plan.target_calories, c.calories, tl('kcal')],
    ['egg', tl('Protein'), plan.target_protein_g, c.protein_g, 'g'],
    ['bakery-dining', tl('Carbs'), plan.target_carbs_g, c.carbs_g, 'g'],
    ['opacity', tl('Fats'), plan.target_fats_g, c.fats_g, 'g'],
    ['water_drop', tl('Water'), plan.target_water_ml, c.water_ml, 'ml'],
  ];
  return (
    <Screen onRefresh={() => { pull(); refetchSummary(); }} refreshing={refreshing}>
      <Txt v="headlineLg" upper>{plan.name}</Txt>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.md }}>{tl('Goal')}: {tl(GOAL_LABEL[plan.goal] || plan.goal)}{plan.cycle_weeks ? ` · ${tl('{0}-week cycle', { 0: plan.cycle_weeks })}` : ''}</Txt>
      {list.length > 1 ? <Chips value={plan.id} onChange={setPicked} options={list.map((p) => ({ value: p.id, label: `${p.nutritionist_name || tl('Your nutritionist')} · ${tl(GOAL_LABEL[p.goal] || p.goal)}` }))} /> : null}
      {plan.reviewed_at ? <Notice tone="good" icon="verified">{tl('Reviewed by {0} on {1}.', { 0: name, 1: formatDateTime(plan.reviewed_at) })}</Notice>
        : <Notice tone="warn" icon="pending">{tl('Pending review by your nutritionist.')} {tl('These are starter targets for your goal — {0} will adjust them for you.', { 0: name })}</Notice>}
      <Card style={{ gap: S.sm, marginBottom: S.md }}>
        <Row style={{ justifyContent: 'space-between' }}><Txt v="headlineMd" upper>{tl('Daily targets')}</Txt><Label>{tl('Today so far')}</Label></Row>
        {targets.map(([icon, label, target, done, unit]) => {
          const pct = target ? Math.min(100, Math.round((Number(done || 0) / target) * 100)) : 0;
          return (
            <View key={label} style={{ gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Row gap={6}><Icon name={icon} size={16} color={C.primary} /><Txt v="titleMd">{label}</Txt></Row>
                <Txt v="titleMd">{formatNumber(target)} <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{unit}</Txt></Txt>
              </Row>
              <Progress value={pct / 100} />
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{formatNumber(Math.round(Number(done || 0)))} {unit} · {pct}%</Txt>
            </View>
          );
        })}
        <Button icon="add-circle" title={tl('Log a meal or water')} onPress={() => router.push('/member/nutritionists')} />
      </Card>
      <Card style={{ gap: 8 }}>
        <Row>
          <Avatar uri={plan.nutritionist_avatar} name={name} />
          <View style={{ flex: 1 }}>
            <Label>{tl('Message from your nutritionist')}</Label>
            <Txt v="titleMd">{name}</Txt>
            {plan.nutritionist_credentials ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{plan.nutritionist_credentials}</Txt> : null}
          </View>
        </Row>
        <Txt color={plan.notes ? C.onSurface : C.onSurfaceVariant}>{plan.notes || (plan.reviewed_at ? tl('{0} didn’t leave a note this time.', { 0: name }) : tl('{0} will leave you a message here after reviewing your plan.', { 0: name }))}</Txt>
        {plan.nutritionist_id ? <LinkText onPress={() => router.push(`/member/nutritionists/${plan.nutritionist_id}`)}>{tl('View profile / change goal')}</LinkText> : null}
      </Card>
    </Screen>
  );
}
