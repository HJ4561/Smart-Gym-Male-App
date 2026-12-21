// Admin → ZATCA e-invoicing: status and device, business details + receipt logo, the go-live wizard
// (Sandbox → Simulation → Production), invoices (send, XML, debit note), companies, activity.
import { useCallback, useState } from 'react';
import { Image, Linking, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../context/auth';
import { useApi, useDebounced } from '../../hooks/useApi';
import { zatcaService as api } from '../../services/zatcaService';
import { downloadAndShare, pickImage } from '../../lib/files';
import { errorMessage, fieldErrors } from '../../utils/apiError';
import { formatDateTime } from '../../utils/format';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Chips, Select, SearchBar, Sheet, Field, Toggle, Check, Empty, Loading, InfoRow, Notice, Label, Stat, StatGrid, Icon, LinkText, Divider, C, S } from '../../ui';
import DateField from '../../ui/DateField';
import { toast, confirm } from '../../ui/feedback';

const sar = (v) => `SAR ${Number(v || 0).toFixed(2)}`;
const when = (v) => (v ? formatDateTime(v) : '—');
const TONE = { ok: C.success, warn: C.warning, bad: C.error };
const R = ({ label, value, tone, last }) => <InfoRow label={label} last={last}><Txt color={TONE[tone] || C.onSurface} selectable>{value == null || value === '' ? '—' : String(value)}</Txt></InfoRow>;
const Box = ({ title, icon, children }) => (<Card style={{ gap: 4, marginBottom: S.md }}><Row gap={6}><Icon name={icon} color={C.primary} /><Txt v="titleLg">{title}</Txt></Row>{children}</Card>);

function Overview({ s, isAdmin, setData, refetch, go }) {
  const [busy, setBusy] = useState(false);
  const d = s.device;
  const toggle = async () => { setBusy(true); try { setData(await api.saveSettings({ enabled: !s.enabled })); toast.success(s.enabled ? tl('E-invoicing paused') : tl('E-invoicing on')); } catch (e) { toast.error(fieldErrors(e).enabled || errorMessage(e)); } finally { setBusy(false); } };
  const retry = async () => { setBusy(true); try { const r = await api.retry(); toast.success(tl('Sent {0}: {1} reported, {2} still waiting', { 0: r.sent, 1: r.reported, 2: r.waiting })); refetch(); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); } };
  return (
    <>
      <StatGrid>
        <Stat label={tl('Reported / cleared')} value={s.summary.reported} tone="good" />
        <Stat label={tl('Waiting to be sent')} value={s.summary.pending} tone="warn" />
        <Stat label={tl('Late (12 h+)')} value={s.summary.late} tone={s.summary.late ? 'bad' : undefined} />
        <Stat label={tl('Rejected')} value={s.summary.rejected} tone={s.summary.rejected ? 'bad' : undefined} />
        <Stat label={tl('Accepted with warnings')} value={s.summary.with_warnings} />
      </StatGrid>
      <Box title={tl('E-invoicing')} icon="receipt_long">
        <Toggle label={s.live ? tl('On — paid sales are invoiced and reported') : s.enabled ? tl('On, but no active device') : tl('Off')} hint={tl('Off = payments carry on as usual with plain receipts; nothing is sent to ZATCA.')}
          value={s.enabled} disabled={!isAdmin || busy || (!s.enabled && !d)} onChange={toggle} />
        <R label={tl('Environment')} value={s.environment_label} tone={s.test_mode ? 'warn' : 'ok'} />
        <R label={tl('Switched on')} value={when(s.enabled_at)} />
        <R label={tl('Retry job (every 5 minutes)')} value={s.cron_secret_set ? tl('Endpoint ready') : tl('Not set up')} tone={s.cron_secret_set ? 'ok' : 'warn'} last />
        {!s.cron_secret_set ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Invoices are sent right after each payment. To resend anything that failed, set ZATCA_CRON_SECRET on the server and have a scheduler call /api/admin/zatca/cron/ every 5 minutes — or press “Send waiting now”.')}</Txt> : null}
        <Row wrap><Button small title={tl('Send waiting now')} disabled={busy || !s.summary.pending} onPress={retry} />{!d && isAdmin ? <Button small variant="secondary" title={tl('Go live')} onPress={() => go('golive')} /> : null}</Row>
      </Box>
      <Box title={tl('Device & credentials')} icon="memory">
        {!d ? <Txt color={C.onSurfaceVariant}>{tl('No device yet. Run the go-live wizard to register this system with ZATCA.')}</Txt> : (
          <>
            <R label={tl('Device (EGS unit)')} value={d.common_name} />
            <R label={tl('Invoice types')} value={d.b2b ? tl('Members and companies (B2C + B2B)') : tl('Members only (B2C)')} />
            <R label={tl('Environment')} value={d.environment_label} />
            <R label={tl('Private key')} value={tl(d.private_key === 'set' ? 'Set' : 'Not set')} tone={d.private_key === 'set' ? 'ok' : 'bad'} />
            <R label={tl('Production certificate')} value={tl(d.production_certificate === 'set' ? 'Set' : 'Not set')} tone={d.production_certificate === 'set' ? 'ok' : 'bad'} />
            <R label={tl('Issued by')} value={d.certificate_issuer} />
            <R label={tl('Certificate expires')} value={d.certificate_expires_at ? `${when(d.certificate_expires_at)} · ${tl('{0} days', { 0: d.certificate_days_left })}` : '—'} tone={d.certificate_expiring ? 'warn' : undefined} />
            <R label={tl('Documents issued (counter)')} value={d.last_icv} />
            <R label={tl('Live since')} value={when(d.activated_at)} last />
          </>
        )}
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Keys and ZATCA secrets are stored encrypted and are never shown.')}</Txt>
      </Box>
    </>
  );
}

