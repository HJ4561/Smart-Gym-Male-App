// Member → Profile: photo (camera or gallery), membership, stats, latest DEXA body scan, personal
// records, the digital entry pass (QR refreshed every minute), download my data, security.
import { useCallback, useEffect, useState } from 'react';
import { AppState, Modal, Pressable, Share, View } from 'react-native';
import { useRouter } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import { useApi } from '../../hooks/useApi';
import { workoutsService } from '../../services/workoutsService';
import { nutritionService } from '../../services/nutritionService';
import { membersService } from '../../services/membersService';
import { authService } from '../../services/authService';
import { useAuth } from '../../context/auth';
import SecuritySettings from '../../components/SecuritySettings';
import { pickImage } from '../../lib/files';
import { fieldErrors, errorMessage } from '../../utils/apiError';
import { formatDate, formatRemaining, formatDay, formatNumber } from '../../utils/format';
import { getLocalized, tl, locale } from '../../i18n';
import { Screen, Card, Txt, Label, Row, Button, Badge, Section, Empty, Loading, Avatar, Stat, StatGrid, Icon, C, S } from '../../ui';
import { toast, confirm } from '../../ui/feedback';
import { BRAND } from '../../variant';

function AvatarPicker({ user }) {
  const { refreshUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const pick = async (camera) => {
    let file;
    try { file = await pickImage({ camera, aspect: [1, 1] }); } catch { toast.error(tl('Camera permission was denied.')); return; }
    if (!file) return;
    if (file.size && file.size > 4 * 1024 * 1024) { toast.error(tl('Image must be under 4 MB.')); return; }
    setBusy(true);
    try { await authService.uploadAvatar(file); await refreshUser(); toast.success(tl('Profile photo updated')); } catch (err) {
      toast.error(fieldErrors(err).avatar || errorMessage(err, tl('Couldn’t upload the photo. Try again.')));
    } finally { setBusy(false); }
  };
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <Avatar uri={user?.avatar} name={user?.full_name || user?.email} size={96} />
      <Row>
        <Button small variant="secondary" icon="photo-camera" loading={busy} title={tl('Camera')} onPress={() => pick(true)} />
        <Button small variant="secondary" icon="photo-library" disabled={busy} title={user?.avatar ? tl('Change photo') : tl('Add photo')} onPress={() => pick(false)} />
      </Row>
    </View>
  );
}

