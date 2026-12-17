// Add a walk-in (admin console and front desk): details, a photo taken with the phone camera (the
// entrance compares faces with it), plan + facility add-ons, payment taken at the desk.
import { useState } from 'react';
import { Image, View } from 'react-native';
import { useRouter } from 'expo-router';
import api from '../../services/api';
import { adminService } from '../../services/adminService';
import { useApi, useDebounced } from '../../hooks/useApi';
import { pickImage } from '../../lib/files';
import { errorMessage, fieldErrors } from '../../utils/apiError';
import { formatSAR } from '../../utils/money';
import { isAr, tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Chips, Select, Field, Check, Notice, Section, Label, Icon, ErrorBox, C, S, R } from '../../ui';
import { PhoneField } from './FormKit';
import { toast, confirm } from '../../ui/feedback';

const EMPTY = { full_name: '', email: '', phone: '', iqama_number: '', age: '', gender: '', address: '', plan: '', duration_months: 1, facilities: [], payment: 'cash', payment_reference: '', language: isAr ? 'ar' : 'en' };
export function facilityName(x) {
  const t = x?.data?.title;
  const text = typeof t === 'string' ? t : (isAr ? t?.ar || t?.en : t?.en || t?.ar);
  return text || (isAr && x.name_ar) || x.name || tl('Facility');
}

