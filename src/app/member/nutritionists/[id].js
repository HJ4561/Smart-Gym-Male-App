// One nutritionist: about, specialties, how it works; request a plan for a goal (pay the
// consultation fee if any) or switch your goal for free.
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useApi } from '../../../hooks/useApi';
import { nutritionService } from '../../../services/nutritionService';
import PaySheet from '../../../components/PaySheet';
import { formatSAR } from '../../../utils/money';
import { getLocalized, tl } from '../../../i18n';
import { LOCKER_CREDIT_ENABLED } from '../../../config/features';
import { Screen, Card, Txt, Label, Row, Button, Badge, Section, Empty, Loading, Icon, Avatar, Stat, StatGrid, C, S } from '../../../ui';
import { toast, toastError } from '../../../ui/feedback';

const GOALS = [
  { id: 'hypertrophy', icon: 'fitness_center', label: 'Build muscle', kcal: 3200, protein: 200 },
  { id: 'fat_loss', icon: 'local_fire_department', label: 'Lose fat', kcal: 2000, protein: 180 },
  { id: 'recomp', icon: 'balance', label: 'Recomposition', kcal: 2500, protein: 190 },
  { id: 'maintenance', icon: 'self_improvement', label: 'Maintain', kcal: 2700, protein: 160 },
  { id: 'endurance', icon: 'directions-run', label: 'Endurance', kcal: 3000, protein: 150 },
];

