// src/components/TwoFactor.js — 2-step verification: the code step at sign-in, first-time setup
// (authenticator app QR or email code), and the one-time backup codes.
import { useEffect, useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-native-qrcode-svg';
import { authService } from '../services/authService';
import { fieldErrors, errorMessage } from '../utils/apiError';
import { tl } from '../i18n';
import { Txt, Button, Field, Check, Card, Icon, LinkText, Row, Badge, C, S } from '../ui';
import { toast } from '../ui/feedback';
import { BRAND } from '../variant';

export function CodeInput({ value, onChange, error, backup }) {
  return (
    <Field label={backup ? tl('Backup code') : tl('6-digit code')} value={value} error={error}
      onChangeText={(t) => onChange(backup ? t.toLowerCase().replace(/[^a-z0-9-]/g, '') : t.replace(/\D/g, '').slice(0, 6))}
      keyboardType={backup ? 'default' : 'number-pad'} maxLength={backup ? 9 : 6} autoFocus autoCapitalize="none"
      textContentType="oneTimeCode" autoComplete="one-time-code" placeholder={backup ? 'abcd-efgh' : '123456'}
      inputStyle={{ textAlign: 'center', fontSize: 22, letterSpacing: 8, fontFamily: undefined }} />
  );
}

export function BackupCodes({ codes, onContinue, continueLabel = tl('Continue') }) {
  const [saved, setSaved] = useState(false);
  return (
    <View style={{ gap: S.md }}>
      <Txt v="titleLg">{tl('Save your backup codes')}</Txt>
      <Txt color={C.onSurfaceVariant}>{tl('If you lose your phone or can’t get the email, each code below signs you in once. They won’t be shown again.')}</Txt>
      <Card style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {codes.map((c) => <Txt key={c} v="titleMd" selectable style={{ width: '50%', textAlign: 'center', paddingVertical: 4, fontFamily: 'monospace' }}>{c}</Txt>)}
      </Card>
      <Row>
        <Button title={tl('Copy')} icon="content-copy" variant="secondary" small onPress={async () => { await Clipboard.setStringAsync(codes.join('\n')); toast.success(tl('Copied')); }} />
        <Button title={tl('Share')} icon="share" variant="secondary" small onPress={() => Share.share({ title: `${BRAND} backup codes`, message: `${BRAND} backup codes\n\n${codes.join('\n')}` })} />
      </Row>
      <Check label={tl('I saved these codes somewhere safe')} value={saved} onChange={setSaved} />
      <Button title={continueLabel} disabled={!saved} onPress={onContinue} full />
    </View>
  );
}

function Resend({ onResend, onError }) {
  const [wait, setWait] = useState(30);
  useEffect(() => {
    if (wait <= 0) return undefined;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);
  return (
    <Pressable disabled={wait > 0} onPress={async () => { try { await onResend(); setWait(30); } catch (e) { onError(errorMessage(e)); } }}>
      <Txt v="labelMd" color={wait > 0 ? C.outline : C.primary}>{wait > 0 ? tl('Resend code in {0}s', { 0: wait }) : tl('Resend code')}</Txt>
    </Pressable>
  );
}

function MethodCard({ icon, title, text, onPress, disabled, recommended }) {
  return (
    <Card onPress={disabled ? undefined : onPress} style={{ flexDirection: 'row', gap: S.sm, opacity: disabled ? 0.5 : 1 }}>
      <Icon name={icon} size={26} color={C.primary} />
      <View style={{ flex: 1, gap: 4 }}>
        <Row gap={6}><Txt v="titleMd">{title}</Txt>{recommended ? <Badge label={tl('Recommended')} tone="brand" /> : null}</Row>
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{text}</Txt>
      </View>
    </Card>
  );
}

/** Choose authenticator app or email, then confirm the first code; shows backup codes. */
export function MethodSetup({ emailAvailable = true, emailHint = '', start, confirm, resend, onDone, onExpired }) {
  const [method, setMethod] = useState(null);
  const [info, setInfo] = useState(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const choose = async (m) => {
    setBusy(true); setError('');
    try { setInfo(await start(m)); setMethod(m); setCode(''); } catch (err) {
      if (err?.response?.status === 401) onExpired?.(errorMessage(err));
      else setError(fieldErrors(err).method || fieldErrors(err).password || errorMessage(err));
    } finally { setBusy(false); }
  };
  const submit = async () => {
    if (code.length !== 6) { setError(tl('Enter the 6-digit code.')); return; }
    setBusy(true); setError('');
    try { setResult(await confirm(code)); } catch (err) {
      if (err?.response?.status === 401) onExpired?.(errorMessage(err));
      else setError(fieldErrors(err).code || errorMessage(err));
    } finally { setBusy(false); }
  };

  if (result) return <BackupCodes codes={result.backup_codes || []} onContinue={() => onDone(result)} />;
  if (!method) {
    return (
      <View style={{ gap: S.sm }}>
        <MethodCard icon="phone_iphone" title={tl('Authenticator app')} recommended disabled={busy}
          text={tl('Google Authenticator, Microsoft Authenticator, 1Password… Works without signal or email.')} onPress={() => choose('totp')} />
        <MethodCard icon="mail" title={tl('Code by email')} disabled={busy || !emailAvailable}
          text={emailAvailable ? tl('We email a code to {0} each time you sign in.', { 0: emailHint }) : tl('Not available — email isn’t set up on the server yet.')}
          onPress={() => choose('email')} />
        {error ? <Txt color={C.error}>{error}</Txt> : null}
      </View>
    );
  }
  return (
    <View style={{ gap: S.sm }}>
      {method === 'totp' ? (
        <>
          <Txt color={C.onSurfaceVariant}>{tl('1. Open your authenticator app and scan this QR code.')}</Txt>
          <View style={{ alignSelf: 'center', backgroundColor: '#fff', padding: 12, borderRadius: 12 }}>
            <QRCode value={info.otpauth_uri || 'x'} size={176} />
          </View>
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Can’t scan? Type this key instead')}</Txt>
          <Pressable onPress={async () => { await Clipboard.setStringAsync(info.secret || ''); toast.success(tl('Copied')); }}>
            <Txt selectable style={{ fontFamily: 'monospace' }}>{info.secret}</Txt>
          </Pressable>
          <Txt color={C.onSurfaceVariant}>{tl('2. Enter the 6-digit code the app shows.')}</Txt>
        </>
      ) : <Txt color={C.onSurfaceVariant}>{tl('We emailed a 6-digit code to {0}.', { 0: info.email_hint || emailHint })}</Txt>}
      <CodeInput value={code} onChange={setCode} error={error} />
      <Button title={busy ? tl('Checking…') : tl('Turn on 2-step verification')} loading={busy} onPress={submit} full />
      <Row style={{ justifyContent: 'space-between' }}>
        <LinkText onPress={() => { setMethod(null); setError(''); }}>{tl('Use another method')}</LinkText>
        {method === 'email' ? <Resend onResend={resend} onError={setError} /> : null}
      </Row>
    </View>
  );
}

/** The step after the password. step = login answer ({two_factor: 'verify'|'setup', ticket…}). */
export function TwoFactorStep({ step, onDone, onRestart }) {
  const [code, setCode] = useState('');
  const [remember, setRemember] = useState(true);
  const [backup, setBackup] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const expired = (msg) => onRestart?.(msg || tl('This sign-in step expired. Sign in again.'));

  const trust = <Check label={tl('Trust this device for 30 days')} value={remember} onChange={setRemember} />;

  if (step.two_factor === 'setup') {
    return (
      <View style={{ gap: S.md }}>
        <Txt v="titleLg">{tl('Set up 2-step verification')}</Txt>
        <Txt color={C.onSurfaceVariant}>{tl('Your account needs a second step at sign-in. Choose how you want to get your codes — you only do this once.')}</Txt>
        <MethodSetup emailAvailable={step.email_available} emailHint={step.email_hint}
          start={(m) => authService.setupMethod(step.ticket, m)}
          confirm={(c) => authService.setupConfirm(step.ticket, c, remember)}
          resend={() => authService.resendCode(step.ticket)} onDone={onDone} onExpired={expired} />
        {trust}
        <LinkText onPress={() => onRestart?.('')}>{tl('← Back to sign in')}</LinkText>
      </View>
    );
  }

  const submit = async () => {
    const clean = code.replace('-', '');
    if (backup ? clean.length !== 8 : code.length !== 6) {
      setError(backup ? tl('Backup codes have 8 letters and numbers.') : tl('Enter the 6-digit code.'));
      return;
    }
    setBusy(true); setError('');
    try { onDone(await authService.verifyCode(step.ticket, code, remember)); } catch (err) {
      if (err?.response?.status === 401) expired(errorMessage(err));
      else setError(fieldErrors(err).code || errorMessage(err));
    } finally { setBusy(false); }
  };

  return (
    <View style={{ gap: S.md }}>
      <Txt v="titleLg">{tl('2-step verification')}</Txt>
      <Txt color={C.onSurfaceVariant}>
        {backup ? tl('Enter one of your backup codes. Each works once.')
          : step.method === 'email' ? tl('We emailed a 6-digit code to {0}.', { 0: step.email_hint })
            : tl('Enter the 6-digit code from your authenticator app.')}
      </Txt>
      <CodeInput value={code} onChange={setCode} error={error} backup={backup} />
      {trust}
      <Button title={busy ? tl('Checking…') : tl('Verify and sign in')} loading={busy} onPress={submit} full />
      <Row style={{ justifyContent: 'space-between' }}>
        <LinkText onPress={() => { setBackup((b) => !b); setCode(''); setError(''); }}>{backup ? tl('Use my code instead') : tl('Use a backup code')}</LinkText>
        {step.method === 'email' && !backup ? <Resend onResend={() => authService.resendCode(step.ticket)} onError={setError} /> : null}
      </Row>
      <LinkText onPress={() => onRestart?.('')}>{tl('← Back to sign in')}</LinkText>
    </View>
  );
}
