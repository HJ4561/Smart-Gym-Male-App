// Log a meal: type, what you ate, calories (required) and macros (optional), with the server's limits.
import { useState } from 'react';
import { Row, Sheet, Field, Select, Button, Txt, C } from '../ui';
import { tl } from '../i18n';
import { errorMessage, fieldErrors } from '../utils/apiError';
import { toast } from '../ui/feedback';

export const EMPTY_MEAL = { meal_type: 'breakfast', description: '', calories: '', protein_g: '', carbs_g: '', fats_g: '' };
const LIMITS = {
  calories: [1, 5000, true, tl('Calories: enter a whole number from 1 to 5000.')],
  protein_g: [0, 500, false, tl('Protein: enter 0–500 g.')],
  carbs_g: [0, 1000, false, tl('Carbs: enter 0–1000 g.')],
  fats_g: [0, 500, false, tl('Fat: enter 0–500 g.')],
};
export function checkMeal(form) {
  const e = {};
  const text = form.description.trim();
  if (text.length < 2) e.description = tl('Say what you ate (at least 2 characters).');
  else if (text.length > 200) e.description = tl('Keep it under 200 characters.');
  for (const [f, [lo, hi, whole, msg]] of Object.entries(LIMITS)) {
    const raw = String(form[f] ?? '').trim();
    if (raw === '') { if (f === 'calories') e.calories = tl('Enter the calories of this meal.'); continue; }
    const v = Number(raw);
    if (!Number.isFinite(v) || v < lo || v > hi || (whole && !Number.isInteger(v))) e[f] = msg;
    else if (!whole && Math.round(v * 10) / 10 !== v) e[f] = tl('Use at most one decimal (e.g. 22.5).');
  }
  return e;
}
export const MEAL_TYPES = [
  { value: 'breakfast', label: tl('Breakfast') }, { value: 'lunch', label: tl('Lunch') }, { value: 'dinner', label: tl('Dinner') },
  { value: 'snack', label: tl('Snack') }, { value: 'pre_workout', label: tl('Pre-Workout') }, { value: 'post_workout', label: tl('Post-Workout') },
];

export default function MealForm({ open, onClose, onSubmit }) {
  const [form, setForm] = useState(EMPTY_MEAL);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const change = (f) => (v) => { setForm((x) => ({ ...x, [f]: v })); setErrors((e) => ({ ...e, [f]: '' })); };
  const submit = async () => {
    const found = checkMeal(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try { await onSubmit({ ...form, description: form.description.trim() }); setForm(EMPTY_MEAL); onClose(); } catch (err) {
      const server = fieldErrors(err); setErrors(server);
      if (!Object.keys(server).length) toast.error(errorMessage(err, tl('Couldn’t log the meal. Try again.')));
    } finally { setBusy(false); }
  };
  return (
    <Sheet visible={open} onClose={onClose} title={tl('Log a Meal')} footer={<Button title={busy ? tl('Saving...') : tl('Save Meal')} loading={busy} onPress={submit} full />}>
      <Select label={tl('Meal Type')} value={form.meal_type} onChange={change('meal_type')} options={MEAL_TYPES} error={errors.meal_type} />
      <Field label={tl('Description')} value={form.description} onChangeText={change('description')} maxLength={200} placeholder={tl('e.g. Chicken + rice + broccoli')} error={errors.description} />
      <Row center={false}>
        <Field style={{ flex: 1 }} label={tl('Calories (kcal) *')} value={form.calories} onChangeText={change('calories')} keyboardType="number-pad" placeholder="650" error={errors.calories} />
        <Field style={{ flex: 1 }} label={tl('Protein (g)')} value={form.protein_g} onChangeText={change('protein_g')} keyboardType="decimal-pad" placeholder="0" error={errors.protein_g} />
      </Row>
      <Row center={false}>
        <Field style={{ flex: 1 }} label={tl('Carbs (g)')} value={form.carbs_g} onChangeText={change('carbs_g')} keyboardType="decimal-pad" placeholder="0" error={errors.carbs_g} />
        <Field style={{ flex: 1 }} label={tl('Fats (g)')} value={form.fats_g} onChangeText={change('fats_g')} keyboardType="decimal-pad" placeholder="0" error={errors.fats_g} />
      </Row>
      <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Calories are required; leave a macro empty if you don’t know it.')}</Txt>
    </Sheet>
  );
}
