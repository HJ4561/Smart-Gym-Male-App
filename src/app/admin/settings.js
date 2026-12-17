// Admin → Settings: how the system is set up (payments, email, gym), the gym-wide 2-step
// verification switches (admins, confirmed with their password), your account, who can do what.
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/auth';
import { useApi } from '../../hooks/useApi';
import { adminService } from '../../services/adminService';
import { errorMessage, fieldErrors } from '../../utils/apiError';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, InfoRow, Toggle, Field, Loading, Icon, Notice, LinkText, Badge, C, S } from '../../ui';
import { toast } from '../../ui/feedback';

const TONE = { ok: C.success, warn: C.warning, bad: C.error };
function Box({ title, icon, children }) {
  return (
    <Card style={{ marginBottom: S.md }}>
      <Row gap={6} style={{ marginBottom: 4 }}><Icon name={icon} color={C.primary} /><Txt v="titleLg">{title}</Txt></Row>
      {children}
    </Card>
  );
}
function R({ label, value, tone, last }) {
  return <InfoRow label={label} last={last}><Txt color={TONE[tone] || C.onSurface}>{value == null || value === '' ? '—' : String(value)}</Txt></InfoRow>;
}

function SecurityBox({ security, isAdmin, onSaved }) {
  const [pending, setPending] = useState(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const rows = [
    ['two_factor_enabled', 'enabled', tl('2-step verification'), tl('Off = everyone signs in with email and password only. People keep their setup for when it’s back on.')],
    ['two_factor_required_for_staff', 'required_for_staff', tl('Required for staff and coaches'), tl('On = admins, managers and coaches must set it up at sign-in. Off = optional for everyone.')],
  ];
  const save = async () => {
    setBusy(true); setError('');
    try { await adminService.saveSecurity({ [pending.key]: pending.value, password }); toast.success(tl('Sign-in security updated')); setPending(null); setPassword(''); onSaved(); } catch (e) { setError(fieldErrors(e).password || errorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <Box title={tl('Sign-in security')} icon="security">
      {rows.map(([key, field, label, hint]) => (
        <Toggle key={key} label={label} hint={hint} value={!!security[field]} disabled={!isAdmin || (key === 'two_factor_required_for_staff' && !security.enabled)}
          onChange={(v) => { setPending({ key, value: v, label }); setError(''); }} />
      ))}
      <R label={tl('Code by email')} value={security.email_codes ? tl('Available (SMTP is set up)') : tl('Not available — set up SMTP email; the authenticator app still works')} tone={security.email_codes ? 'ok' : 'warn'} />
      <R label={tl('Trusted devices')} value={tl('Asked once per device, then every {0} days', { 0: security.trust_days })} last />
      {!isAdmin ? <Notice>{tl('Only an admin can change these.')}</Notice> : null}
      {pending ? (
        <Card style={{ marginTop: S.sm, backgroundColor: C.surfaceContainer }}>
          <Txt style={{ marginBottom: 6 }}>{tl('Turn “{0}” {1}? Confirm with your password. Every admin is notified.', { 0: pending.label, 1: pending.value ? tl('on') : tl('off') })}</Txt>
          <Field secure value={password} onChangeText={setPassword} placeholder={tl('Your password')} error={error} autoFocus />
          <Row><Button small variant="ghost" title={tl('Cancel')} onPress={() => setPending(null)} /><Button small title={busy ? tl('Saving…') : tl('Confirm')} loading={busy} disabled={!password} onPress={save} /></Row>
        </Card>
      ) : null}
    </Box>
  );
}

export default function AdminSettings() {
  const router = useRouter();
  const { user } = useAuth();
  const { data: s, loading, refetch, pull, refreshing } = useApi(() => adminService.settings(), []);
  if (loading || !s) return <Screen><Loading /></Screen>;
  const { payments: p, email: e, storage: st, gym: g, server, access, me } = s;
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.md }}>{tl('How this system is set up. These values come from the server’s environment variables (Vercel → Project → Settings → Environment Variables); change them there and redeploy.')}</Txt>
      <Box title={tl('Payments')} icon="credit_card">
        <R label={tl('Provider')} value={p.provider} />
        <R label={tl('Mode')} value={p.mode === 'live' ? tl('Live — real cards are charged') : p.mode === 'test' ? tl('Test — no real money moves') : `${tl('Not working')} (${p.mode})`} tone={{ live: 'ok', test: 'warn' }[p.mode] || 'bad'} />
        <R label={tl('Checkout key')} value={p.publishable_key_set ? tl('Set') : tl('Missing')} tone={p.publishable_key_set ? 'ok' : 'bad'} />
        <R label={tl('Webhook secret')} value={p.webhook_secret_set ? tl('Set') : tl('Missing — payments still verify on return, but late confirmations are missed')} tone={p.webhook_secret_set ? 'ok' : 'warn'} />
        <R label={tl('Currency')} value={p.currency} />
        <R label={tl('VAT on shop items')} value={`${p.vat_rate_percent}%`} last />
      </Box>
      <Box title={tl('Email')} icon="mail">
        <R label={tl('Sending')} value={e.sending ? tl('Yes') : tl('No')} tone={e.sending ? 'ok' : 'bad'} />
        <R label={tl('How')} value={e.method} />
        <R label={tl('From address')} value={e.from} />
        <R label={tl('Contact form alerts go to')} value={e.contact_form_notifies || tl('Nobody (messages wait in Website Inbox)')} tone={e.contact_form_notifies ? undefined : 'warn'} last />
        {!e.sending ? <Notice tone="warn">{tl('Welcome emails, receipts, password resets and staff invites aren’t delivered until email is set up.')}</Notice> : null}
      </Box>
      <Box title={tl('Gym')} icon="fitness_center">
        <R label={tl('Time zone (all dates and hours)')} value={g.time_zone} />
        <R label={tl('Capacity for the live load')} value={`${g.capacity?.value || '—'} · ${g.capacity?.source || ''}`} tone={g.capacity?.value ? undefined : 'warn'} />
        <R label={tl('Member portal')} value={(g.portal_url || []).join(', ')} />
        <R label={tl('Uploads')} value={st.uploads} tone={st.durable ? 'ok' : 'warn'} />
        <R label={tl('Database')} value={server.database} last={!server.debug} />
        {server.debug ? <R label={tl('Debug mode')} value={tl('On — never use on the live site')} tone="bad" last /> : null}
      </Box>
      <SecurityBox security={s.security} isAdmin={user?.role === 'admin'} onSaved={refetch} />
      <Box title={tl('Your account')} icon="account_circle">
        <R label={tl('Name')} value={me.name} />
        <R label={tl('Email')} value={me.email} />
        <R label={tl('Role')} value={tl(me.role)} last />
        <Row wrap style={{ marginTop: 6 }}>
          <LinkText onPress={() => router.push('/admin/change-password')}>{tl('Change password')}</LinkText>
          <LinkText onPress={() => router.push('/admin/security')}>{tl('My 2-step verification')}</LinkText>
          <LinkText onPress={() => router.push('/admin/staff')}>{tl('Manage staff')}</LinkText>
        </Row>
      </Box>
      <Box title={tl('Who can do what')} icon="admin_panel_settings">
        {(access || []).map((a) => (
          <View key={a.role} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.surfaceHigh, gap: 2 }}>
            <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd">{tl(a.role)}</Txt><Badge label={a.portal ? tl('Admin sign-in') : tl('No admin sign-in')} tone={a.portal ? 'good' : 'neutral'} /></Row>
            {a.can.map((c) => <Txt key={c} style={{ fontSize: 12 }} color={C.success}>✓ {c}</Txt>)}
            {(a.cannot || []).map((c) => <Txt key={c} style={{ fontSize: 12 }} color={C.error}>✕ {c}</Txt>)}
          </View>
        ))}
      </Box>
    </Screen>
  );
}