const DETAIL_FIELDS = [['seller_name_ar', tl('Seller name (Arabic)'), 'rtl'], ['seller_name_en', tl('Seller name (English)')], ['vat_number', tl('VAT number (15 digits)')], ['crn', tl('Commercial registration (CR) number')],
  ['street', tl('Street')], ['building_number', tl('Building number (4 digits)')], ['additional_number', tl('Additional number (4 digits, optional)')], ['district', tl('District')], ['city', tl('City')],
  ['postal_code', tl('Postal code (5 digits)')], ['address_ar', tl('Address in Arabic (printed on receipts)'), 'rtl'], ['branch_name', tl('Branch name')], ['business_category', tl('Business category')], ['vat_rate', tl('VAT rate (%)')]];
const NUM = ['vat_number', 'crn', 'building_number', 'additional_number', 'postal_code', 'vat_rate'];

function DetailsForm({ s, isAdmin, onSaved, clearTest }) {
  const start = { ...s.settings };
  if (clearTest && start.vat_number === s.sandbox_vat) ['vat_number', 'crn', 'street', 'building_number', 'additional_number', 'district', 'city', 'postal_code'].forEach((f) => { start[f] = ''; });
  const [form, setForm] = useState(start);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const locked = s.locked_fields || [];
  const save = async () => {
    setBusy(true); setErrors({});
    try { const out = await api.saveSettings(form); onSaved(out); toast.success(tl('Business details saved')); if (out.warning) toast.info(out.warning); } catch (e) { setErrors(fieldErrors(e)); toast.error(tl('Check the highlighted fields')); } finally { setBusy(false); }
  };
  return (
    <View>
      {DETAIL_FIELDS.map(([f, label, dir]) => (
        <Field key={f} label={`${label}${locked.includes(f) ? ` · ${tl('locked')}` : ''}`} value={String(form[f] ?? '')} editable={isAdmin && !locked.includes(f)}
          onChangeText={(v) => setForm({ ...form, [f]: v })} keyboardType={NUM.includes(f) ? 'decimal-pad' : 'default'} error={errors[f]} inputStyle={dir === 'rtl' ? { textAlign: 'right' } : undefined} />
      ))}
      {locked.length ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('The VAT number and CR number are locked while this device is live, because its certificate carries them. Name, address and branch stay editable.')}</Txt> : null}
      {isAdmin ? <Button title={busy ? tl('Saving…') : tl('Save details')} loading={busy} onPress={save} full style={{ marginTop: S.sm }} /> : <Notice>{tl('Only an admin can change these.')}</Notice>}
    </View>
  );
}

