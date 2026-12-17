// Add / edit a trainer or nutritionist (admin): photo, sign-in to their portal, names, title,
// credentials, specialties, bio (English + Arabic), price, verified / taking clients / visible.
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { errorMessage, fieldErrors } from '../../utils/apiError';
import { tl } from '../../i18n';
import { Sheet, Field, Toggle, Button, Row, Txt, Card, Label, Badge, Notice, LinkText, C, S } from '../../ui';
import { toast, confirm } from '../../ui/feedback';
import { BiField, ImageUpload, PhoneField } from './FormKit';

function PortalAccess({ person, api, onSaved, kind }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const give = async (withPassword) => {
    setBusy(true); setError('');
    try { toast.success((await api.portalAccess(person.id, withPassword ? { password } : {})).detail, { duration: 7000 }); setPassword(''); onSaved(); } catch (e) {
      const fe = fieldErrors(e); if (fe.password) setError(fe.password); else toast.error(errorMessage(e, tl('Could not give access')));
    } finally { setBusy(false); }
  };
  return (
    <Card style={{ gap: 6, marginBottom: S.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>{kind === 'trainer' ? tl('Coach portal') : tl('Nutrition portal')}</Label>
        <Badge label={person.can_sign_in ? (person.last_login ? tl('Signed in before') : tl('Invited')) : tl('No access yet')} tone={person.can_sign_in ? 'good' : 'neutral'} />
      </Row>
      {kind === 'trainer' ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Coaches manage their own hours, sessions, courses and machine videos at /coach. They set their own password and 2-step verification at first sign-in.')}</Txt> : null}
      <Button small loading={busy} title={person.can_sign_in ? tl('Email a new temporary password') : tl('Email sign-in details')} onPress={() => give(false)} />
      <Field value={password} onChangeText={(v) => { setPassword(v); setError(''); }} placeholder={tl('…or type a starting password')} error={error}
        right={<Button small variant="secondary" title={tl('Set')} disabled={busy || password.length < 8} onPress={() => give(true)} style={{ marginEnd: 6 }} />} />
    </Card>
  );
}

export default function PersonEditor({ person, kind = 'trainer', api, onClose, onSaved }) {
  const router = useRouter();
  const isTrainer = kind === 'trainer';
  const noun = isTrainer ? tl('trainer') : tl('nutritionist');
  const [f, setF] = useState(() => ({ ...person, specialties: (person.specialties || []).join(', '), specialties_ar: (person.specialties_ar || []).join('، '), years_experience: String(person.years_experience ?? 0), hourly_rate: String(person.hourly_rate ?? '') }));
  const [created, setCreated] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const setKV = (k, v) => setF((p) => ({ ...p, [k]: v }));

  const save = async () => {
    setBusy(true); setErrors({});
    const body = {
      first_name: f.first_name, last_name: f.last_name, phone: f.phone || '', title: f.title, title_ar: f.title_ar || '',
      credentials: f.credentials, credentials_ar: f.credentials_ar || '', bio: f.bio, bio_ar: f.bio_ar || '',
      specialties: f.specialties, specialties_ar: f.specialties_ar || '', years_experience: Number(f.years_experience) || 0,
      hourly_rate: f.hourly_rate || 0, is_verified: f.is_verified, is_accepting_clients: f.is_accepting_clients, is_active: f.is_active,
      ...(isTrainer ? { offers_1on1: f.offers_1on1 } : {}),
    };
    try {
      const row = f.id ? await api.update(f.id, body) : await api.create({ ...body, email: f.email });
      toast.success(f.id ? tl('Saved') : tl('{0} added — you can add a photo now', { 0: row.user_name }));
      onSaved();
      if (f.id) onClose();
      else { setCreated(true); setF({ ...row, specialties: (row.specialties || []).join(', '), specialties_ar: (row.specialties_ar || []).join('، '), years_experience: String(row.years_experience ?? 0), hourly_rate: String(row.hourly_rate ?? '') }); }
    } catch (e) { setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Could not save the {0}', { 0: noun }))); } finally { setBusy(false); }
  };
  const upload = async (file) => {
    try { const row = await api.upload(f.id, file); setF((p) => ({ ...p, photo_url: row.photo_url })); toast.success(tl('Photo updated')); onSaved(); } catch (e) { toast.error(errorMessage(e, tl('Upload failed'))); throw e; }
  };
  const remove = async () => {
    if (!(await confirm({ title: tl('Delete'), message: tl('Delete {0}? This can’t be undone.', { 0: f.user_name }), destructive: true, confirmText: tl('Delete') }))) return;
    setBusy(true);
    try { await api.remove(f.id); toast.success(tl('{0} deleted', { 0: f.user_name })); onSaved(); onClose(); } catch (e) { toast.error(errorMessage(e, tl('Could not delete')), { duration: 7000 }); } finally { setBusy(false); }
  };

  return (
    <Sheet visible full title={f.id ? f.user_name : tl('Add {0}', { 0: noun })} onClose={onClose}
      footer={<Row>
        {f.id && api.remove ? <Button variant="danger" title={tl('Delete')} disabled={busy} onPress={remove} /> : null}
        <Button style={{ flex: 1 }} variant="ghost" title={created ? tl('Done') : tl('Cancel')} onPress={onClose} />
        <Button style={{ flex: 1 }} title={busy ? tl('Saving…') : tl('Save')} loading={busy} onPress={save} />
      </Row>}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{f.id ? f.user_email : tl('They appear in the member portal once saved (unless hidden).')}</Txt>
      {f.id ? <ImageUpload label={tl('Photo')} square url={f.photo_url} onUpload={upload} /> : <Notice>{tl('You can add a photo after saving.')}</Notice>}
      {f.id && api.portalAccess ? <PortalAccess person={f} api={api} onSaved={onSaved} kind={kind} /> : null}
      {!f.id ? <Field label={tl('Email')} value={f.email} onChangeText={set('email')} error={errors.email} keyboardType="email-address" autoCapitalize="none" placeholder={tl('coach@example.com')}
        hint={tl('If this email already has an account, it becomes the {0}’s.', { 0: noun })} /> : null}
      <Row center={false}>
        <Field style={{ flex: 1 }} label={tl('First name')} value={f.first_name} onChangeText={set('first_name')} error={errors.first_name} />
        <Field style={{ flex: 1 }} label={tl('Last name')} value={f.last_name} onChangeText={set('last_name')} error={errors.last_name} />
      </Row>
      <BiField label={tl('Title')} form={f} field="title" onChange={setKV} errors={errors} required maxLength={120} placeholder={tl('Strength & conditioning coach')} />
      <PhoneField value={f.phone || ''} onChange={set('phone')} error={errors.phone} />
      <BiField label={tl('Credentials')} form={f} field="credentials" onChange={setKV} errors={errors} maxLength={200} placeholder={tl('NASM-CPT, CSCS')} />
      <Field label={tl('Years of experience')} value={f.years_experience} onChangeText={set('years_experience')} keyboardType="number-pad" error={errors.years_experience} />
      <BiField label={tl('Specialties (comma separated)')} form={f} field="specialties" onChange={setKV} errors={errors} placeholder={tl('Powerlifting, Mobility, Weight loss')} />
      <BiField label={tl('Bio')} form={f} field="bio" onChange={setKV} errors={errors} multiline />
      <Field label={isTrainer ? tl('1:1 session price per hour (SAR)') : tl('Consultation price per hour (SAR)')} value={f.hourly_rate} onChangeText={set('hourly_rate')} keyboardType="decimal-pad" error={errors.hourly_rate} />
      <Toggle label={tl('Verified')} hint={tl('Shows a verified badge to members.')} value={f.is_verified} onChange={set('is_verified')} />
      {isTrainer ? <Toggle label={tl('Offers 1:1 sessions')} value={f.offers_1on1} onChange={set('offers_1on1')} /> : null}
      <Toggle label={tl('Taking new clients')} hint={isTrainer ? tl('When off, members can’t book new sessions.') : tl('When off, members can’t request a plan.')} value={f.is_accepting_clients} onChange={set('is_accepting_clients')} />
      <Toggle label={tl('Visible to members')} hint={tl('Hidden {0}s keep their history but disappear from the member portal.', { 0: noun })} value={f.is_active} onChange={set('is_active')} />
      {f.id && isTrainer ? <View style={{ marginTop: S.sm }}><LinkText onPress={() => { onClose(); router.push('/admin/trainer-hours'); }}>{tl('Set weekly booking hours →')}</LinkText></View> : null}
    </Sheet>
  );
}
