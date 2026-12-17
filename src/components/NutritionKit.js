// Pieces the admin Nutrition page and the nutritionist portal share: the member's meal log (last 14
// days vs targets, open a day to see each meal) and their body scans (list + add a scan).
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useApi } from '../hooks/useApi';
import { fieldErrors, errorMessage } from '../utils/apiError';
import { tl, locale } from '../i18n';
import { Card, Txt, Label, Row, Button, Field, Loading, Progress, Icon, C, S } from '../ui';
import { toast } from '../ui/feedback';

export const GOALS = [['hypertrophy', tl('Build muscle')], ['fat_loss', tl('Fat loss')], ['recomp', tl('Recomposition')], ['maintenance', tl('Maintenance')], ['endurance', tl('Endurance')]];
const dayLabel = (d) => { try { return new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' }); } catch { return d; } };

/** load() → [{date, calories, protein_g, carbs_g, fats_g, water_ml, meals:[…]}] */
export function MealLogPanel({ load, deps = [], targets = {} }) {
  const { data, loading } = useApi(load, deps, { poll: 30000, showError: false });
  const days = Array.isArray(data) ? data : data?.days || [];
  const [open, setOpen] = useState(null);
  const pct = (v, t) => (Number(t) > 0 ? Math.round((Number(v) / Number(t)) * 100) : 0);
  return (
    <View style={{ gap: 6, marginTop: S.md }}>
      <Txt v="titleLg">{tl('Meal log — last 14 days')}</Txt>
      {loading ? <Loading /> : !days.length ? <Txt color={C.onSurfaceVariant}>{tl('The member hasn’t logged any meals yet.')}</Txt> : days.map((d) => {
        const isOpen = open === d.date;
        const kcal = pct(d.calories, targets.target_calories);
        return (
          <Card key={d.date} style={{ padding: 10, gap: 4 }}>
            <Pressable onPress={() => setOpen(isOpen ? null : d.date)} style={{ gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt v="titleMd">{dayLabel(d.date)}</Txt>
                <Row gap={4}><Txt v="labelMd" color={kcal > 110 ? C.warning : C.onSurfaceVariant}>{d.calories} / {targets.target_calories || '—'} {tl('kcal')} ({kcal}%)</Txt><Icon name={isOpen ? 'expand-less' : 'expand-more'} size={18} /></Row>
              </Row>
              <Progress value={Math.min(1, kcal / 100)} color={kcal > 110 ? C.warning : C.primaryContainer} height={4} />
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>P {d.protein_g}g · C {d.carbs_g}g · F {d.fats_g}g · {tl('Water')} {d.water_ml} ml · {tl('{0} meals', { 0: d.meals?.length || 0 })}</Txt>
            </Pressable>
            {isOpen && d.meals?.length ? d.meals.map((m) => (
              <View key={m.id} style={{ paddingStart: 8, borderStartWidth: 2, borderStartColor: C.primaryContainer, marginTop: 4 }}>
                <Txt v="labelMd" color={C.primary}>{tl(m.meal_label)}</Txt>
                <Txt>{m.description}</Txt>
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{m.calories} {tl('kcal')} · P {m.protein_g} · C {m.carbs_g} · F {m.fats_g}</Txt>
              </View>
            )) : null}
          </Card>
        );
      })}
    </View>
  );
}

const EMPTY_SCAN = { weight_kg: '', body_fat_percent: '', lean_mass_kg: '', fat_mass_kg: '', visceral_fat_kg: '', notes: '' };
/** scans: list; add(body) saves a new scan. */
export function ScansPanel({ scans = [], add, onAdded }) {
  const [scan, setScan] = useState(EMPTY_SCAN);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setScan((p) => ({ ...p, [k]: v }));
  const submit = async () => {
    setBusy(true); setErrors({});
    try { await add(scan); toast.success(tl('Scan saved — the member can see it now')); setScan(EMPTY_SCAN); onAdded?.(); } catch (e) { setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Could not save the scan'))); } finally { setBusy(false); }
  };
  return (
    <Card style={{ gap: 6, marginTop: S.md }}>
      <Label>{tl('Body Composition / Biometrics (DEXA scans)')}</Label>
      {(scans || []).map((s) => <Txt key={s.id} style={{ fontSize: 12 }}>{s.scan_date}: {s.weight_kg} {tl('kg ·')} {s.body_fat_percent}{tl('% fat ·')} {s.lean_mass_kg} {tl('kg lean')}</Txt>)}
      <Row center={false} wrap>
        {[['weight_kg', tl('Weight kg')], ['body_fat_percent', tl('Body fat %')], ['lean_mass_kg', tl('Lean kg')], ['fat_mass_kg', tl('Fat kg')], ['visceral_fat_kg', tl('Visceral kg')]].map(([k, l]) => (
          <Field key={k} style={{ width: '47%' }} label={l} value={scan[k]} onChangeText={set(k)} keyboardType="decimal-pad" error={errors[k]} />
        ))}
      </Row>
      <Field label={tl('Notes')} value={scan.notes} onChangeText={set('notes')} error={errors.notes} />
      <Button small icon="add" title={tl('Add scan result')} loading={busy} onPress={submit} />
    </Card>
  );
}

/** The daily targets + goal + weeks + notes of a plan. */
export function PlanTargets({ f, set, errors = {} }) {
  const num = (k, label) => <Field key={k} style={{ width: '47%' }} label={label} value={String(f[k] ?? '')} onChangeText={set(k)} keyboardType="number-pad" error={errors[k]} />;
  return (
    <Row center={false} wrap>
      {num('target_calories', tl('Calories / day'))}{num('target_protein_g', tl('Protein g'))}{num('target_carbs_g', tl('Carbs g'))}
      {num('target_fats_g', tl('Fats g'))}{num('target_water_ml', tl('Water ml'))}{num('cycle_weeks', tl('Weeks'))}
    </Row>
  );
}
