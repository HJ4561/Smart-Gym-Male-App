// Sign in — one screen for every account; it opens the right portal.
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useRouter } from 'expo-router';
import AuthShell from '../components/AuthShell';
import { TwoFactorStep } from '../components/TwoFactor';
import { useAuth } from '../context/auth';
import { Txt, Field, Button, LinkText, Row, Icon, ErrorBox, Badge, C, S } from '../ui';
import { toast } from '../ui/feedback';
import { tl } from '../i18n';
import { emailError } from '../utils/validate';
import { homeFor } from '../utils/roleHome';
import { PUBLIC_SITE } from '../config';

export default function Login() {
  const router = useRouter();
  const { login, finishLogin } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(null);

  const done = (result) => { toast.success(tl('Welcome back!')); router.replace(homeFor(result.user)); };
  const change = (k) => (v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: '' })); };

  const submit = async () => {
    const found = {};
    const e = emailError(form.email); if (e) found.email = e;
    if (!form.password) found.password = tl('Password is required.');
    setErrors(found);
    if (Object.keys(found).length) return;
    setServerError('');
    setLoading(true);
    try {
      const result = await login(form.email.trim(), form.password);
      if (result.two_factor) setStep(result); else done(result);
    } catch (err) {
      setServerError(err.response ? tl(err.response.data?.detail || 'Wrong email or password. Check both and try again.') : tl('Network error — check your connection.'));
    } finally { setLoading(false); }
  };

  return (
    <AuthShell>
      {step ? (
        <TwoFactorStep step={step} onDone={(data) => done(finishLogin(data))} onRestart={(msg) => { setStep(null); setServerError(msg); }} />
      ) : (
        <View>
          <Badge label={tl('Secure Sign In')} icon="lock" tone="neutral" style={{ marginBottom: S.sm }} />
          <Txt v="displayXl" upper style={{ fontSize: 38, lineHeight: 40 }}>{tl('Welcome Back,')} <Txt v="displayXl" color={C.primaryContainer} style={{ fontSize: 38, lineHeight: 40 }} upper>{tl('Athlete')}</Txt></Txt>
          <Txt color={C.onSurfaceVariant} style={{ marginTop: 6, marginBottom: S.lg }}>{tl('Sign in with your member credentials to access your performance dashboard.')}</Txt>

          <Field label={tl('Email Address')} icon="alternate_email" value={form.email} onChangeText={change('email')} error={errors.email}
            placeholder={tl('athlete@smartgym.com')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
          <Row style={{ justifyContent: 'space-between', marginTop: 2 }}>
            <View />
            <LinkText onPress={() => router.push('/forgot-password')}>{tl('Forgot?')}</LinkText>
          </Row>
          <Field label={tl('Password')} icon="key" secure value={form.password} onChangeText={change('password')} error={errors.password}
            placeholder={tl('Enter your secure password')} autoComplete="current-password" textContentType="password" onSubmitEditing={submit} returnKeyType="go" />

          {serverError ? <ErrorBox message={serverError} /> : null}
          <Button title={loading ? tl('Signing in…') : tl('Access Dashboard')} icon={loading ? undefined : 'login'} loading={loading} onPress={submit} full style={{ marginTop: S.xs }} />

          <Row style={{ justifyContent: 'center', marginTop: S.xl, flexWrap: 'wrap' }} gap={6}>
            <Txt color={C.onSurfaceVariant}>{tl('New to Smart Gym?')}</Txt>
            <LinkText onPress={() => Linking.openURL(`${PUBLIC_SITE}/join`)}>{tl('Get a membership')}</LinkText>
          </Row>
          <Row style={{ justifyContent: 'center', marginTop: S.lg, paddingTop: S.md, borderTopWidth: 1, borderTopColor: C.surfaceHigh }} gap={6}>
            <Icon name="verified_user" size={16} color={C.primary} />
            <Txt v="labelMd" color={C.onSurfaceVariant} upper>{tl('Encrypted connection')}</Txt>
          </Row>
        </View>
      )}
    </AuthShell>
  );
}