function DigitalPass({ user, membership }) {
  const [pass, setPass] = useState(null);
  const [error, setError] = useState('');
  const [left, setLeft] = useState(0);
  const [full, setFull] = useState(false);
  const refresh = useCallback(async () => {
    try { const d = await membersService.pass(); setPass(d); setLeft(d.refresh_in || 60); setError(''); } catch (e) {
      setError(e?.response?.status === 404 ? tl('No membership yet.') : tl('Could not load your pass. Check your connection.'));
    }
  }, []);
  useEffect(() => {
    refresh();
    const tick = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') refresh(); });
    return () => { clearInterval(tick); sub.remove(); };
  }, [refresh]);
  useEffect(() => { if (pass && left === 0) refresh(); }, [left]); // eslint-disable-line react-hooks/exhaustive-deps
  const tier = membership?.plan?.display_name || tl('Member');
  const holder = user?.full_name || user?.email || tl('Member');
  const qr = (size) => (pass?.token ? <View style={{ backgroundColor: '#fff', padding: 10, borderRadius: 12 }}><QRCode value={pass.token} size={size} color="#0a0a0a" backgroundColor="#ffffff" /></View> : <View style={{ width: size, height: size, backgroundColor: C.surfaceHigh, borderRadius: 12 }} />);
  return (
    <Card accent="brand" style={{ gap: S.sm, marginBottom: S.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View><Label color={C.primary}>{tl('Entry pass')}</Label><Txt v="headlineMd" upper>{tl('Digital Pass')}</Txt></View>
        <Badge label={pass ? (pass.valid ? tl('Valid for entry') : tl('Not valid for entry')) : '…'} tone={pass?.valid ? 'good' : 'bad'} />
      </Row>
      <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Show this QR at the front desk to check in. It refreshes every minute — screenshots stop working.')}</Txt>
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Txt v="labelMd" color={C.primary}>{tl('Smart Gym')} · {tier}</Txt>
          <Label>{tl('Cardholder')}</Label><Txt v="titleMd">{holder}</Txt>
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Pass')} {pass?.pass_id || '—'}</Txt>
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Expiry:')} {formatDate(membership?.expiry_date)}</Txt>
          {membership?.time_remaining ? <Txt color={membership.time_remaining.expired ? C.error : C.success} style={{ fontSize: 12 }}>{membership.time_remaining.expired ? tl('Expired') : tl('{0} left', { 0: formatRemaining(membership.time_remaining) })}</Txt> : null}
        </View>
        <Pressable onPress={() => pass && setFull(true)}>{qr(112)}</Pressable>
      </Row>
      {pass ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Refreshes in')} {left}s</Txt> : null}
      {error ? <Txt color={C.error}>{error}</Txt> : null}
      <Button icon="fullscreen" title={tl('Show at the desk')} disabled={!pass} onPress={() => setFull(true)} full />
      <Modal visible={full} transparent animationType="fade" onRequestClose={() => setFull(false)}>
        <Pressable onPress={() => setFull(false)} style={{ flex: 1, backgroundColor: C.modalDim, alignItems: 'center', justifyContent: 'center', gap: S.md }}>
          {qr(280)}
          <Txt v="titleLg">{holder}</Txt>
          <Txt color={C.onSurfaceVariant}>{tier} {tl('· refreshes in')} {left}{tl('s · tap to close')}</Txt>
        </Pressable>
      </Modal>
    </Card>
  );
}

export default function Profile() {
  const router = useRouter();
  const { user } = useAuth();
  const { data: prs, loading: prsLoading, pull, refreshing } = useApi(() => workoutsService.prs(), []);
  const { data: dexa } = useApi(() => nutritionService.latestDexa(), [], { showError: false });
  const { data: dexaHistory } = useApi(() => nutritionService.dexaHistory(), [], { showError: false });
  const { data: stats } = useApi(() => workoutsService.stats(), [], { showError: false });
  const { data: membership } = useApi(() => membersService.myMembership(), [], { showError: false });
  const name = user?.full_name || user?.username || tl('Athlete');
  const since = user?.created_at ? new Date(user.created_at).toLocaleDateString(locale, { month: 'long', year: 'numeric' }) : '—';
  const list = Array.isArray(prs) ? prs : [];

  const exportData = () => Share.share({
    title: BRAND,
    message: JSON.stringify({
      exported_at: new Date().toISOString(),
      profile: { name, email: user?.email, phone: user?.phone, member_since: user?.created_at },
      membership, workout_stats: stats, personal_records: prs, body_scans: dexaHistory,
    }, null, 2),
  });

  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Card style={{ alignItems: 'center', gap: 6, marginBottom: S.md }}>
        <AvatarPicker user={user} />
        <Txt v="headlineLg" upper>{name}</Txt>
        <Badge label={membership?.plan?.display_name || tl('Member')} tone="brand" />
        <Txt color={C.onSurfaceVariant}>{user?.email}</Txt>
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Member Since')} {since} • {stats?.total_workouts ?? 0} {tl('Workouts')} • {stats?.total_prs ?? 0} {tl('PRs')}</Txt>
        <Row gap={S.lg} style={{ marginTop: 6 }}>
          <View style={{ alignItems: 'center' }}><Label>{tl('Membership left')}</Label><Txt v="titleMd">{formatRemaining(membership?.time_remaining)}</Txt></View>
          <View style={{ alignItems: 'center' }}><Label>{tl('Visits')}</Label><Txt v="titleMd">{membership?.total_check_ins ?? 0}</Txt></View>
        </Row>
        <Button small variant="outline" icon="download" title={tl('Download my data')} onPress={exportData} />
      </Card>

      <DigitalPass user={user} membership={membership} />

      <StatGrid>
        <Stat label={tl('Weight')} value={dexa?.weight_kg ?? '—'} hint="KG" icon="accessibility-new" />
        <Stat label={tl('Body Fat')} value={dexa?.body_fat_percent ? Number(dexa.body_fat_percent).toFixed(1) : '—'} hint="%" icon="monitor-weight" tone="brand" />
        <Stat label={tl('Lean Mass')} value={dexa?.lean_mass_kg ? Number(dexa.lean_mass_kg).toFixed(1) : '—'} hint="KG" icon="fitness_center" />
        <Stat label={tl('Total Tonnage')} value={Math.round((stats?.total_tonnage_all_time ?? 0) / 1000)} hint="K kg" icon="bolt" tone="brand" />
      </StatGrid>

      <Section title={tl('DEXA body scan')}>
        <Card style={{ gap: 6 }}>
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('From your latest body-composition (DEXA) scan, recorded by your nutritionist.')}</Txt>
          {!dexa ? <Empty icon="accessibility-new" title={tl('No DEXA scan on record')} text={tl('Book a scan with your nutritionist.')} /> : (
            <>
              <Row gap={S.lg} wrap>
                <View><Label>{tl('Lean Tissue Mass')}</Label><Txt v="headlineMd">{Number(dexa.lean_mass_kg).toFixed(1)} {tl('KG')}</Txt></View>
                <View><Label>{tl('Adipose Mass')}</Label><Txt v="headlineMd">{Number(dexa.fat_mass_kg).toFixed(1)} {tl('KG')}</Txt></View>
                <View><Label>{tl('Body Fat:')}</Label><Txt v="headlineMd">{Number(dexa.body_fat_percent).toFixed(1)}%</Txt></View>
              </Row>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Scanned:')} {formatDay(dexa.scan_date)}</Txt>
            </>
          )}
          {(dexaHistory || []).length > 1 ? (() => {
            const scans = [...dexaHistory].sort((a, b) => String(a.scan_date).localeCompare(String(b.scan_date)));
            const a = scans[0]; const b = scans[scans.length - 1];
            const d = (k) => (Number(b[k]) - Number(a[k])).toFixed(1);
            return (
              <Row gap={S.lg} style={{ marginTop: 6 }}>
                <View><Label>{tl('Lean Mass Change')}</Label><Txt v="titleMd" color={d('lean_mass_kg') >= 0 ? C.success : C.error}>{d('lean_mass_kg') > 0 ? '+' : ''}{d('lean_mass_kg')} kg</Txt></View>
                <View><Label>{tl('Body Fat Change')}</Label><Txt v="titleMd" color={d('body_fat_percent') <= 0 ? C.success : C.error}>{d('body_fat_percent') > 0 ? '+' : ''}{d('body_fat_percent')}%</Txt></View>
              </Row>
            );
          })() : null}
          {(dexaHistory || []).length > 1 ? (
            <View style={{ gap: 4, marginTop: 6 }}>
              <Label>{tl('History')}</Label>
              {dexaHistory.slice(0, 6).map((d) => (
                <Row key={d.id || d.scan_date} style={{ justifyContent: 'space-between' }}>
                  <Txt color={C.onSurfaceVariant}>{formatDay(d.scan_date)}</Txt>
                  <Txt>{Number(d.body_fat_percent).toFixed(1)}% · {Number(d.lean_mass_kg).toFixed(1)} kg</Txt>
                </Row>
              ))}
            </View>
          ) : null}
        </Card>
      </Section>

      <Section title={tl('Personal Records')} action={<Badge label={`${list.length} ${tl('PRs')}`} tone="brand" />}>
        {prsLoading ? <Loading /> : !list.length ? <Empty icon="emoji-events" title={tl('No PRs yet')} text={tl('Log heavy sets in the Machine Guide to set your first record.')} /> : (
          <View style={{ gap: 6 }}>
            {list.map((pr, i) => (
              <Card key={pr.id || i} style={{ padding: 12 }}>
                <Txt v="titleMd">{getLocalized(pr, 'exercise_name')}</Txt>
                <Txt color={C.primary}>{Number(pr.best_weight_kg).toFixed(1)} {tl('kg ×')} {pr.best_reps} {tl('reps')}</Txt>
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Estimated 1RM:')} {formatNumber(pr.best_estimated_1rm, 1)} kg</Txt>
              </Card>
            ))}
          </View>
        )}
      </Section>

      <Section title={tl('Security')}>
        <SecuritySettings onChangePassword={() => router.push('/member/change-password')} />
      </Section>
    </Screen>
  );
}
