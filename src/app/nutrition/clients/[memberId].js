// Nutrition portal → one client: last 14 days (calories, protein, water), meals day by day, plans
// (set up / adjust — the member is told), body scans (add a result).
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams, Stack } from 'expo-router';
import { useApi } from '../../../hooks/useApi';
import { nutritionistService as api } from '../../../services/nutritionistService';
import { GOALS, PlanTargets } from '../../../components/NutritionKit';
import { errorMessage, fieldErrors } from '../../../utils/apiError';
import { formatDay } from '../../../utils/format';
import { tl, locale } from '../../../i18n';
import { Screen, Card, Txt, Row, Button, Section, Sheet, Field, Select, Empty, Loading, Stat, StatGrid, Icon, C, S } from '../../../ui';
import { toast } from '../../../ui/feedback';
import { STATUSES, PlanBadge } from '../(tabs)/clients';

const day = (d) => { try { return new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' }); } catch { return d; } };

function PlanEditor({ plan, onClose, onSaved }) {
  const [f, setF] = useState(plan);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const save = async () => {
    setBusy(true); setErrors({});
    try {
      await api.updatePlan(plan.id, { name: f.name, goal: f.goal, status: f.status, notes: f.notes, target_calories: f.target_calories, target_protein_g: f.target_protein_g, target_carbs_g: f.target_carbs_g, target_fats_g: f.target_fats_g, target_water_ml: f.target_water_ml, cycle_weeks: f.cycle_weeks });
      toast.success(tl('Plan saved — the member has been told')); onSaved();
    } catch (e) { setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Could not save the plan'))); } finally { setBusy(false); }
  };
  return (
    <Sheet visible full title={plan.member} onClose={onClose} footer={<Button full title={busy ? tl('Saving…') : tl('Save plan')} loading={busy} onPress={save} />}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Daily targets and notes. Saving tells the member.')}</Txt>
      <Field label={tl('Plan name')} value={f.name} onChangeText={set('name')} maxLength={120} error={errors.name} />
      <Select label={tl('Goal')} value={f.goal} onChange={set('goal')} error={errors.goal} options={GOALS.map(([v, l]) => ({ value: v, label: l }))} />
      <Select label={tl('Status')} value={f.status} onChange={set('status')} error={errors.status} options={STATUSES.filter(([v]) => v !== 'to_review').map(([v, l]) => ({ value: v, label: l }))} />
      <PlanTargets f={f} set={set} errors={errors} />
      <Field label={tl('Notes for the member')} value={f.notes} onChangeText={set('notes')} multiline maxLength={4000} error={errors.notes} />
    </Sheet>
  );
}

function ScanEditor({ memberId, onClose, onSaved }) {
  const [f, setF] = useState({ weight_kg: '', body_fat_percent: '', lean_mass_kg: '', fat_mass_kg: '', visceral_fat_kg: '', notes: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const save = async () => {
    setBusy(true);
    try { await api.addScan(memberId, f); toast.success(tl('Scan saved — the member has been told')); onSaved(); } catch (e) { setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Could not save'))); } finally { setBusy(false); }
  };
  return (
    <Sheet visible title={tl('Add body scan result')} onClose={onClose} footer={<Button full title={busy ? tl('Saving…') : tl('Save')} loading={busy} onPress={save} />}>
      {[['weight_kg', tl('Weight (kg)')], ['body_fat_percent', tl('Body fat %')], ['lean_mass_kg', tl('Lean mass (kg)')], ['fat_mass_kg', tl('Fat mass (kg)')], ['visceral_fat_kg', tl('Visceral fat (kg, optional)')]].map(([k, l]) => (
        <Field key={k} label={l} value={f[k]} onChangeText={set(k)} keyboardType="decimal-pad" error={errors[k] && tl(errors[k])} />
      ))}
      <Field label={tl('Notes')} value={f.notes} onChangeText={set('notes')} multiline error={errors.notes} />
    </Sheet>
  );
}

function DayRow({ d, startOpen }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <Card style={{ padding: 10, gap: 4, marginBottom: 6 }}>
      <Pressable onPress={() => setOpen(!open)}>
        <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd">{day(d.date)}</Txt><Row gap={4}><Txt v="labelMd">{d.calories} kcal</Txt><Icon name={open ? 'expand-less' : 'expand-more'} size={18} /></Row></Row>
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>P {d.protein_g} · C {d.carbs_g} · F {d.fats_g} · {d.water_ml} ml</Txt>
      </Pressable>
      {open ? (d.meals || []).map((m) => <Txt key={m.id} style={{ fontSize: 12 }}>• {tl(m.meal_label)} · {m.description || '—'} · {m.calories} kcal</Txt>) : null}
    </Card>
  );
}

export default function NutritionClient() {
  const { memberId } = useLocalSearchParams();
  const { data, loading, refetch, pull, refreshing } = useApi(() => api.client(memberId), [memberId], { poll: 30000 });
  const [plan, setPlan] = useState(null);
  const [scan, setScan] = useState(false);
  if (loading && !data) return <Screen><Loading /></Screen>;
  if (!data) return <Screen><Empty title={tl('Client not found.')} /></Screen>;
  const m = data.member;
  const t = data.last_14_days || {};
  const pct = (v, target) => (v && target ? Math.round((v / target) * 100) : null);
  const off = pct(t.avg_calories, t.target_calories);
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Stack.Screen options={{ title: m.name }} />
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{m.email}{m.phone ? ` · ${m.phone}` : ''}{m.plan ? ` · ${m.plan}` : ''}</Txt>
      <StatGrid>
        <Stat icon="event-available" label={tl('Days logged (of 14)')} value={t.days_logged} />
        <Stat icon="local_fire_department" tone={off && Math.abs(off - 100) > 15 ? 'warn' : undefined} label={tl('Average calories')} value={t.avg_calories != null ? `${Math.round(t.avg_calories)}${t.target_calories ? ` / ${t.target_calories}` : ''}` : '—'} />
        <Stat icon="egg" label={tl('Average protein (g)')} value={t.avg_protein_g != null ? `${t.avg_protein_g}${t.target_protein_g ? ` / ${t.target_protein_g}` : ''}` : '—'} />
        <Stat icon="water_drop" label={tl('Average water (ml)')} value={t.avg_water_ml ?? '—'} />
      </StatGrid>
      <Section title={tl('Plans')}>
        {!data.plans?.length ? <Txt color={C.onSurfaceVariant}>{tl('No plans.')}</Txt> : data.plans.map((p) => (
          <Card key={p.id} style={{ gap: 4, marginBottom: 6 }}>
            <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd" style={{ flex: 1 }}>{p.name}</Txt><PlanBadge plan={p} /></Row>
            <Txt style={{ fontSize: 12 }}>{tl(p.goal_label)} · {p.target_calories} kcal · P {p.target_protein_g} g · C {p.target_carbs_g} g · F {p.target_fats_g} g · {p.target_water_ml} ml</Txt>
            {p.notes ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{p.notes}</Txt> : null}
            {p.status !== 'pending_payment' ? <Button small title={p.reviewed_at ? tl('Adjust') : tl('Set up plan')} onPress={() => setPlan(p)} style={{ alignSelf: 'flex-start' }} /> : null}
          </Card>
        ))}
      </Section>
      <Section title={tl('Meals, last 14 days')}>
        {!data.days?.length ? <Txt color={C.onSurfaceVariant}>{tl('Nothing logged yet. Meals and water the member logs in their portal show here, day by day.')}</Txt> : data.days.map((d, i) => <DayRow key={d.date} d={d} startOpen={i < 3} />)}
      </Section>
      <Section title={tl('Body scans')} action={<Button small icon="add" title={tl('+ Add result')} onPress={() => setScan(true)} />}>
        {!data.scans?.length ? <Txt color={C.onSurfaceVariant}>{tl('No scans yet.')}</Txt> : data.scans.map((s) => (
          <Card key={s.id} style={{ padding: 10, marginBottom: 6 }}>
            <Txt v="titleMd">{formatDay(s.scan_date)}</Txt>
            <Txt style={{ fontSize: 12 }}>{tl('Weight (kg)')}: {s.weight_kg} · {tl('Body fat %')}: {s.body_fat_percent} · {tl('Lean mass (kg)')}: {s.lean_mass_kg}</Txt>
            {s.notes ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{s.notes}</Txt> : null}
          </Card>
        ))}
      </Section>
      {plan ? <PlanEditor plan={plan} onClose={() => setPlan(null)} onSaved={() => { setPlan(null); refetch(); }} /> : null}
      {scan ? <ScanEditor memberId={m.id} onClose={() => setScan(false)} onSaved={() => { setScan(false); refetch(); }} /> : null}
    </Screen>
  );
}
