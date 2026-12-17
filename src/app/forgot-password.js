import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import AuthShell from '../components/AuthShell';
import { authService } from '../services/authService';
import { Txt, Field, Button, LinkText, Notice, C, S } from '../ui';
import { tl } from '../i18n';
import { errorMessage, fieldErrors } from '../utils/apiError';
import { emailError } from '../utils/validate';

export default function ForgotPassword() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const e = emailError(email);
    if (e) { setError(e); return; }
    setBusy(true); setError('');
    try { const res = await authService.forgotPassword(email.trim()); setSent(tl(res.detail)); } catch (err) {
      setError(fieldErrors(err).email || errorMessage(err, tl('Couldn’t send the reset email. Please try again.')));
    } finally { setBusy(false); }
  };

  return (
    <AuthShell>
      <View style={{ gap: S.sm }}>
        <LinkText onPress={() => router.replace('/login')}>{tl('Back to sign in')}</LinkText>
        <Txt v="headlineLg" upper>{tl('Forgot your password?')}</Txt>
        <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Enter the email you sign in with. We’ll send you a link to choose a new password.')}</Txt>
        {sent ? <Notice tone="good" icon="mark-email-read">{sent}</Notice> : (
          <>
            <Field label={tl('Email Address')} icon="alternate_email" value={email} onChangeText={(v) => { setEmail(v); setError(''); }} error={error}
              keyboardType="email-address" autoCapitalize="none" autoComplete="email" onSubmitEditing={submit} />
            <Button title={busy ? tl('Sending…') : tl('Send reset link')} loading={busy} onPress={submit} full />
          </>
        )}
      </View>
    </AuthShell>
  );
}