export default function WalkInScreen({ gate = '/admin/member-lookup' }) {
  const router = useRouter();
  const [f, setF] = useState(EMPTY);
  const [photo, setPhoto] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const { data: plans } = useApi(() => api.get('/public/plans/').then((r) => r.data), [], { showError: false });
  const { data: facilities } = useApi(() => api.get('/public/collections/facilities/').then((r) => r.data), [], { showError: false });
  const bookable = (Array.isArray(facilities) ? facilities : facilities?.results || []).filter((x) => x.bookable);
  const pick = useDebounced(`${f.plan}|${f.duration_months}|${f.facilities.join(',')}`, 300);
  const { data: quote } = useApi(() => {
    const [plan, months, fac] = pick.split('|');
    return plan ? adminService.walkInQuote({ plan, duration_months: months, facilities: fac }) : Promise.resolve(null);
  }, [pick], { showError: false });
  const toggle = (id) => setF((p) => ({ ...p, facilities: p.facilities.includes(id) ? p.facilities.filter((x) => x !== id) : [...p.facilities, id] }));
  const takePhoto = async (camera) => {
    try { const file = await pickImage({ camera, aspect: [3, 4] }); if (file) { setPhoto(file); setErrors((x) => ({ ...x, photo: undefined })); } } catch { toast.error(tl('The camera isn’t available. Choose a photo file instead.')); }
  };
  const submit = async () => {
    if (!photo) { setErrors({ photo: tl('Take their photo — the entrance checks faces against it.') }); return; }
    if (!(await confirm({ title: tl('Payment received — add member'), message: tl('Take {0} by {1} and add {2} as a member?', { 0: formatSAR(quote?.total || 0), 1: f.payment === 'cash' ? tl('cash') : tl('card terminal'), 2: f.full_name || '—' }) }))) return;
    setBusy(true); setErrors({});
    const form = new FormData();
    Object.entries(f).forEach(([k, v]) => form.append(k, Array.isArray(v) ? v.join(',') : String(v)));
    form.append('photo', photo);
    try { const res = await adminService.walkIn(form); toast.success(tl(res.detail)); setDone(res); setF(EMPTY); setPhoto(null); } catch (e) {
      setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Could not add the member')));
    } finally { setBusy(false); }
  };
  const err = (k) => (errors[k] ? tl(errors[k]) : undefined);
  return (
    <Screen>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.md }}>{tl('For someone signing up at the desk. They’re a member as soon as you save — no admin approval — and their login comes by email.')}</Txt>
      {done ? (
        <Card accent="good" style={{ gap: 6, marginBottom: S.md }}>
          <Row><Icon name="check-circle" color={C.success} /><Txt v="titleMd" style={{ flex: 1 }}>{done.user?.full_name} · {done.membership?.pass_id}</Txt></Row>
          <Txt color={C.onSurfaceVariant}>{tl('{0} paid by {1}. Their ID is checked, so they can go straight in.', { 0: formatSAR(done.amount), 1: tl(done.payment) })}</Txt>
          <Row><Button small title={tl('Check them in')} onPress={() => router.push(`${gate}?iqama=${done.membership?.iqama_number || ''}`)} /><Button small variant="ghost" title={tl('Add another')} onPress={() => setDone(null)} /></Row>
        </Card>
      ) : null}
      <Section title={tl('Their details')}>
        <Field label={tl('Full name')} value={f.full_name} onChangeText={set('full_name')} maxLength={150} error={err('full_name')} />
        <Field label={tl('Iqama number')} value={f.iqama_number} onChangeText={(v) => set('iqama_number')(v.replace(/\D/g, '').slice(0, 10))} keyboardType="number-pad" placeholder="2XXXXXXXXX" error={err('iqama_number')} />
        <Field label={tl('Email')} value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" error={err('email')} />
        <PhoneField label={tl('Mobile')} value={f.phone} onChange={set('phone')} error={err('phone')} />
        <Row center={false}>
          <Field style={{ flex: 1 }} label={tl('Age')} value={f.age} onChangeText={set('age')} keyboardType="number-pad" error={err('age')} />
          <Select style={{ flex: 1 }} label={tl('Gender')} value={f.gender} onChange={set('gender')} placeholder={tl('Choose…')} error={err('gender')} options={[{ value: 'female', label: tl('Female') }, { value: 'male', label: tl('Male') }]} />
        </Row>
        <Field label={tl('Address')} value={f.address} onChangeText={set('address')} error={err('address')} />
        <Select label={tl('Emails in')} value={f.language} onChange={set('language')} options={[{ value: 'en', label: 'English' }, { value: 'ar', label: 'العربية' }]} />
      </Section>
      <Section title={tl('Photo')}>
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 12, marginBottom: 6 }}>{tl('Face the camera, no hat or sunglasses. The entrance compares their face with this photo.')}</Txt>
        <View style={{ width: 150, height: 200, borderRadius: R.xl, backgroundColor: C.surfaceHigh, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
          {photo ? <Image source={{ uri: photo.uri }} style={{ width: '100%', height: '100%' }} /> : <Icon name="photo-camera" size={40} color={C.outline} />}
        </View>
        <Row><Button small icon="photo-camera" title={photo ? tl('Retake') : tl('Open camera')} onPress={() => takePhoto(true)} /><Button small variant="secondary" icon="photo-library" title={tl('Choose file')} onPress={() => takePhoto(false)} /></Row>
        {errors.photo ? <Txt color={C.error} style={{ fontSize: 12 }}>{tl(errors.photo)}</Txt> : null}
      </Section>
      <Section title={tl('Plan')}>
        <Select label={tl('Plan')} value={f.plan} onChange={set('plan')} placeholder={tl('Choose a plan…')} error={err('plan')}
          options={(Array.isArray(plans) ? plans : plans?.results || []).map((p) => ({ value: p.id, label: `${(isAr && p.display_name_ar) || p.display_name} · ${formatSAR(p.price_monthly)}${tl('/mo')}` }))} />
        <Label style={{ marginBottom: 6 }}>{tl('Length')}</Label>
        <Chips value={Number(f.duration_months)} onChange={set('duration_months')} options={[1, 3, 6, 12].map((m) => ({ value: m, label: tl('{0} months', { 0: m }) }))} />
        {bookable.length ? (
          <View>
            <Label>{tl('Facility add-ons (optional)')}</Label>
            {bookable.map((x) => <Check key={x.id} label={`${facilityName(x)} · ${formatSAR(x.monthly_price)}${tl('/mo')}`} value={f.facilities.includes(x.id)} onChange={() => toggle(x.id)} />)}
            {errors.facilities ? <Txt color={C.error}>{tl(errors.facilities)}</Txt> : null}
          </View>
        ) : null}
      </Section>
      <Section title={tl('Payment at the desk')}>
        <Card style={{ gap: 4, marginBottom: S.sm }}>
          <Row style={{ justifyContent: 'space-between' }}><Txt>{tl('Plan')}</Txt><Txt>{quote ? formatSAR(quote.plan) : '—'}</Txt></Row>
          {(quote?.facilities || []).map((l) => <Row key={l.id} style={{ justifyContent: 'space-between' }}><Txt>{l.name}</Txt><Txt>{formatSAR(l.amount)}</Txt></Row>)}
          <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd">{tl('Total')}</Txt><Txt v="titleLg" color={C.primary}>{quote ? formatSAR(quote.total) : '—'}</Txt></Row>
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('VAT included. A receipt and tax invoice are emailed to them.')}</Txt>
        </Card>
        <Chips value={f.payment} onChange={set('payment')} options={[{ value: 'cash', label: tl('Cash'), icon: 'payments' }, { value: 'card_terminal', label: tl('Card terminal'), icon: 'credit_card' }]} />
        {errors.payment ? <Txt color={C.error}>{tl(errors.payment)}</Txt> : null}
        {f.payment === 'card_terminal' ? <Field label={tl('Terminal slip number (optional)')} value={f.payment_reference} onChangeText={set('payment_reference')} maxLength={60} error={err('payment_reference')} /> : null}
        {errors.detail ? <ErrorBox message={tl(errors.detail)} /> : null}
        <Button full icon="how_to_reg" title={busy ? tl('Saving…') : tl('Payment received — add member')} loading={busy} disabled={!quote} onPress={submit} />
      </Section>
    </Screen>
  );
}
