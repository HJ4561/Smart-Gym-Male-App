// Choose a new password from the emailed link. On a phone with the app installed, the link
// (https://gym-member-and-admin.vercel.app/reset-password?uid=…&token=…, or /admin/reset-password
// for staff) opens here instead of the website — see android.intentFilters in app.json.
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import AuthShell from '../components/AuthShell';
import { authService } from '../services/authService';
import { useAuth } from '../context/auth';
import { Txt, Field, Button, LinkText, ErrorBox, Row, Icon, C, S } from '../ui';
import { toast } from '../ui/feedback';
import { tl } from '../i18n';
import { errorMessage, fieldErrors } from '../utils/apiError';

const RULES = [
  [(p) => p.length >= 8, 'At least 8 characters'],
  [(p) => p !== '' && !/^\d+$/.test(p), 'Not only numbers'],
];

export default function ResetPassword() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const params = useLocalSearchParams();
  const uid = String(params.uid || '');
  const token = String(params.token || '');
  const [form, setForm] = useState({ next: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => { setForm((x) => ({ ...x, [k]: v })); setErrors((x) => ({ ...x, [k]: '', form: '' })); };

  if (!uid || !token) {
    return (
      <AuthShell>
        <View style={{ gap: S.sm }}>
          <Txt v="headlineLg" upper>{tl('Link not valid')}</Txt>
          <Txt color={C.onSurfaceVariant}>{tl('This reset link is incomplete. Open the link from the email again, or ask for a new one.')}</Txt>
          <Button title={tl('Send a new link')} onPress={() => router.replace('/forgot-password')} full />
        </View>
      </AuthShell>
    );
  }

  const submit = async () => {
    const found = {};
    const failed = RULES.find(([ok]) => !ok(form.next));
    if (!form.next) found.next = tl('Enter a new password.');
    else if (failed) found.next = tl('Password: {0}.', { 0: tl(failed[1]).toLowerCase() });
    if (form.next && form.confirm !== form.next) found.confirm = tl('The two passwords don’t match.');
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const res = await authService.resetPassword(uid, token, form.next, form.confirm);
      toast.success(tl(res.detail));
      if (user) { try { await logout(); } catch { /* signed out locally anyway */ } }
      router.replace('/login');
    } catch (err) {
      const f = fieldErrors(err);
      setErrors({ next: f.new_password, confirm: f.new_password_confirm, form: err?.response?.data?.detail ? tl(err.response.data.detail) : (!f.new_password && !f.new_password_confirm ? errorMessage(err) : '') });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <View style={{ gap: S.sm }}>
        <LinkText onPress={() => router.replace(user ? '/' : '/login')}>{tl('Back to sign in')}</LinkText>
        <Txt v="headlineLg" upper>{tl('Choose a new password')}</Txt>
        <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Pick a password you don’t use anywhere else.')}</Txt>
        <Field label={tl('New password')} icon="key" secure value={form.next} onChangeText={set('next')} error={errors.next} autoComplete="new-password" />
        <Field label={tl('Confirm new password')} icon="key" secure value={form.confirm} onChangeText={set('confirm')} error={errors.confirm} autoComplete="new-password" onSubmitEditing={submit} />
        <View style={{ gap: 4, marginBottom: S.sm }}>
          {RULES.map(([ok, label]) => (
            <Row key={label} gap={6}>
              <Icon name={ok(form.next) ? 'check-circle' : 'radio-button-unchecked'} size={16} color={ok(form.next) ? C.success : C.onSurfaceVariant} />
              <Txt color={ok(form.next) ? C.success : C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl(label)}</Txt>
            </Row>
          ))}
        </View>
        {errors.form ? <ErrorBox message={errors.form} /> : null}
        <Button title={busy ? tl('Saving…') : tl('Save new password')} loading={busy} onPress={submit} full />
      </View>
    </AuthShell>
  );
}