function ReceiptLogo({ s, isAdmin, onSaved }) {
  const [busy, setBusy] = useState(false);
  const run = async (fn, done) => { setBusy(true); try { onSaved(await fn()); toast.success(done); } catch (e) { toast.error(errorMessage(e, tl('Could not save the logo'))); } finally { setBusy(false); } };
  const pick = async () => { const f = await pickImage({ allowsEditing: false }).catch(() => null); if (f) run(() => api.uploadLogo(f), tl('Logo saved')); };
  return (
    <Card style={{ flexDirection: 'row', gap: S.sm, marginTop: S.md }}>
      <View style={{ width: 64, height: 64, borderRadius: 8, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>{s.logo_url ? <Image source={{ uri: s.logo_url }} style={{ width: 60, height: 60 }} resizeMode="contain" /> : <Icon name="image" color={C.outline} />}</View>
      <View style={{ flex: 1, gap: 4 }}>
        <Txt v="titleMd">{tl('Logo on receipts')}</Txt>
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('PNG, JPG or WebP, up to 1 MB. Printed at the top of every receipt.')}</Txt>
        {isAdmin ? <Row><Button small loading={busy} title={s.logo_url ? tl('Replace logo') : tl('Upload logo')} onPress={pick} />{s.logo_url ? <Button small variant="ghost" title={tl('Remove')} disabled={busy} onPress={() => run(() => api.removeLogo(), tl('Logo removed'))} /> : null}</Row> : null}
      </View>
    </Card>
  );
}

function Step({ n, title, done, active, children }) {
  return (
    <Card accent={active ? 'brand' : done ? 'good' : undefined} style={{ gap: 6, marginBottom: S.sm, opacity: active || done ? 1 : 0.6 }}>
      <Row><View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: done ? C.success : active ? C.primaryContainer : C.surfaceHighest, alignItems: 'center', justifyContent: 'center' }}>{done ? <Icon name="check" size={16} color={C.onPrimaryContainer} /> : <Txt v="labelMd" color={C.onPrimaryContainer}>{n}</Txt>}</View><Txt v="titleMd" style={{ flex: 1 }}>{title}</Txt></Row>
      {active ? children : null}
    </Card>
  );
}

