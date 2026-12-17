// Change password — standalone when the account must change it (after an admin reset), or from
// any portal's profile.
import { useState } from 'react';
import { View } from 'react-native';
import { authService } from '../services/authService';
import { useAuth } from '../context/auth';
import { Txt, Field, Button, Row, Icon, ErrorBox, Notice, C, S } from '../ui';
import { toast } from '../ui/feedback';
import { tl } from '../i18n';

const EMPTY = { current: '', next: '', confirm: '' };
const first = (v) => (Array.isArray(v) ? v.join(' ') : v || '');

export default function ChangePasswordForm({ forced, onDone }) {
  const { refreshUser } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k) => (v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: '', form: '' })); };

  const rules = [
    { ok: form.next.length >= 8, label: tl('At least {0} characters', { 0: 8 }) },
    { ok: form.next !== '' && !/^\d+$/.test(form.next), label: tl('Not only numbers') },
    { ok: form.next !== '' && form.next !== form.current, label: tl('Different from the current password') },
    { ok: form.confirm !== '' && form.confirm === form.next, label: tl('Both new passwords match') },
  ];
  const ready = form.current !== '' && rules.every((r) => r.ok);

  const submit = async () => {
    if (!ready || saving) return;
    setSaving(true); setErrors({});
    try {
      await authService.changePassword(form.current, form.next, form.confirm);
      setForm(EMPTY);
      toast.success(tl('Password changed'));
      if (forced) { const me = await refreshUser().catch(() => null); onDone?.(me); return; }
      setDone(true);
      onDone?.();
    } catch (err) {
      const data = err?.response?.data;
      if (data && typeof data === 'object') setErrors({ current: first(data.old_password), next: first(data.new_password), confirm: first(data.new_password_confirm), form: first(data.detail) });
      else setErrors({ form: tl('Could not change the password. Check your connection and try again.') });
    } finally { setSaving(false); }
  };

  if (done) return <Notice tone="good" icon="check-circle">{tl('Your password was changed.')}</Notice>;

  return (
    <View>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.md }}>
        {forced ? tl('For your security, please choose a new password before continuing.') : tl('Enter your current password, then choose a new one.')}
      </Txt>
      <Field label={tl('Current password')} icon="key" secure value={form.current} onChangeText={set('current')} error={errors.current} autoComplete="current-password" />
      <Field label={tl('New password')} icon="key" secure value={form.next} onChangeText={set('next')} error={errors.next} autoComplete="new-password" />
      <Field label={tl('Confirm new password')} icon="key" secure value={form.confirm} onChangeText={set('confirm')} error={errors.confirm} autoComplete="new-password" />
      <View style={{ gap: 4, marginBottom: S.md }}>
        {rules.map((r) => (
          <Row key={r.label} gap={6}>
            <Icon name={r.ok ? 'check-circle' : 'radio-button-unchecked'} size={16} color={r.ok ? C.success : C.outline} />
            <Txt color={r.ok ? C.onSurface : C.onSurfaceVariant} style={{ fontSize: 12 }}>{r.label}</Txt>
          </Row>
        ))}
      </View>
      <Txt color={C.onSurfaceVariant} style={{ fontSize: 11, marginBottom: S.sm }}>{tl('Very common passwords, or ones too close to your name or email, are also rejected.')}</Txt>
      {errors.form ? <ErrorBox message={errors.form} /> : null}
      <Button title={saving ? tl('Saving…') : tl('Change password')} icon="lock_reset" loading={saving} disabled={!ready} onPress={submit} full />
    </View>
  );
}
