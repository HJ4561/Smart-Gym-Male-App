// Coach → Profile & security: the public profile (approved by the gym), photo, phone; 2-step sign-in.
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useApi } from '../../hooks/useApi';
import { coachService } from '../../services/coachService';
import SecuritySettings from '../../components/SecuritySettings';
import { BiField, ImageUpload, PhoneField } from '../../components/admin/FormKit';
import { errorMessage, fieldErrors } from '../../utils/apiError';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Field, Section, Loading, Notice, C, S } from '../../ui';
import { toast } from '../../ui/feedback';

const withPending = (me) => {
  const m = { ...me, ...(me.pending_change || {}) };
  const list = (v, sep) => (Array.isArray(v) ? v.join(sep) : v || '');
  return { ...m, specialties: list(m.specialties, ', '), specialties_ar: list(m.specialties_ar, '، '), years_experience: String(m.years_experience ?? 0) };
};

function ProfileForm({ me, onSaved }) {
  const [f, setF] = useState(() => withPending(me));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const save = async () => {
    setBusy(true); setErrors({});
    try {
      const row = await coachService.updateMe({ first_name: f.first_name, last_name: f.last_name, phone: f.phone || '', title: f.title, title_ar: f.title_ar || '', credentials: f.credentials, credentials_ar: f.credentials_ar || '',
        bio: f.bio, bio_ar: f.bio_ar || '', specialties: f.specialties, specialties_ar: f.specialties_ar || '', years_experience: Number(f.years_experience) || 0 });
      setF(withPending(row)); toast.success(row.detail ? tl(row.detail) : tl('Profile saved'), { duration: row.detail ? 6000 : 3000 }); onSaved();
    } catch (e) { setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Could not save'))); } finally { setBusy(false); }
  };
  const upload = async (file) => {
    try { const row = await coachService.uploadPhoto(file); setF(withPending(row)); toast.success(row.detail ? tl(row.detail) : tl('Photo updated'), { duration: 6000 }); onSaved(); } catch (e) { toast.error(errorMessage(e, tl('Upload failed'))); throw e; }
  };
  return (
    <Section title={tl('Public profile')} action={<Badge label={me.is_verified ? tl('✓ Verified by the gym') : tl('Not verified yet')} tone={me.is_verified ? 'good' : 'neutral'} />}>
      <Card>
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 12, marginBottom: S.sm }}>{tl('Your name, title, credentials, specialties, bio and photo go live once an admin approves them. Your phone and booking switches change straight away.')}</Txt>
        {me.pending_change ? <Notice tone="warn">{tl('A change is waiting for an admin — the form shows it. Members see your current profile until it’s approved.')}</Notice> : null}
        <ImageUpload label={tl('Photo')} square url={f.photo_url} onUpload={upload} />
        <Row center={false}>
          <Field style={{ flex: 1 }} label={tl('First name')} value={f.first_name} onChangeText={set('first_name')} error={errors.first_name} />
          <Field style={{ flex: 1 }} label={tl('Last name')} value={f.last_name} onChangeText={set('last_name')} error={errors.last_name} />
        </Row>
        <PhoneField value={f.phone} onChange={set('phone')} error={errors.phone} />
        <Field label={tl('Years of experience')} value={f.years_experience} onChangeText={set('years_experience')} keyboardType="number-pad" error={errors.years_experience} />
        <BiField label={tl('Title')} form={f} field="title" errors={errors} required maxLength={120} placeholder={tl('e.g. Strength & Conditioning Coach')} onChange={(k, v) => set(k)(v)} />
        <BiField label={tl('Credentials')} form={f} field="credentials" errors={errors} maxLength={200} placeholder="CSCS, NASM-CPT" onChange={(k, v) => set(k)(v)} />
        <BiField label={tl('Specialties (comma separated)')} form={f} field="specialties" errors={errors} placeholder={tl('Strength, Mobility, Fat loss')} onChange={(k, v) => set(k)(v)} />
        <BiField label={tl('About you')} form={f} field="bio" errors={errors} multiline onChange={(k, v) => set(k)(v)} />
        <Button full title={busy ? tl('Saving…') : tl('Save profile')} loading={busy} onPress={save} />
      </Card>
    </Section>
  );
}

export default function CoachProfile() {
  const router = useRouter();
  const { data, refetch, pull, refreshing } = useApi(() => coachService.me(), []);
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('What members see when they choose a coach, and how you sign in.')}</Txt>
      {!data ? <Loading /> : <ProfileForm key={JSON.stringify(data.pending_change)} me={data} onSaved={refetch} />}
      <Section title={tl('Security')}><SecuritySettings onChangePassword={() => router.push('/coach/change-password')} /></Section>
    </Screen>
  );
}
