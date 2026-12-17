// 2-step verification while signed in (every portal's profile): turn on (app or email), switch method,
// trusted devices, new backup codes, turn off — plus the change-password link.
import { useState } from 'react';
import { View } from 'react-native';
import { authService } from '../services/authService';
import { useApi } from '../hooks/useApi';
import { BackupCodes, CodeInput, MethodSetup } from './TwoFactor';
import { errorMessage, fieldErrors } from '../utils/apiError';
import { formatDay } from '../utils/format';
import { tl } from '../i18n';
import { Card, Txt, Label, Row, Button, Badge, Field, InfoRow, Notice, LinkText, Icon, C, S } from '../ui';
import { toast } from '../ui/feedback';

const METHOD = { totp: tl('Authenticator app'), email: tl('Code by email') };

function TrustedDevices({ devices, onChange }) {
  const forget = async (id) => {
    try { await authService.forgetDevices(id); toast.success(id ? tl('That device will ask for a code next time') : tl('All devices will ask for a code next time')); onChange(); } catch (e) { toast.error(errorMessage(e)); }
  };
  return (
    <View style={{ gap: 6 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>{tl('Trusted devices (no code for 30 days)')}</Label>
        {devices.length > 1 ? <LinkText onPress={() => forget()}>{tl('Forget all')}</LinkText> : null}
      </Row>
      {!devices.length ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('None — every sign-in asks for a code.')}</Txt> : devices.map((d) => (
        <Row key={d.id} style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}><Txt>{d.label}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Trusted until {0}', { 0: formatDay(d.expires_at) })}</Txt></View>
          <Button small variant="ghost" title={tl('Forget')} onPress={() => forget(d.id)} />
        </Row>
      ))}
    </View>
  );
}

function EnableFlow({ status, onClose }) {
  const [password, setPassword] = useState('');
  const [ok, setOk] = useState(false);
  const [ticket, setTicket] = useState(null);
  if (!ok) {
    return (
      <View>
        <Field label={tl('Confirm your password to continue')} secure value={password} onChangeText={setPassword} autoComplete="current-password" />
        <Row><Button small title={tl('Continue')} disabled={!password} onPress={() => setOk(true)} /><Button small variant="ghost" title={tl('Cancel')} onPress={onClose} /></Row>
      </View>
    );
  }
  return (
    <View style={{ gap: S.sm }}>
      <MethodSetup emailAvailable={status.email_available} emailHint={status.email_hint}
        start={async (m) => {
          try { const r = await authService.enableStart(password, m); setTicket(r.ticket); return r; } catch (err) {
            if (fieldErrors(err).password) { setOk(false); toast.error(fieldErrors(err).password); }
            throw err;
          }
        }}
        confirm={(c) => authService.enableConfirm(ticket, c)} resend={() => authService.resendCode(ticket)}
        onDone={() => { toast.success(tl('2-step verification is on')); onClose(); }} onExpired={(msg) => { toast.error(msg); onClose(); }} />
      <Button small variant="ghost" title={tl('Cancel')} onPress={onClose} />
    </View>
  );
}

function CodeConfirm({ status, action, onClose }) {
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [codes, setCodes] = useState(null);
  const [backup, setBackup] = useState(false);
  const sendCode = async () => { try { toast.success((await authService.sendCurrentCode()).detail); } catch (e) { toast.error(errorMessage(e)); } };
  const submit = async () => {
    setBusy(true); setErrors({});
    try {
      if (action === 'off') { await authService.disableTwoFactor(password, code); toast.success(tl('2-step verification is off')); onClose(); } else setCodes((await authService.newBackupCodes(code)).backup_codes);
    } catch (err) { setErrors(fieldErrors(err)); if (!Object.keys(fieldErrors(err)).length) toast.error(errorMessage(err)); } finally { setBusy(false); }
  };
  if (codes) return <BackupCodes codes={codes} continueLabel={tl('Done')} onContinue={onClose} />;
  return (
    <View style={{ gap: 6 }}>
      {action === 'off' ? <Field label={tl('Password')} secure value={password} onChangeText={setPassword} error={errors.password} /> : null}
      {status.method === 'email' && !backup ? <LinkText onPress={sendCode}>{tl('Email me a code')}</LinkText> : null}
      <CodeInput value={code} onChange={setCode} error={errors.code} backup={backup} />
      <LinkText onPress={() => { setBackup((b) => !b); setCode(''); }}>{backup ? tl('Use my code instead') : tl('Use a backup code')}</LinkText>
      <Row>
        <Button small variant={action === 'off' ? 'danger' : 'primary'} loading={busy} onPress={submit} title={action === 'off' ? tl('Turn off') : tl('Get new codes')} />
        <Button small variant="ghost" title={tl('Cancel')} onPress={onClose} />
      </Row>
    </View>
  );
}

export default function SecuritySettings({ onChangePassword }) {
  const { data: status, refetch } = useApi(() => authService.twoFactorStatus(), [], { showError: false });
  const [mode, setMode] = useState(null);
  const close = () => { setMode(null); refetch(); };
  return (
    <>
      <Card style={{ gap: S.sm, marginBottom: S.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={6}><Icon name="security" color={C.primary} /><Txt v="titleLg">{tl('2-step verification')}</Txt></Row>
          {status ? <Badge label={status.enabled ? tl('On') : tl('Off')} tone={status.enabled ? 'good' : 'neutral'} /> : null}
        </Row>
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('After your password, you also enter a code from your phone or email — so a stolen password alone can’t open your account.')}</Txt>
        {status?.enabled && !mode ? (
          <View>
            <InfoRow label={tl('Method')} value={METHOD[status.method]} />
            <InfoRow label={tl('Backup codes left')} value={status.backup_codes_left} />
            <InfoRow label={tl('Turned on')} value={status.confirmed_at ? formatDay(status.confirmed_at) : '—'} last />
          </View>
        ) : null}
        {status && !status.gym_enabled ? <Notice tone="warn">{tl('An admin has switched 2-step verification off for the whole gym, so right now you sign in with your password only. Your setup is kept for when it’s switched back on.')}</Notice> : null}
        {status?.enabled && !mode ? <TrustedDevices devices={status.trusted_devices || []} onChange={refetch} /> : null}
        {status?.required && !status.enabled ? <Notice tone="warn">{tl('Your role needs 2-step verification — you’ll be asked to set it up at your next sign-in.')}</Notice> : null}
        {status && !mode ? (
          <Row wrap>
            <Button small title={status.enabled ? tl('Switch method') : tl('Turn on')} onPress={() => setMode('enable')} />
            {status.enabled ? <Button small variant="secondary" title={tl('New backup codes')} onPress={() => setMode('codes')} /> : null}
            {status.enabled && !status.required ? <Button small variant="danger" title={tl('Turn off')} onPress={() => setMode('off')} /> : null}
          </Row>
        ) : null}
        {mode === 'enable' ? <EnableFlow status={status} onClose={close} /> : null}
        {mode === 'codes' ? <CodeConfirm status={status} action="codes" onClose={close} /> : null}
        {mode === 'off' ? <CodeConfirm status={status} action="off" onClose={close} /> : null}
      </Card>
      {onChangePassword ? (
        <Card style={{ gap: 6 }}>
          <Row gap={6}><Icon name="key" color={C.primary} /><Txt v="titleLg">{tl('Password')}</Txt></Row>
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Use a password you don’t use anywhere else.')}</Txt>
          <LinkText onPress={onChangePassword}>{tl('Change password →')}</LinkText>
        </Card>
      ) : null}
    </>
  );
}