function GoLive({ s, isAdmin, setData }) {
  const dev = s.onboarding;
  const [picked, setEnv] = useState(s.device ? 'simulation' : 'sandbox');
  const env = dev?.environment || picked;
  const [chosen, setChosen] = useState(false);
  const [confirmProd, setConfirmProd] = useState(false);
  const [withB2b, setWithB2b] = useState(true);
  const [detailsOk, setDetailsOk] = useState(false);
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const run = useCallback(async (key, fn, ok) => {
    setBusy(key); setError('');
    try { setData(await fn()); if (ok) toast.success(ok); } catch (e) { const d = e?.response?.data; if (d?.settings) setData(d); setError(d?.detail || errorMessage(e)); } finally { setBusy(''); }
  }, [setData]);
  if (!isAdmin) return <Empty title={tl('Only an admin can take the system live.')} />;
  const sandbox = env === 'sandbox';
  const problems = Object.values(s.problems || {});
  const step = !dev ? (!chosen ? 1 : !detailsOk ? 2 : 3) : dev.production_certificate === 'set' ? 6 : dev.compliance_certificate === 'set' ? 5 : 4;
  const code = otp || (sandbox ? s.sandbox_otp : '');
  return (
    <View>
      <Notice tone="info">{tl('Each go-live registers a new device with its own key and a fresh invoice chain; the previous device is archived. Practise in Sandbox first — it uses the fixed OTP {0}.', { 0: s.sandbox_otp })}</Notice>
      {error ? <Notice tone="bad" icon="error">{error}</Notice> : null}
      <Step n={1} title={tl('Choose where to go live')} done={step > 1} active={step === 1}>
        {(s.environments || []).map((e) => (
          <Card key={e.value} onPress={() => setEnv(e.value)} accent={env === e.value ? 'brand' : undefined} style={{ padding: 10, backgroundColor: C.surfaceContainer }}>
            <Txt v="titleMd">{tl(e.label)}</Txt>
            <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{e.value === 'sandbox' ? tl('Practice: test VAT number, OTP 123345, nothing is legal.') : e.value === 'simulation' ? tl('A real VAT-registered business and an OTP from the Fatoora simulation portal. Not legal yet.') : tl('Legally real invoices, with the business’s own OTP.')}</Txt>
          </Card>
        ))}
        <Check label={tl('Also issue company (B2B) tax invoices')} value={withB2b} onChange={setWithB2b} />
        {env === 'production' ? <Check label={tl('I understand that production invoices are legally real tax invoices reported to ZATCA.')} value={confirmProd} onChange={setConfirmProd} /> : null}
        <Button small title={tl('Continue')} disabled={env === 'production' && !confirmProd} onPress={() => setChosen(true)} />
      </Step>
      <Step n={2} title={tl('Check the business details')} done={step > 2} active={step === 2}>
        <DetailsForm s={s} isAdmin={isAdmin} onSaved={setData} clearTest={!sandbox} />
        <Row wrap><Button small variant="ghost" title={tl('Back')} onPress={() => setChosen(false)} /><Button small title={tl('Details are correct')} disabled={problems.length > 0} onPress={() => setDetailsOk(true)} /></Row>
        {problems.length ? <Txt color={C.warning} style={{ fontSize: 12 }}>{tl('Fix {0} problem(s) and save first.', { 0: problems.length })}</Txt> : null}
      </Step>
      <Step n={3} title={tl('Create the device key and certificate request')} done={step > 3} active={step === 3}>
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('One click: a new private key (kept encrypted on the server) and a certificate request.')}</Txt>
        <Row><Button small variant="ghost" title={tl('Back')} onPress={() => setDetailsOk(false)} /><Button small loading={busy === 'start'} disabled={!!busy} title={busy === 'start' ? tl('Creating…') : tl('Create device')} onPress={() => run('start', () => api.start(env, confirmProd, withB2b), tl('Device created'))} /></Row>
      </Step>
      <Step n={4} title={tl('Enter the OTP from the Fatoora portal')} done={step > 4} active={step === 4}>
        {sandbox ? <Txt color={C.onSurfaceVariant}>{tl('Sandbox always uses {0}.', { 0: s.sandbox_otp })}</Txt> : (
          <View>
            <Txt style={{ fontSize: 12 }}>1. {tl('Sign in to the Fatoora portal with the business’s ZATCA (ERAD) account.')}</Txt>
            <Txt style={{ fontSize: 12 }}>2. {tl('Choose “Onboard new solution unit / device” and generate an OTP for 1 unit.')}</Txt>
            <Txt style={{ fontSize: 12 }}>3. {tl('Enter it below — it is valid for 1 hour.')}</Txt>
          </View>
        )}
        <Field value={code} onChangeText={(v) => setOtp(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" placeholder="123456" />
        <Button small loading={busy === 'otp'} disabled={!!busy || code.length !== 6} title={busy === 'otp' ? tl('Asking ZATCA…') : tl('Get compliance certificate')} onPress={() => run('otp', () => api.otp(dev.id, code), tl('Compliance certificate received'))} />
      </Step>
      <Step n={5} title={tl('Compliance checks and production certificate')} done={step > 5} active={step === 5}>
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('ZATCA checks a sample invoice, credit note and debit note, then issues the production certificate.')}</Txt>
        {dev?.compliance_checks ? Object.entries(dev.compliance_checks).map(([k, r]) => (
          <Txt key={k} style={{ fontSize: 12 }} color={r.ok ? C.success : C.error}>{r.ok ? '✓' : '✕'} {tl(k)}: {r.status}{r.warnings?.length ? ` · ${r.warnings.join('; ')}` : ''}{r.errors?.length ? ` · ${r.errors.join('; ')}` : ''}</Txt>
        )) : null}
        <Row wrap>
          <Button small loading={busy === 'checks'} disabled={!!busy} title={busy === 'checks' ? tl('Checking…') : tl('Run compliance checks')} onPress={() => run('checks', () => api.checks(dev.id), tl('Compliance checks passed'))} />
          <Button small variant="success" loading={busy === 'production'} disabled={!!busy || !dev?.checks_passed} title={busy === 'production' ? tl('Asking ZATCA…') : tl('Get production certificate')} onPress={() => run('production', () => api.production(dev.id), tl('Production certificate received'))} />
        </Row>
      </Step>
      <Step n={6} title={tl('Switch on and make a test sale')} done={false} active={step === 6}>
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('From now on every paid sale is invoiced on this device. Make a small test purchase, then check it under Invoices.')}</Txt>
        <Button small loading={busy === 'activate'} disabled={!!busy} title={busy === 'activate' ? tl('Switching…') : tl('Activate this device')} onPress={() => run('activate', () => api.activate(dev.id), tl('E-invoicing is live on the new device'))} />
      </Step>
    </View>
  );
}

