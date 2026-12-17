// Nutrition portal → Profile & security: taking new clients (straight away), the public profile
// (sent for admin approval), photo, 2-step sign-in, language and sign out.
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useApi } from '../../../hooks/useApi';
import { nutritionistService as api } from '../../../services/nutritionistService';
import { useAuth } from '../../../context/auth';
import SecuritySettings from '../../../components/SecuritySettings';
import LangToggle from '../../../components/LangToggle';
import { ImageUpload } from '../../../components/admin/FormKit';
import { errorMessage, fieldErrors } from '../../../utils/apiError';
import { formatSAR } from '../../../utils/money';
import { isAr, tl } from '../../../i18n';
import { Screen, Card, Txt, Row, Button, Field, Toggle, Section, Loading, Notice, Icon, C, S } from '../../../ui';
import { toast, confirm } from '../../../ui/feedback';

function ProfileForm({ profile, onSaved }) {
  const start = { ...profile, ...(profile.pending_change || {}) };
  const [f, setF] = useState(() => ({ ...start, specialties: (start.specialties || []).join(', '), specialties_ar: (start.specialties_ar || []).join('، '), years_experience: String(start.years_experience ?? ''), hourly_rate: String(start.hourly_rate ?? '') }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const save = async () => {
    setBusy(true); setErrors({});
    try {
      const res = await api.updateMe({ title: f.title, title_ar: f.title_ar || '', credentials: f.credentials || '', credentials_ar: f.credentials_ar || '', bio: f.bio || '', bio_ar: f.bio_ar || '',
        specialties: f.specialties, specialties_ar: f.specialties_ar, years_experience: f.years_experience, hourly_rate: f.hourly_rate });
      toast.success(res.detail ? tl(res.detail) : tl('Nothing changed'), { duration: 6000 }); onSaved();
    } catch (e) { setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Could not save'))); } finally { setBusy(false); }
  };
  const accepting = async (on) => { try { await api.updateMe({ is_accepting_clients: on }); toast.success(on ? tl('Taking new clients') : tl('Not taking new clients')); onSaved(); } catch (e) { toast.error(errorMessage(e)); } };
  const upload = async (file) => { try { const res = await api.uploadPhoto(file); toast.success(tl(res.detail)); onSaved(); } catch (e) { toast.error(errorMessage(e, tl('Upload failed'))); throw e; } };
  return (
    <Card style={{ marginBottom: S.md }}>
      {profile.pending_change ? <Notice tone="warn">{tl('A change is waiting for an admin — the form shows it. Members see your current profile until it’s approved.')}</Notice> : null}
      <Toggle label={tl('Taking new clients (changes straight away)')} value={!!profile.is_accepting_clients} onChange={accepting} />
      <ImageUpload label={tl('Photo')} square url={start.photo_url} onUpload={upload} />
      <Field label={tl('Title')} value={f.title || ''} onChangeText={set('title')} maxLength={120} error={errors.title} />
      <Field label={tl('Title (Arabic)')} value={f.title_ar || ''} onChangeText={set('title_ar')} maxLength={120} error={errors.title_ar} inputStyle={{ textAlign: 'right' }} />
      <Field label={tl('Credentials')} value={f.credentials || ''} onChangeText={set('credentials')} placeholder="RD, CSSD" error={errors.credentials} />
      <Row center={false}>
        <Field style={{ flex: 1 }} label={tl('Years of experience')} value={f.years_experience} onChangeText={set('years_experience')} keyboardType="number-pad" error={errors.years_experience} />
        <Field style={{ flex: 1 }} label={tl('Consultation fee (SAR)')} value={f.hourly_rate} onChangeText={set('hourly_rate')} keyboardType="decimal-pad" error={errors.hourly_rate} />
      </Row>
      <Field label={tl('Specialties (comma-separated)')} value={f.specialties} onChangeText={set('specialties')} error={errors.specialties} />
      <Field label={tl('About you')} value={f.bio || ''} onChangeText={set('bio')} multiline error={errors.bio} />
      <Field label={tl('About you (Arabic)')} value={f.bio_ar || ''} onChangeText={set('bio_ar')} multiline error={errors.bio_ar} inputStyle={{ textAlign: 'right' }} />
      <Button full title={busy ? tl('Sending…') : tl('Send for approval')} loading={busy} onPress={save} />
      <Txt color={C.onSurfaceVariant} style={{ fontSize: 11, marginTop: 6 }}>{tl('Live now: {0} · {1}', { 0: (isAr && profile.title_ar) || profile.title, 1: formatSAR(profile.hourly_rate) })}</Txt>
    </Card>
  );
}

export default function NutritionProfile() {
  const router = useRouter();
  const { logout } = useAuth();
  const { data, refetch, pull, refreshing } = useApi(() => api.me(), []);
  const signOut = async () => {
    if (!(await confirm({ title: tl('Sign out'), message: tl('Sign out of Smart Gym on this phone?'), confirmText: tl('Sign out'), destructive: true }))) return;
    await logout(); router.replace('/login');
  };
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('What members read when they choose a nutritionist. Changes go live once an admin approves them.')}</Txt>
      {!data ? <Loading /> : <ProfileForm key={JSON.stringify(data.profile?.pending_change)} profile={data.profile} onSaved={refetch} />}
      <Section title={tl('Security')}><SecuritySettings onChangePassword={() => router.push('/nutrition/change-password')} /></Section>
      <Card style={{ marginBottom: S.md }}><Row style={{ justifyContent: 'space-between' }}><Row gap={10}><Icon name="translate" color={C.primary} /><Txt v="titleMd">{tl('Language')}</Txt></Row><LangToggle /></Row></Card>
      <Card onPress={signOut}><Row gap={10}><Icon name="logout" color={C.error} /><Txt v="titleMd" color={C.error}>{tl('Sign out')}</Txt></Row></Card>
    </Screen>
  );
}
