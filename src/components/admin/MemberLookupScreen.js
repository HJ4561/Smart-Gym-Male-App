// Member lookup / entrance (admin console and front desk gate): scan the member's digital pass with
// the phone camera, or type their Iqama; see if the membership is valid, check their ID on a first
// visit, start / end their session timer.
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { adminService } from '../../services/adminService';
import QrScanner from '../QrScanner';
import { formatDate, formatRemaining } from '../../utils/format';
import { errorMessage } from '../../utils/apiError';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Field, Check, InfoRow, Notice, ErrorBox, Label, Icon, C, S } from '../../ui';
import { toast, confirm } from '../../ui/feedback';

const PASS_PREFIX = 'SGPASS:';
const dur = (s) => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export default function MemberLookupScreen() {
  const params = useLocalSearchParams();
  const [iqama, setIqama] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [scanning, setScanning] = useState(false);
  const [idCheck, setIdCheck] = useState({ iqama: false, photo: false });
  useEffect(() => {
    if (!result?.active_check_in) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [result?.active_check_in]);

  const lookup = async (value) => {
    const q = String(value ?? iqama).trim();
    if (!q) return;
    setLoading(true); setResult(null); setError(''); setIdCheck({ iqama: false, photo: false });
    try {
      const res = q.startsWith(PASS_PREFIX) ? await adminService.lookupMemberByPass(q) : await adminService.lookupMember(q);
      setResult(res);
      if (!res.found) setError(res.reason === 'registration_pending' ? tl('This Iqama has a registration waiting for approval.') : tl('Member not found.'));
    } catch (e) {
      const body = e?.response?.data;
      setError(body?.reason === 'not_found' ? tl('Member not found.') : body?.reason === 'registration_pending' ? tl('This Iqama has a registration waiting for approval.') : errorMessage(e, tl('Lookup failed')));
    } finally { setLoading(false); }
  };
  useEffect(() => { if (params.iqama) { setIqama(String(params.iqama)); lookup(String(params.iqama)); } }, [params.iqama]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    setBusy(true);
    try {
      const first = result.membership?.needs_first_visit_check;
      const ci = await adminService.checkInMember(result.member.id, first ? { id_checked: true } : {});
      toast.success(first ? tl('ID checked — welcome to their first session') : tl('Session started'));
      setResult({ ...result, active_check_in: ci, membership: first ? { ...result.membership, needs_first_visit_check: false } : result.membership });
    } catch (e) { toast.error(errorMessage(e, tl('Check-in failed'))); } finally { setBusy(false); }
  };
  const end = async () => {
    if (!(await confirm({ title: tl('End session'), confirmText: tl('End session'), message: tl('Check {0} out now?', { 0: result.member?.full_name || '' }) }))) return;
    setBusy(true);
    try { const ci = await adminService.checkOut(result.active_check_in.id); toast.success(tl('Session ended — {0} min', { 0: ci.duration_minutes })); setResult({ ...result, active_check_in: null }); } catch (e) { toast.error(errorMessage(e, tl('Check-out failed'))); } finally { setBusy(false); }
  };
  const elapsed = result?.active_check_in ? Math.max(0, Math.floor((now - new Date(result.active_check_in.check_in_time).getTime()) / 1000)) : 0;
  const m = result?.membership;
  const first = m?.needs_first_visit_check;

  return (
    <Screen>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.md }}>{tl('Scan the member\'s digital pass QR (or type their Iqama number) to verify the membership and start their session timer.')}</Txt>
      <Button icon="qr_code_scanner" title={tl('Scan pass')} onPress={() => setScanning(true)} full style={{ marginBottom: S.sm }} />
      <QrScanner open={scanning} title={tl('Scan member pass')} manualLabel={tl('Or type the Iqama number')}
        onResult={(code) => { setScanning(false); setIqama(code.startsWith(PASS_PREFIX) ? '' : code); lookup(code); }} onClose={() => setScanning(false)} />
      <Field value={iqama} onChangeText={(v) => setIqama(/^s/i.test(v) ? v.trim().slice(0, 400) : v.replace(/\D/g, '').slice(0, 10))} placeholder={tl('Iqama 2XXXXXXXXX or scan pass')} keyboardType="number-pad"
        onSubmitEditing={() => lookup()} right={<Button small title={loading ? tl('Searching…') : tl('Lookup')} loading={loading} onPress={() => lookup()} style={{ marginEnd: 6 }} />} />
      {result || error ? <Button small variant="ghost" title={tl('Clear')} onPress={() => { setIqama(''); setResult(null); setError(''); }} style={{ alignSelf: 'flex-start' }} /> : null}
      {error ? <ErrorBox message={error} /> : null}

      {result?.found ? (
        <Card accent={result.is_valid ? 'good' : 'bad'} style={{ gap: S.sm, marginTop: S.sm }}>
          <Row style={{ alignItems: 'flex-start' }}>
            {result.registration_photo_url ? <Image source={{ uri: result.registration_photo_url }} style={{ width: 96, height: 120, borderRadius: 8, backgroundColor: C.surfaceHigh }} />
              : <View style={{ width: 96, height: 120, borderRadius: 8, backgroundColor: C.surfaceHigh, alignItems: 'center', justifyContent: 'center' }}><Txt color={C.onSurfaceVariant} style={{ fontSize: 10, textAlign: 'center' }}>{tl('No registration photo')}</Txt></View>}
            <View style={{ flex: 1, gap: 4 }}>
              <Txt v="titleLg">{result.member.full_name}</Txt>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{result.member.email}</Txt>
              <Badge label={result.is_valid ? tl('✓ Valid') : tl('✗ Not Valid')} tone={result.is_valid ? 'good' : 'bad'} />
            </View>
          </Row>
          <View>
            <InfoRow label={tl('Plan')} value={m?.plan?.display_name} />
            <InfoRow label={tl('Time Remaining')}><Txt color={m?.time_remaining?.expired ? C.error : m?.days_remaining <= 5 ? C.warning : C.onSurface}>{formatRemaining(m?.time_remaining)}</Txt></InfoRow>
            <InfoRow label={tl('Started (approved)')} value={formatDate(m?.start_date)} />
            <InfoRow label={tl('Status')} value={tl(m?.status)} />
            <InfoRow label={tl('Pass ID')} value={m?.pass_id} />
            <InfoRow label={tl('Iqama')} value={m?.iqama_number} />
            <InfoRow label={tl('Expires')} value={formatDate(m?.expiry_date)} last />
          </View>
          <Label>{tl('Facilities')}</Label>
          {result.facilities?.length ? result.facilities.map((f) => <Txt key={f.name}>{f.name} {tl('· until')} {formatDate(f.expires_on)}</Txt>) : <Txt color={C.onSurfaceVariant}>{tl('None — gym floor only')}</Txt>}

          {result.active_check_in ? (
            <Card style={{ alignItems: 'center', gap: 6, backgroundColor: C.successBg }}>
              <Row gap={6}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.success }} /><Txt v="labelMd" color={C.success} upper>{tl('Session Active')}</Txt></Row>
              <Txt v="displayXl">{dur(elapsed)}</Txt>
              <Button variant="danger" icon="stop" title={tl('End Timer')} loading={busy} onPress={end} />
            </Card>
          ) : (
            <View style={{ gap: 6 }}>
              {first ? (
                <Card accent="warn" style={{ gap: 4 }}>
                  <Row gap={6}><Icon name="badge" color={C.warning} /><Txt v="titleMd" color={C.warning}>{tl('First visit — check their ID')}</Txt></Row>
                  <Check label={tl('Iqama card seen — the number matches {0}', { 0: m?.iqama_number || '—' })} value={idCheck.iqama} onChange={(v) => setIdCheck((c) => ({ ...c, iqama: v }))} />
                  <Check label={tl('Their face matches the signup photo')} value={idCheck.photo} onChange={(v) => setIdCheck((c) => ({ ...c, photo: v }))} />
                </Card>
              ) : null}
              <Txt color={C.onSurfaceVariant}>{tl('No active session. Click below to start the timer.')}</Txt>
              <Button icon="play-arrow" title={tl('▶ Start Timer')} loading={busy} disabled={!result.is_valid || (first && !(idCheck.iqama && idCheck.photo))} onPress={start} full />
              {!result.is_valid ? <Notice tone="bad">{tl('Membership not valid')}</Notice> : null}
            </View>
          )}
        </Card>
      ) : null}
    </Screen>
  );
}
