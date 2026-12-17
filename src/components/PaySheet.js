// src/components/PaySheet.js — one sheet for every member payment (classes, sessions, shop,
// renewals). The server prices the request; the member pays on Moyasar's own form (card: mada,
// Visa, Mastercard, or STC Pay) inside a secure web view, so card details go straight to Moyasar.
// After 3-D Secure the web view is sent to the callback address: the app catches it and asks the
// backend to verify the payment (the backend re-checks with Moyasar).
import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { paymentsService } from '../services/paymentsService';
import { zatcaService } from '../services/zatcaService';
import { errorMessage, fieldErrors } from '../utils/apiError';
import { formatSAR } from '../utils/money';
import { tl, lang } from '../i18n';
import { PORTAL_SITE } from '../config';
import { LOCKER_CREDIT_ENABLED } from '../config/features';
import { Sheet, Txt, Button, Card, Check, Field, Icon, Loading, ErrorBox, Row, LinkText, C, S } from '../ui';

const CALLBACK = `${PORTAL_SITE}/dashboard/payments/callback`;
const MOYASAR = 'https://cdn.jsdelivr.net/npm/moyasar-payment-form@2.3.0/dist';

const formHtml = (p) => `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="${MOYASAR}/moyasar.css">
<style>body{margin:0;padding:14px;background:#fff;font-family:sans-serif}</style>
</head><body><div class="mysr-form"></div>
<script src="${MOYASAR}/moyasar.umd.min.js"></script>
<script>
  function send(m){ window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
  try {
    Moyasar.init({
      element: '.mysr-form',
      amount: ${Number(p.amount)},
      currency: ${JSON.stringify(p.currency || 'SAR')},
      description: ${JSON.stringify(p.description || '')},
      publishable_api_key: ${JSON.stringify(p.publishable_key)},
      callback_url: ${JSON.stringify(CALLBACK)},
      methods: ['creditcard', 'stcpay'],
      supported_networks: ['visa', 'mastercard', 'mada'],
      metadata: ${JSON.stringify(p.metadata || {})},
      language: ${JSON.stringify(lang)},
      on_completed: async function (payment) { send({ type: 'created', id: payment.id }); await new Promise(function (r) { setTimeout(r, 600); }); }
    });
    send({ type: 'ready' });
  } catch (e) { send({ type: 'error', message: String(e && e.message || e) }); }
</script></body></html>`;

function CompanyPicker({ info, setInfo, want, onWant, value, onChange }) {
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const list = info.companies || [];
  const FIELDS = [
    ['name', tl('Company legal name'), true], ['vat_number', tl('VAT number (15 digits)'), true], ['crn', tl('CR number (optional)')],
    ['street', tl('Street'), true], ['building_number', tl('Building number (4 digits)'), true], ['additional_number', tl('Additional number (optional)')],
    ['district', tl('District'), true], ['city', tl('City'), true], ['postal_code', tl('Postal code (5 digits)'), true],
  ];
  const NUM = ['vat_number', 'crn', 'building_number', 'additional_number', 'postal_code'];
  const save = async () => {
    setBusy(true); setErrors({});
    try {
      const c = await zatcaService.addMyCompany(form);
      setInfo((s) => ({ ...s, companies: [...(s.companies || []), c] }));
      onChange(c.id); setAdding(false); setForm({});
    } catch (err) { const fe = fieldErrors(err); setErrors(Object.keys(fe).length ? fe : { _: errorMessage(err) }); } finally { setBusy(false); }
  };
  return (
    <Card style={{ marginBottom: S.sm }}>
      <Check label={tl('I need a tax invoice for my company')} value={want} onChange={(v) => { onWant(v); if (v && !list.length) setAdding(true); }} />
      {want && !adding ? (
        <View style={{ gap: 6, marginTop: 6 }}>
          {list.map((c) => (
            <Card key={c.id} onPress={() => onChange(c.id)} accent={value === c.id ? 'brand' : undefined} style={{ padding: 10 }}>
              <Row><Icon name={value === c.id ? 'radio-button-checked' : 'radio-button-unchecked'} color={C.primary} />
                <View style={{ flex: 1 }}><Txt v="titleMd">{c.name}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('VAT')} {c.vat_number} · {c.city}</Txt></View></Row>
            </Card>
          ))}
          <LinkText onPress={() => setAdding(true)}>{tl('+ Add another company')}</LinkText>
        </View>
      ) : null}
      {want && adding ? (
        <View style={{ marginTop: 6 }}>
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 12, marginBottom: 6 }}>{tl('As registered for VAT — these details are printed on the tax invoice and sent to ZATCA.')}</Txt>
          {FIELDS.map(([f, label, req]) => (
            <Field key={f} label={`${label}${req ? ' *' : ''}`} value={form[f]} onChangeText={(v) => setForm({ ...form, [f]: v })} error={errors[f]} keyboardType={NUM.includes(f) ? 'number-pad' : 'default'} />
          ))}
          {errors._ ? <ErrorBox message={errors._} /> : null}
          <Row><Button title={busy ? tl('Saving…') : tl('Save company')} loading={busy} onPress={save} small />
            {list.length ? <Button title={tl('Cancel')} variant="ghost" small onPress={() => setAdding(false)} /> : null}</Row>
        </View>
      ) : null}
    </Card>
  );
}