export default function NutritionistProfile() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { data: n, loading, error, pull, refreshing } = useApi(() => nutritionService.nutritionist(id), [id], { showError: false });
  const { data: plans, refetch: refetchPlans } = useApi(() => nutritionService.myPlans(), [], { showError: false });
  const [goal, setGoal] = useState('hypertrophy');
  const [sending, setSending] = useState(false);
  const [payPlan, setPayPlan] = useState(null);
  if (loading) return <Screen><Loading /></Screen>;
  if (error || !n) return <Screen><Empty icon="person-off" title={tl('This nutritionist isn’t available.')} action={<Button variant="outline" title={tl('Back to nutrition')} onPress={() => router.replace('/member/nutritionists')} />} /></Screen>;
  const name = n.user?.full_name || tl('Nutritionist');
  const my = Array.isArray(plans) ? plans : [];
  const active = my.find((x) => Number(x.nutritionist_id) === Number(n.id)) || null;
  const chosen = GOALS.find((g) => g.id === goal);
  const request = async () => {
    setSending(true);
    try {
      const created = await nutritionService.requestPlan(n.id, goal);
      if (created.status === 'pending_payment') { setPayPlan(created); return; }
      toast.success(active ? tl('Goal updated — your nutritionist will review the new targets.') : tl('Plan requested from {0}', { 0: name }));
      refetchPlans();
      router.push('/member/nutrition-plan');
    } catch (e) { toastError(e, tl('Couldn’t request the plan. Please try again.')); } finally { setSending(false); }
  };
  const label = !n.is_accepting_clients ? tl('Not taking new clients') : sending ? tl('Sending…') : active && active.goal === goal ? tl('This is your current goal')
    : active ? tl('Switch goal (free)') : Number(n.hourly_rate) > 0 ? tl('Request plan · {0}', { 0: formatSAR(n.hourly_rate) }) : tl('Request plan');
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Stack.Screen options={{ title: name }} />
      <Card style={{ alignItems: 'center', gap: 6, marginBottom: S.md }}>
        <Avatar uri={n.photo_url || n.user?.avatar} name={name} size={90} />
        <Label color={C.primary}>{tl('Sports nutrition')}</Label>
        <Row gap={6}><Txt v="headlineLg" upper>{name}</Txt>{n.is_verified ? <Icon name="verified" color={C.info} /> : null}</Row>
        <Txt color={C.onSurfaceVariant} style={{ textAlign: 'center' }}>{getLocalized(n, 'title')}{getLocalized(n, 'credentials') ? ` · ${getLocalized(n, 'credentials')}` : ''}</Txt>
        <Row wrap style={{ justifyContent: 'center' }}>
          {active ? <Badge icon="check-circle" label={tl('Your nutritionist')} tone="brand" /> : null}
          <Badge icon={n.is_accepting_clients ? 'event-available' : 'event-busy'} label={n.is_accepting_clients ? tl('Taking new clients') : tl('Not taking new clients')} tone={n.is_accepting_clients ? 'good' : 'neutral'} />
        </Row>
      </Card>
      <StatGrid>
        <Stat icon="star" label={n.total_reviews > 0 ? tl('{0} reviews', { 0: n.total_reviews }) : tl('No reviews yet')} value={n.total_reviews > 0 ? Number(n.rating).toFixed(1) : tl('New')} />
        <Stat icon="workspace-premium" label={tl('Years experience')} value={n.years_experience || '—'} />
        <Stat icon="groups" label={tl('Clients coached')} value={n.total_clients || 0} />
        <Stat icon="payments" label={tl('Per consultation')} value={Number(n.hourly_rate) > 0 ? formatSAR(n.hourly_rate) : '—'} />
      </StatGrid>

      <Card accent="brand" style={{ gap: S.sm, marginBottom: S.md }}>
        <Txt v="headlineMd" upper>{active ? tl('Change your goal') : tl('Request a nutrition plan')}</Txt>
        <Txt color={C.onSurfaceVariant}>
          {active ? tl('Your current plan: {0}. Picking a new goal replaces it.', { 0: active.name || tl(GOALS.find((g) => g.id === active.goal)?.label || active.goal) })
            : my.length ? tl('Requesting here adds a plan with {0}. Your other plans stay as they are.', { 0: name }) : tl('Choose what you’re working towards.')}
        </Txt>
        {GOALS.map((g) => (
          <Card key={g.id} onPress={n.is_accepting_clients ? () => setGoal(g.id) : undefined} accent={goal === g.id ? 'brand' : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm, padding: 12, backgroundColor: C.surfaceContainer }}>
            <Icon name={g.icon} color={goal === g.id ? C.primary : C.onSurfaceVariant} />
            <Txt v="titleMd" style={{ flex: 1 }}>{tl(g.label)}</Txt>
            <Txt color={C.onSurfaceVariant}>{tl('{0} kcal', { 0: g.kcal.toLocaleString('en-US') })}</Txt>
          </Card>
        ))}
        {chosen ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Starts at {0} kcal and {1} g protein a day — your nutritionist adjusts it after reviewing you.', { 0: chosen.kcal.toLocaleString('en-US'), 1: chosen.protein })}</Txt> : null}
        <Button full title={label} loading={sending} disabled={!n.is_accepting_clients || (active && active.goal === goal)} onPress={request} />
        {!active && Number(n.hourly_rate) > 0 && n.is_accepting_clients ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>
          {LOCKER_CREDIT_ENABLED ? tl('One-time consultation fee, paid by card, STC Pay or locker credit. Your plan starts as soon as it’s paid.') : tl('One-time consultation fee, paid by card or STC Pay. Your plan starts as soon as it’s paid.')}
        </Txt> : null}
      </Card>

      <Section title={tl('About')}><Card><Txt color={C.onSurfaceVariant}>{getLocalized(n, 'bio') || tl('{0} hasn’t added a bio yet.', { 0: name })}</Txt></Card></Section>
      {(getLocalized(n, 'specialties') || []).length ? <Section title={tl('Specialties')}><Row wrap gap={6}>{getLocalized(n, 'specialties').map((s) => <Badge key={s} label={s} tone="neutral" />)}</Row></Section> : null}
      <Section title={tl('How it works')}>
        <View style={{ gap: 6 }}>
          {[['flag', tl('Pick your goal'), tl('You get daily calorie, protein, carb and water targets for it straight away.')],
            ['restaurant', tl('Log your meals'), tl('Track what you eat on the nutrition page against those targets.')],
            ['rate_review', tl('Get reviewed'), tl('Your nutritionist checks in and fine-tunes the plan as you go.')]].map(([icon, title, text], i) => (
            <Card key={title} style={{ flexDirection: 'row', gap: S.sm, padding: 12 }}>
              <Txt v="headlineMd" color={C.primary}>{i + 1}</Txt>
              <View style={{ flex: 1 }}><Row gap={6}><Icon name={icon} size={16} color={C.primary} /><Txt v="titleMd">{title}</Txt></Row><Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{text}</Txt></View>
            </Card>
          ))}
        </View>
      </Section>
      <PaySheet request={payPlan ? { purpose: 'nutrition_plan', plan_id: payPlan.id } : null} title={tl('Nutrition plan with {0}', { 0: name })} allowCredit
        onPaid={() => { toast.success(tl('Paid — your nutrition plan has started.')); router.push('/member/nutrition-plan'); }}
        onClose={() => { setPayPlan(null); refetchPlans(); }} />
    </Screen>
  );
}