function DebitNoteForm({ doc, onIssued }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ amount: '', reason: '', description: '', collected_with: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF({ ...f, [k]: v });
  const submit = async () => {
    if (!(await confirm({ title: tl('Issue debit note'), message: tl('Issue a debit note of {0} on {1}? It is signed and sent to ZATCA and can’t be undone.', { 0: sar(f.amount || 0), 1: doc.number }) }))) return;
    setBusy(true); setErrors({});
    try { const note = await api.debitNote(doc.id, f); toast.success(tl('Debit note {0} issued', { 0: note.number })); onIssued(note); } catch (e) { const fe = fieldErrors(e); setErrors(fe); toast.error(fe.detail || errorMessage(e)); } finally { setBusy(false); }
  };
  if (!open) return <Button small variant="outline" title={tl('Undercharged? Issue a debit note')} onPress={() => setOpen(true)} style={{ alignSelf: 'flex-start' }} />;
  return (
    <Card style={{ gap: 4, backgroundColor: C.surfaceContainer }}>
      <Label>{tl('Debit note')}</Label>
      <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('For when the customer paid less than they should have. Enter only the extra amount, VAT included.')}</Txt>
      <Field label={tl('Extra amount incl. VAT (SAR)')} value={f.amount} onChangeText={set('amount')} keyboardType="decimal-pad" error={errors.amount} />
      <Field label={tl('Reason (sent to ZATCA)')} value={f.reason} onChangeText={set('reason')} maxLength={200} error={errors.reason} />
      <Field label={tl('Line description (optional)')} value={f.description} onChangeText={set('description')} maxLength={120} placeholder={tl('Correction to {0}', { 0: doc.number })} />
      <Select label={tl('Extra money taken at the desk')} value={f.collected_with} onChange={set('collected_with')} allowClear placeholder={tl('Not yet — only issue the debit note')} error={errors.collected_with}
        options={[{ value: 'cash', label: tl('Cash at desk') }, { value: 'card_terminal', label: tl('Card terminal at desk') }]} />
      {errors.detail ? <Txt color={C.error}>{errors.detail}</Txt> : null}
      <Row><Button small title={busy ? tl('Issuing…') : tl('Issue debit note')} loading={busy} onPress={submit} /><Button small variant="ghost" title={tl('Cancel')} onPress={() => setOpen(false)} /></Row>
    </Card>
  );
}

