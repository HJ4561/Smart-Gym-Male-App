// Delay, move or edit a scheduled 1-on-1 (coach portal and admin). change(body) sends
// {delay_minutes | scheduled_at, duration_minutes, focus_area, notes, reason}; the member is told.
import { useState } from 'react';
import { formatDateTime } from '../utils/format';
import { errorMessage, fieldErrors } from '../utils/apiError';
import { tl } from '../i18n';
import { Sheet, Chips, Field, Button, Label, Txt, C } from '../ui';
import DateField from '../ui/DateField';
import { toast } from '../ui/feedback';

export default function SessionChange({ s, change, onClose, onSaved }) {
  const [mode, setMode] = useState('delay');
  const [delay, setDelay] = useState(15);
  const [when, setWhen] = useState(s.scheduled_at);
  const [f, setF] = useState({ duration_minutes: String(s.duration_minutes), focus_area: s.focus_area || '', notes: s.notes || '', reason: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const save = async () => {
    setBusy(true); setErrors({});
    const body = { ...f, duration_minutes: Number(f.duration_minutes) };
    if (mode === 'delay') body.delay_minutes = delay;
    if (mode === 'move') body.scheduled_at = new Date(when).toISOString();
    try {
      await change(body);
      toast.success(mode === 'edit' ? tl('Session updated') : tl('Session moved — {0} has been told', { 0: s.member?.name }));
      onSaved();
    } catch (err) { setErrors(fieldErrors(err)); toast.error(errorMessage(err, tl('Could not change the session'))); } finally { setBusy(false); }
  };
  return (
    <Sheet visible title={s.member?.name} onClose={onClose}
      footer={<Button title={busy ? tl('Saving…') : tl('Save and tell the member')} loading={busy} onPress={save} full />}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: 8 }}>{formatDateTime(s.scheduled_at)}</Txt>
      <Chips value={mode} onChange={setMode} options={[{ value: 'delay', label: tl('Delay') }, { value: 'move', label: tl('Move') }, { value: 'edit', label: tl('Edit details') }]} />
      {mode === 'delay' ? (
        <>
          <Label>{tl('Start later by')}</Label>
          <Chips value={delay} onChange={setDelay} options={[10, 15, 30, 45, 60].map((m) => ({ value: m, label: tl('{0} min', { 0: m }) }))} />
          {errors.delay_minutes || errors.scheduled_at ? <Txt color={C.error}>{errors.delay_minutes || errors.scheduled_at}</Txt> : null}
        </>
      ) : null}
      {mode === 'move' ? (
        <>
          <DateField label={tl('New date and time')} mode="datetime" value={when} onChange={setWhen} clearable={false} error={errors.scheduled_at} />
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 12, marginBottom: 8 }}>{tl('It has to be free in your calendar. Agree the new time with the member first if you can.')}</Txt>
        </>
      ) : null}
      <Field label={tl('Length (minutes)')} value={f.duration_minutes} onChangeText={set('duration_minutes')} keyboardType="number-pad" error={errors.duration_minutes} />
      <Field label={tl('Focus')} value={f.focus_area} onChangeText={set('focus_area')} maxLength={120} />
      <Field label={tl('Notes')} value={f.notes} onChangeText={set('notes')} multiline />
      <Field label={tl('Reason (sent to the member)')} value={f.reason} onChangeText={set('reason')} maxLength={300} placeholder={tl('e.g. Running late from the previous session')} />
    </Sheet>
  );
}