/**
 * request: checkout body ({ purpose: 'class_pass', class_id, kind… }); null = closed.
 * onPaid(intent) after a confirmed payment; onClose always.
 */
export default function PaySheet({ request, title, allowCredit: creditAsked = false, onPaid, onClose }) {
  const allowCredit = creditAsked && LOCKER_CREDIT_ENABLED;
  const open = !!request;
  const [step, setStep] = useState('working');   // choose | card | verifying | done | failed
  const [intent, setIntent] = useState(null);
  const [error, setError] = useState('');
  const [credit, setCredit] = useState(null);
  const [b2b, setB2b] = useState({ b2b: false, companies: [] });
  const [wantCompany, setWantCompany] = useState(false);
  const [companyId, setCompanyId] = useState(null);
  const [result, setResult] = useState(null);
  const paymentId = useRef(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  useEffect(() => {
    if (!open) return;
    (async () => {
      setStep('working'); setIntent(null); setError(''); setWantCompany(false); setCompanyId(null); setResult(null); paymentId.current = null;
      const [c, info] = await Promise.all([
        allowCredit ? paymentsService.lockerCredit().catch(() => null) : null,
        zatcaService.myCompanies().catch(() => ({ b2b: false, companies: [] })),
      ]);
      setCredit(c ? Number(c.balance) : null);
      setB2b(info || { b2b: false, companies: [] });
      if (allowCredit || info?.b2b) { setStep('choose'); return; }
      startCard();
    })();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const body = (extra = {}) => ({ ...request, ...(wantCompany && companyId ? { business_customer_id: companyId } : {}), ...extra });

  async function startCard() {
    setStep('working'); setError('');
    try { setIntent(await paymentsService.checkout(body())); setStep('card'); } catch (err) {
      setError(errorMessage(err, tl('Could not start the payment.'))); setStep('choose');
    }
  }

  async function payWithCredit() {
    setStep('working'); setError('');
    try { const data = await paymentsService.checkout(body({ method: 'locker_credit' })); setIntent(data); setResult(data); setStep('done'); onPaid?.(data); } catch (err) {
      setError(errorMessage(err, tl('Payment failed.'))); setStep('choose');
    }
  }

  async function verify(id) {
    setStep('verifying');
    for (let n = 0; n < 6; n += 1) {
      try {
        const data = await paymentsService.verifyPayment(id);
        if (!alive.current) return;
        if (['paid', 'failed', 'review'].includes(data.status)) {
          setResult(data);
          if (data.status === 'failed') { setError(data.failure_reason || tl('The payment was declined. You have not been charged.')); setStep('failed'); return; }
          setStep('done');
          onPaid?.(data);
          return;
        }
      } catch (err) { setError(errorMessage(err, tl('Could not verify the payment.'))); }
      await new Promise((r) => setTimeout(r, 3000));
    }
    setResult({ status: 'pending' });
    setStep('done');
  }

  const onMessage = async (e) => {
    let m = {};
    try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
    if (m.type === 'created' && m.id && intent) {
      paymentId.current = m.id;
      paymentsService.attachPayment(intent.id, m.id).catch(() => {});
    }
    if (m.type === 'error') setError(m.message);
  };

  const onNav = (req) => {
    if (req.url.startsWith(CALLBACK)) {
      const id = (req.url.match(/[?&]id=([^&#]+)/) || [])[1] || paymentId.current;
      if (id) verify(decodeURIComponent(id)); else { setError(tl('No payment reference was returned.')); setStep('failed'); }
      return false;
    }
    return true;
  };

  const amount = intent ? Number(intent.amount) : null;
  const working = step === 'working' || step === 'verifying';
  const heading = result?.status === 'paid' ? tl('Payment complete') : result?.status === 'pending' ? tl('Payment processing') : tl('Payment received — our team will follow up');

  return (
    <Sheet visible={open} onClose={() => { if (!working) onClose?.(); }} title={title} full={step === 'card'}>
      <Row style={{ justifyContent: 'space-between', marginBottom: S.sm }}>
        <Txt v="labelMd" color={C.primary} upper>{tl('Secure payment')}</Txt>
        {amount !== null ? <Txt v="headlineMd" color={C.primary}>{formatSAR(amount)}</Txt> : null}
      </Row>
      {error && step !== 'failed' ? <ErrorBox message={error} /> : null}

      {step === 'choose' ? (
        <View style={{ gap: S.sm }}>
          {b2b.b2b ? <CompanyPicker info={b2b} setInfo={setB2b} want={wantCompany} onWant={setWantCompany} value={companyId} onChange={setCompanyId} /> : null}
          <Button icon="credit_card" title={tl('Card (mada / Visa / Mastercard) or STC Pay')} onPress={startCard} disabled={wantCompany && !companyId} full />
          {allowCredit ? <Button icon="account_balance_wallet" variant="secondary" full disabled={credit === null || (wantCompany && !companyId)} onPress={payWithCredit}
            title={`${tl('Locker credit')}${credit !== null ? tl(' (balance {0})', { 0: formatSAR(credit) }) : ''}`} /> : null}
        </View>
      ) : null}

      {step === 'working' ? <Loading label={tl('Preparing payment…')} /> : null}
      {step === 'verifying' ? <Loading label={tl('Checking your payment with Moyasar. Please don’t close this page.')} /> : null}

      {step === 'card' && intent?.payment ? (
        Platform.OS === 'web' ? <Txt color={C.onSurfaceVariant}>{tl('Card payments open in the phone app.')}</Txt> : (
          <View style={{ height: 560, borderRadius: 12, overflow: 'hidden', backgroundColor: '#fff' }}>
            <WebView originWhitelist={['*']} source={{ html: formHtml(intent.payment), baseUrl: PORTAL_SITE }}
              onMessage={onMessage} onShouldStartLoadWithRequest={onNav} javaScriptEnabled domStorageEnabled
              setSupportMultipleWindows={false} startInLoadingState renderLoading={() => <Loading />} />
          </View>
        )
      ) : null}
      {step === 'card' ? (
        <Row gap={6} style={{ marginTop: S.sm }}><Icon name="lock" size={16} color={C.onSurfaceVariant} />
          <Txt color={C.onSurfaceVariant} style={{ flex: 1, fontSize: 12 }}>{tl('Card details go straight to Moyasar and never reach our servers.')}</Txt></Row>
      ) : null}

      {step === 'done' ? (
        <View style={{ alignItems: 'center', gap: S.sm, paddingVertical: S.lg }}>
          <Icon name={result?.status === 'pending' ? 'schedule' : 'check-circle'} size={56} color={result?.status === 'paid' ? C.success : C.warning} />
          <Txt v="titleLg" style={{ textAlign: 'center' }}>{heading}</Txt>
          {result?.status === 'pending' ? <Txt color={C.onSurfaceVariant} style={{ textAlign: 'center' }}>{tl('We are still confirming your payment. You will get a notification once it is confirmed — no need to pay again.')}</Txt> : null}
          {result?.description ? <Txt color={C.onSurfaceVariant}>{result.description} — {formatSAR(result.amount)}</Txt> : null}
          <Button title={tl('Done')} onPress={onClose} />
        </View>
      ) : null}

      {step === 'failed' ? (
        <View style={{ alignItems: 'center', gap: S.sm, paddingVertical: S.lg }}>
          <Icon name="cancel" size={56} color={C.error} />
          <Txt v="titleLg">{tl('Payment not completed')}</Txt>
          <Txt color={C.onSurfaceVariant} style={{ textAlign: 'center' }}>{error}</Txt>
          <Row><Button title={tl('Try again')} onPress={startCard} /><Button title={tl('Close')} variant="ghost" onPress={onClose} /></Row>
        </View>
      ) : null}
    </Sheet>
  );
}