function Invoices({ isAdmin, onChanged }) {
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const q = useDebounced(search);
  const { data, loading, refetch } = useApi(() => api.documents({ status: status || undefined, q: q || undefined, page, type: type || undefined, from: from || undefined, to: to || undefined }), [status, q, page, type, from, to], { poll: 30000 });
  const rows = data?.results || [];
  const r1 = (fn) => (v) => { fn(v); setPage(1); };
  const show = async (id) => { try { setOpen(await api.document(id)); } catch (e) { toast.error(errorMessage(e)); } };
  const send = async () => { try { const d = await api.send(open.id); setOpen(d); toast.success(d.status === 'reported' ? tl('Reported to ZATCA') : tl('Still waiting — will retry')); refetch(); onChanged(); } catch (e) { toast.error(errorMessage(e)); } };
  const xml = async (copy) => { try { await downloadAndShare(`/admin/zatca/documents/${open.id}/xml/`, `${open.number}${copy === 'cleared' ? '-cleared' : ''}.xml`, 'application/xml', copy ? { copy } : undefined); } catch (e) { toast.error(errorMessage(e)); } };
  return (
    <>
      <Chips value={status} onChange={r1(setStatus)} options={[['', tl('All')], ['pending', tl('Waiting')], ['late', tl('Late')], ['rejected', tl('Rejected')], ['warnings', tl('With warnings')], ['reported', tl('Reported')], ['cleared', tl('Cleared')], ['company', tl('Company invoices')]].map(([value, label]) => ({ value, label }))} />
      <SearchBar value={search} onChangeText={r1(setSearch)} placeholder={tl('Search number or customer…')} />
      <Select value={type} onChange={r1(setType)} allowClear placeholder={tl('All types')} options={[{ value: 'invoice', label: tl('Invoices') }, { value: 'credit', label: tl('Credit notes') }, { value: 'debit', label: tl('Debit notes') }]} />
      <Row center={false}><DateField style={{ flex: 1 }} label={tl('From')} value={from} onChange={r1(setFrom)} /><DateField style={{ flex: 1 }} label={tl('To')} value={to} onChange={r1(setTo)} /></Row>
      {loading && !data ? <Loading /> : !rows.length ? <Empty icon="receipt-long" title={tl('No invoices here yet.')} /> : (
        <View style={{ gap: 6 }}>
          {rows.map((d) => (
            <Card key={d.id} onPress={() => show(d.id)} style={{ padding: 12, gap: 3 }}>
              <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd">{d.number}{d.test ? ' · TEST' : ''}</Txt><Txt v="titleMd">{sar(d.total)}</Txt></Row>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl(d.doc_type_label)} · {when(d.issued_at)} · {d.customer_name || '—'} · {tl('VAT')} {Number(d.vat).toFixed(2)}</Txt>
              <Row wrap gap={4}><Badge status={d.status} label={tl(d.status_label)} />{d.standard ? <Badge label={tl('Company')} tone="info" /> : null}{d.late ? <Badge label={tl('late')} tone="bad" /> : null}{d.has_warnings ? <Badge label={tl('warnings')} tone="warn" /> : null}</Row>
            </Card>
          ))}
          <Row style={{ justifyContent: 'space-between' }}>
            <Button small variant="ghost" title={tl('Previous')} disabled={!data?.previous} onPress={() => setPage(page - 1)} />
            <Txt color={C.onSurfaceVariant}>{tl('Page')} {page}</Txt>
            <Button small variant="ghost" title={tl('Next')} disabled={!data?.next} onPress={() => setPage(page + 1)} />
          </Row>
        </View>
      )}
      <Sheet visible={!!open} full title={open?.number || ''} onClose={() => setOpen(null)}>
        {open ? (
          <View style={{ gap: 6 }}>
            <Txt color={C.onSurfaceVariant}>{tl(open.doc_type_label)} · {when(open.issued_at)}</Txt>
            <View>
              <R label={tl('ZATCA')} value={tl(open.status_label)} tone={{ reported: 'ok', cleared: 'ok', pending: 'warn', rejected: 'bad' }[open.status]} />
              {open.standard && open.buyer_details ? (<>
                <R label={tl('Buyer')} value={open.buyer_details.name} />
                <R label={tl('Buyer VAT number')} value={open.buyer_details.vat_number} />
                <R label={tl('Buyer address')} value={[`${open.buyer_details.building_number} ${open.buyer_details.street}`, open.buyer_details.district, open.buyer_details.city, open.buyer_details.postal_code].join(', ')} />
              </>) : null}
              {open.original ? <R label={tl('Original invoice')} value={open.original} /> : null}
              {open.reason ? <R label={tl('Reason')} value={open.reason} /> : null}
              <R label={tl('Customer')} value={open.customer_name} />
              <R label={tl('Paid with')} value={open.payment_label} />
              <R label={tl('Payment')} value={open.transaction_id || (open.registration_id ? `REG-${open.registration_id}` : '—')} />
              <R label={tl('Counter / UUID')} value={`${open.icv} · ${open.uuid}`} />
              <R label={tl('Attempts')} value={`${open.attempts}${open.next_attempt_at ? ` · ${tl('next')} ${when(open.next_attempt_at)}` : ''}`} last={!open.last_error} />
              {open.last_error ? <R label={tl('Last error')} value={open.last_error} tone="bad" last /> : null}
            </View>
            {open.errors?.length ? <Notice tone="bad" icon="error">{open.errors.join('\n')}</Notice> : null}
            {open.warnings?.length ? <Notice tone="warn" icon="warning">{open.warnings.join('\n')}</Notice> : null}
            <Label>{tl('Item')}</Label>
            {(open.lines || []).map((l, i) => <Row key={i} style={{ justifyContent: 'space-between' }}><Txt style={{ flex: 1 }}>{l.name} × {l.qty}</Txt><Txt style={{ fontSize: 12 }}>{l.unit_net} + {tl('VAT')} {l.vat}</Txt></Row>)}
            <Divider />
            <R label={tl('Total excl. VAT')} value={sar(open.net)} />
            <R label={tl('VAT {0}%', { 0: Number(open.vat_rate) })} value={sar(open.vat)} />
            {Number(open.rounding) ? <R label={tl('Rounding')} value={Number(open.rounding).toFixed(2)} /> : null}
            <R label={tl('Total incl. VAT')} value={sar(open.total)} last />
            {(open.notes || open.credit_notes)?.length ? <Row wrap><Txt color={C.onSurfaceVariant}>{tl('Credit and debit notes')}:</Txt>{(open.notes || open.credit_notes).map((n) => <LinkText key={n.id} onPress={() => show(n.id)}>{n.number}</LinkText>)}</Row> : null}
            <Row wrap>
              {open.print_url ? <Button small variant="secondary" icon="print" title={tl('Print')} onPress={() => Linking.openURL(open.print_url)} /> : null}
              <Button small variant="secondary" icon="download" title={tl('Download signed XML')} onPress={() => xml()} />
              {open.has_cleared_copy ? <Button small variant="secondary" title={tl('Download ZATCA’s cleared copy')} onPress={() => xml('cleared')} /> : null}
              {isAdmin && open.status === 'pending' ? <Button small title={tl('Send now')} onPress={send} /> : null}
            </Row>
            {isAdmin && open.doc_type === 'invoice' && open.status !== 'rejected' ? <DebitNoteForm key={open.id} doc={open} onIssued={(n) => { setOpen(n); refetch(); onChanged(); }} /> : null}
          </View>
        ) : null}
      </Sheet>
    </>
  );
}

function Companies({ isAdmin, b2b }) {
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const { data, loading, refetch } = useApi(() => api.companies({ q: q || undefined }), [q]);
  const rows = Array.isArray(data) ? data : data?.results || [];
  const remove = async (c) => {
    if (!(await confirm({ title: tl('Remove'), message: tl('Remove {0}? Invoices already issued keep its details.', { 0: c.name }), destructive: true }))) return;
    try { await api.removeCompany(c.id); toast.success(tl('Company removed')); refetch(); } catch (e) { toast.error(errorMessage(e)); }
  };
  return (
    <>
      {!b2b ? <Notice tone="info">{tl('Company invoices are off: the live device only issues member (B2C) invoices. Go live again with “Also issue company (B2B) tax invoices” ticked.')}</Notice> : null}
      <Txt color={C.onSurfaceVariant} style={{ fontSize: 12, marginBottom: 6 }}>{tl('Companies members buy for. Members add them when paying (“I need a tax invoice for my company”); the front desk can choose one when extending a membership.')}</Txt>
      <SearchBar value={search} onChangeText={setSearch} placeholder={tl('Search company, VAT number or member…')} />
      {loading && !data ? <Loading /> : !rows.length ? <Empty icon="domain" title={tl('No companies yet.')} /> : (
        <View style={{ gap: 6 }}>
          {rows.map((c) => (
            <Card key={c.id} style={{ padding: 12, gap: 2 }}>
              <Txt v="titleMd">{c.name}{c.crn ? ` · CR ${c.crn}` : ''}</Txt>
              <Txt style={{ fontSize: 12 }}>{tl('VAT number')}: {c.vat_number}</Txt>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{c.building_number} {c.street}, {c.district}, {c.city} {c.postal_code}</Txt>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{c.owner_name}</Txt>
              {isAdmin ? <Button small variant="ghost" title={tl('Remove')} onPress={() => remove(c)} style={{ alignSelf: 'flex-start' }} /> : null}
            </Card>
          ))}
        </View>
      )}
    </>
  );
}

function Activity() {
  const { data, loading } = useApi(() => api.events(), []);
  const rows = Array.isArray(data) ? data : [];
  if (loading && !data) return <Loading />;
  if (!rows.length) return <Empty icon="history" title={tl('Nothing has happened yet.')} />;
  return (
    <View style={{ gap: 6 }}>
      {rows.map((e) => (
        <Card key={e.id} style={{ padding: 10 }}>
          <Txt v="titleMd">{String(e.action).replaceAll('_', ' ')}</Txt>
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{when(e.created_at)} · {e.actor}{e.device ? ` · ${e.device}` : ''}</Txt>
        </Card>
      ))}
    </View>
  );
}

export default function AdminZatca() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const params = useLocalSearchParams();
  const [tab, setTab] = useState(['overview', 'details', 'golive', 'invoices', 'companies', 'activity'].includes(params.tab) ? params.tab : 'overview');
  const { data: s, loading, error, refetch, setData, pull, refreshing } = useApi(() => api.status(), [], { poll: 30000 });
  if (loading && !s) return <Screen><Loading /></Screen>;
  if (!s) return <Screen><Empty icon="error" title={tl('Could not load ZATCA settings.')} text={error ? errorMessage(error) : ''} action={<Button title={tl('Try again')} onPress={refetch} />} /></Screen>;
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Every paid sale becomes a signed simplified tax invoice with a QR code and is reported to ZATCA automatically. Refunds get a credit note. Locker top-ups are invoiced when the credit is spent.')}</Txt>
      {s.test_mode ? <Notice tone="info" icon="science">{tl('TEST MODE — {0}.', { 0: s.environment_label })} {tl('Invoices are signed and checked by ZATCA but are not legal tax invoices. Receipts print “TEST”.')}</Notice> : null}
      {!s.encryption_key_set ? <Notice tone="bad" icon="key-off">{tl('ZATCA_ENCRYPTION_KEY is not set on the server, so the device’s key can’t be stored. Add it in Vercel → Settings → Environment Variables and redeploy.')}</Notice> : null}
      {s.summary?.late > 0 ? <Notice tone="bad" icon="schedule">{tl('{0} invoices were not sent to ZATCA within 12 hours. ZATCA expects them within 24 hours.', { 0: s.summary.late })}</Notice> : null}
      {s.device?.certificate_expiring ? <Notice tone="warn" icon="event-busy">{tl('The device certificate expires in {0} days. Go live again with a new OTP before then.', { 0: s.device.certificate_days_left })}</Notice> : null}
      <Chips value={tab} onChange={setTab} options={[
        { value: 'overview', label: tl('Overview'), icon: 'dashboard' }, { value: 'details', label: tl('Business details'), icon: 'storefront' },
        { value: 'golive', label: tl('Go live'), icon: 'rocket-launch' }, { value: 'invoices', label: tl('Invoices'), icon: 'receipt_long', count: (s.summary?.rejected || 0) + (s.summary?.late || 0) || undefined },
        { value: 'companies', label: tl('Companies'), icon: 'domain' }, { value: 'activity', label: tl('Activity'), icon: 'history' }]} />
      {tab === 'overview' ? <Overview s={s} isAdmin={isAdmin} setData={setData} refetch={refetch} go={setTab} /> : null}
      {tab === 'details' ? <Box title={tl('Business details')} icon="storefront"><Txt color={C.onSurfaceVariant} style={{ fontSize: 12, marginBottom: 6 }}>{tl('Printed on every tax invoice and sent to ZATCA. They must match the business’s VAT registration.')}</Txt><DetailsForm s={s} isAdmin={isAdmin} onSaved={setData} /><ReceiptLogo s={s} isAdmin={isAdmin} onSaved={setData} /></Box> : null}
      {tab === 'golive' ? <GoLive s={s} isAdmin={isAdmin} setData={setData} /> : null}
      {tab === 'invoices' ? <Invoices isAdmin={isAdmin} onChanged={refetch} /> : null}
      {tab === 'companies' ? <Companies isAdmin={isAdmin} b2b={s.b2b} /> : null}
      {tab === 'activity' ? <Activity /> : null}
    </Screen>
  );
}
