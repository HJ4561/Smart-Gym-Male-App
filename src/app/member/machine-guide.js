// Member → Machine Guide: scan a machine's QR (or type its code) or pick from the list; see its photo,
// videos (free / in your plan / unlock), technique phases, muscles, training targets; log sets with a
// rest timer that starts after each set.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useApi } from '../../hooks/useApi';
import { workoutsService } from '../../services/workoutsService';
import QrScanner from '../../components/QrScanner';
import VideoPlayer from '../../components/VideoPlayer';
import PaySheet from '../../components/PaySheet';
import { machineTagFrom } from '../../utils/machineQr';
import { fieldErrors } from '../../utils/apiError';
import { formatSAR } from '../../utils/money';
import { getLocalized, tl } from '../../i18n';
import { Screen, Card, Txt, Label, Row, Button, Badge, Field, Section, Empty, Loading, Icon, Progress, SearchBar, C, S, R } from '../../ui';
import { toast, toastError } from '../../ui/feedback';

const MAX_W = 500;
const MAX_R = 100;
function checkSet(weight, reps) {
  const e = {};
  const w = Number(weight);
  if (weight === '' || !Number.isFinite(w) || w < 0 || w > MAX_W) e.weight_kg = tl('Enter a weight between 0 and {0} kg.', { 0: MAX_W });
  else if (Math.round(w * 100) !== w * 100) e.weight_kg = tl('Use at most 2 decimals (e.g. 22.5).');
  const r = Number(reps);
  if (reps === '' || !Number.isInteger(r) || r < 1 || r > MAX_R) e.reps = tl('Enter whole reps between 1 and {0}.', { 0: MAX_R });
  return e;
}

const TIER = { basic: [tl('Basic · free'), 'good'], advanced: [tl('Advanced'), 'info'], premium: [tl('Premium'), 'warn'] };
const ACCESS = { free: tl('Free'), plan: tl('In your plan'), bought: tl('Unlocked') };

function MachineVideos({ exercise }) {
  const { data, loading, refetch } = useApi(() => workoutsService.exerciseVideos(exercise.id), [exercise.id], { showError: false });
  const videos = useMemo(() => data?.videos || [], [data]);
  const [picked, setPicked] = useState(null);
  const [buy, setBuy] = useState(null);
  const current = videos.find((v) => v.id === picked && !v.locked) || videos.find((v) => !v.locked) || null;
  const locked = videos.filter((v) => v.locked).length;
  return (
    <Section title={tl('Videos')}>
      {current?.video_url ? <VideoPlayer key={current.video_url} url={current.video_url} thumbnail={exercise.image_url} />
        : <Card style={{ alignItems: 'center', padding: S.lg }}><Icon name={locked ? 'lock' : 'videocam-off'} size={32} /><Txt color={C.onSurfaceVariant}>{loading ? tl('Loading videos…') : locked ? tl('Unlock a video below to watch it') : tl('No Video Available')}</Txt></Card>}
      {data ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12, marginVertical: S.sm }}>
        {data.plan ? tl('Your plan ({0}) includes: {1}.', { 0: data.plan, 1: tl(data.plan_includes) }) : tl('Basic videos are free. Advanced and Premium videos come with some plans or can be unlocked one by one.')}
      </Txt> : null}
      <View style={{ gap: 6 }}>
        {videos.map((v) => {
          const active = current && v.id === current.id && !v.locked;
          const [tierLabel, tierTone] = TIER[v.tier] || [v.tier, 'neutral'];
          return (
            <Card key={v.id ?? 'walkthrough'} onPress={v.locked ? undefined : () => setPicked(v.id)} accent={active ? 'brand' : undefined} style={{ padding: 10, gap: 6 }}>
              <Row style={{ alignItems: 'flex-start' }}>
                <Icon name={v.locked ? 'lock' : active ? 'play-arrow' : 'play-circle'} color={v.locked ? C.outline : C.primary} />
                <View style={{ flex: 1 }}>
                  <Txt v="titleMd">{getLocalized(v, 'title')}</Txt>
                  <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{v.coach}{v.duration_minutes ? ` · ${tl('{0} min', { 0: v.duration_minutes })}` : ''}</Txt>
                  {getLocalized(v, 'description') ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{getLocalized(v, 'description')}</Txt> : null}
                </View>
                <Badge label={tierLabel} tone={tierTone} />
              </Row>
              {v.locked ? (
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt color={C.onSurfaceVariant} style={{ fontSize: 11, flex: 1 }}>{v.included_in?.length ? tl('Included with: {0}', { 0: v.included_in.join(', ') }) : ''}</Txt>
                  <Button small icon="lock-open" title={tl('Unlock {0}', { 0: formatSAR(v.price) })} onPress={() => setBuy(v)} />
                </Row>
              ) : <Txt v="labelMd" color={C.success}>{ACCESS[v.access] || ''}</Txt>}
            </Card>
          );
        })}
      </View>
      <PaySheet request={buy ? { purpose: 'video', video_id: buy.id } : null} title={buy ? tl('Unlock “{0}”', { 0: getLocalized(buy, 'title') }) : ''} allowCredit
        onPaid={() => { toast.success(tl('Unlocked — enjoy the video!')); setPicked(buy?.id); refetch(); }}
        onClose={() => { setBuy(null); refetch(); }} />
    </Section>
  );
}

function RestTimer({ seconds, total, running, onToggle, onReset, onAdd }) {
  const s = Math.max(0, seconds);
  return (
    <Card style={{ gap: S.sm, marginBottom: S.md }}>
      <Label color={C.primary}>{tl('Recovery Protocol')}</Label>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="headlineMd" upper>{tl('Rest Timer')}</Txt>
        <Txt v="displayXl" color={running ? C.primary : C.onSurface}>{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</Txt>
      </Row>
      <Progress value={total > 0 ? s / total : 0} />
      <Label>{running ? tl('Active') : tl('Paused')}</Label>
      <Row wrap>
        <Button small icon={running ? 'pause' : 'play-arrow'} title={running ? tl('Pause') : tl('Start')} onPress={onToggle} />
        <Button small variant="secondary" icon="replay" title={tl('Reset')} onPress={onReset} />
        {[30, 60, 90].map((x) => <Button key={x} small variant="outline" title={`+${x}s`} onPress={() => onAdd(x)} />)}
      </Row>
    </Card>
  );
}

function SetLogger({ exercise, onLogSet }) {
  const [weight, setWeight] = useState(exercise?.recommended_weight_kg ? String(exercise.recommended_weight_kg) : '');
  const [reps, setReps] = useState('8');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const submit = async () => {
    const found = checkSet(weight, reps);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try { await onLogSet({ weight, reps }); setReps('8'); } catch (e) { setErrors(fieldErrors(e)); } finally { setBusy(false); }
  };
  return (
    <Card style={{ gap: S.sm, marginBottom: S.md }}>
      <Label color={C.primary}>{tl('Session Log')}</Label>
      <Txt v="headlineMd" upper>{tl('Log a Set')}</Txt>
      {!exercise ? <Txt color={C.onSurfaceVariant}>{tl('Select an exercise to log sets.')}</Txt> : (
        <>
          <Row center={false}>
            <Field style={{ flex: 1 }} label={tl('Weight (kg)')} value={weight} onChangeText={(v) => { setWeight(v); setErrors((x) => ({ ...x, weight_kg: undefined })); }} keyboardType="decimal-pad" error={errors.weight_kg} placeholder="0" />
            <Field style={{ flex: 1 }} label={tl('Reps')} value={reps} onChangeText={(v) => { setReps(v); setErrors((x) => ({ ...x, reps: undefined })); }} keyboardType="number-pad" error={errors.reps} placeholder="0" />
          </Row>
          <Button icon="check-circle" title={busy ? tl('Logging...') : tl('Log Set & Start Rest')} loading={busy} onPress={submit} full />
        </>
      )}
    </Card>
  );
}

export default function MachineGuide() {
  const params = useLocalSearchParams();
  const [scanning, setScanning] = useState(params.scan === '1');
  const [code, setCode] = useState('');
  const [picked, setPicked] = useState(null);
  const [searching, setSearching] = useState(false);
  const [filter, setFilter] = useState('');
  const [rest, setRest] = useState(90);
  const [total, setTotal] = useState(90);
  const [running, setRunning] = useState(false);
  const { data: exercises, loading, refreshing, pull } = useApi(() => workoutsService.exercises(), []);
  const list = Array.isArray(exercises) ? exercises : exercises?.results || [];
  const selected = picked ?? (params.exercise ? list.find((e) => String(e.id) === String(params.exercise)) ?? null : null);

  useEffect(() => {
    const base = selected?.default_rest_seconds || 90;
    setRest(base); setTotal(base); setRunning(false);
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const live = running && rest > 0;
  useEffect(() => {
    if (!live) return undefined;
    const t = setTimeout(() => setRest((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [live, rest]);

  const reset = () => { const base = selected?.default_rest_seconds || 90; setRest(base); setTotal(base); setRunning(false); };

  const lookup = useCallback(async (raw) => {
    const tag = machineTagFrom(raw);
    if (!tag) return;
    setScanning(false); setSearching(true);
    try { const ex = await workoutsService.exerciseByQR(tag); setPicked(ex); setCode(tag); toast.success(tl('Found: {0}', { 0: getLocalized(ex, 'name') })); } catch { toast.error(tl('No machine matches that code')); } finally { setSearching(false); }
  }, []);
  useEffect(() => { if (params.qr) lookup(String(params.qr)); }, [params.qr, lookup]);

  const logSet = async ({ weight, reps }) => {
    try {
      const r = await workoutsService.quickLogSet(selected.id, { weight_kg: weight, reps, rpe: 8 });
      toast.success(r.pr_achieved ? tl('🏆 NEW PERSONAL RECORD!') : tl('Set {0} logged', { 0: r.set_number }));
      reset(); setRunning(true);
    } catch (e) { toastError(e, tl('Couldn’t log the set. Please try again.')); throw e; }
  };

  const shown = filter.trim() ? list.filter((e) => `${getLocalized(e, 'name')} ${e.primary_muscle || ''} ${e.category || ''}`.toLowerCase().includes(filter.trim().toLowerCase())) : list;
  const phases = Array.isArray(selected?.technique_phases) ? selected.technique_phases : [];
  const cues = Array.isArray(selected?.technique_cues) ? selected.technique_cues : [];

  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Label color={C.primary}>{tl('Machine QR Guide')}</Label>
      <Txt v="headlineLg" upper>{tl('Exercise')} <Txt v="headlineLg" color={C.primaryContainer} upper>{tl('Catalog')}</Txt></Txt>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.md }}>{tl('Scan a machine\'s QR code or search to view usage instructions, technique cues, and video tutorials.')}</Txt>
      <Field label={tl('Machine code')} value={code} onChangeText={setCode} placeholder={tl('Printed under the machine\'s QR')} autoCapitalize="none" onSubmitEditing={() => lookup(code)}
        right={<Row gap={4} style={{ marginEnd: 6 }}><Button small title={searching ? tl('Searching...') : tl('Lookup')} loading={searching} onPress={() => lookup(code)} /><Button small variant="secondary" icon="qr_code_scanner" onPress={() => setScanning(true)} /></Row>} />
      <QrScanner open={scanning} title={tl('Scan machine QR')} manualLabel={tl('Or type the machine code')} onResult={lookup} onClose={() => setScanning(false)} />

      {selected ? (
        <>
          <Card style={{ padding: 0, overflow: 'hidden', marginBottom: S.md }}>
            {selected.image_url ? <Image source={{ uri: selected.image_url }} style={{ width: '100%', height: 220 }} resizeMode="cover" />
              : <View style={{ height: 120, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surfaceHigh }}><Icon name="fitness_center" size={40} /><Txt color={C.onSurfaceVariant}>{tl('No photo yet')}</Txt></View>}
            <View style={{ padding: S.md, gap: 4 }}>
              <Label color={C.primary}>{tl('Machine')} · {selected.category}</Label>
              <Txt v="headlineMd" upper>{getLocalized(selected, 'name')}</Txt>
              {getLocalized(selected, 'description') ? <Txt color={C.onSurfaceVariant}>{getLocalized(selected, 'description')}</Txt> : null}
              {selected.machine_id ? <Txt v="labelMd" color={C.onSurfaceVariant}>{tl('Code: {0}', { 0: selected.machine_id })}</Txt> : null}
            </View>
          </Card>

          <MachineVideos key={selected.id} exercise={selected} />

          {phases.length || cues.length ? (
            <Section title={tl('Technique Phases')}>
              <View style={{ gap: 6 }}>
                {(phases.length ? phases : cues.map((c) => ({ desc: c }))).map((p, i) => (
                  <Card key={i} style={{ flexDirection: 'row', gap: S.sm, padding: 12 }}>
                    <Txt v="headlineMd" color={C.primary}>{p.num || String(i + 1).padStart(2, '0')}</Txt>
                    <View style={{ flex: 1 }}>{p.title ? <Txt v="titleMd">{p.title}</Txt> : null}<Txt color={C.onSurfaceVariant}>{p.desc}</Txt></View>
                  </Card>
                ))}
              </View>
            </Section>
          ) : null}

          <Card style={{ gap: 8, marginBottom: S.md }}>
            <Label color={C.primary}>{tl('Biomechanical Target')}</Label>
            <Txt v="headlineMd" upper>{tl('Muscle Activation')}</Txt>
            <Row><Label style={{ width: 90 }}>{tl('Primary')}</Label><Txt v="titleMd">{selected.primary_muscle || '—'}</Txt></Row>
            {selected.secondary_muscles?.length ? <Row wrap><Label style={{ width: 90 }}>{tl('Secondary')}</Label>{selected.secondary_muscles.map((m) => <Badge key={m} label={m} tone="neutral" />)}</Row> : null}
            <Badge label={selected.is_compound ? tl('Compound Movement') : tl('Isolation Movement')} tone="brand" />
            {selected.qr_tag_id ? <Row><Label style={{ width: 90 }}>{tl('QR Tag')}</Label><Txt>{selected.qr_tag_id}</Txt></Row> : null}
          </Card>

          <Card accent="brand" style={{ gap: 8, marginBottom: S.md }}>
            <Label color={C.primary}>{tl('Training targets')}</Label>
            <Row gap={S.lg}>
              <View><Label>{tl('Recommended')}</Label><Txt v="headlineLg">{selected.recommended_weight_kg ? Number(selected.recommended_weight_kg).toFixed(1) : '—'} <Txt v="labelMd">{tl('KG')}</Txt></Txt></View>
              <View><Label>{tl('Intensity')}</Label><Txt v="headlineLg">{selected.target_intensity || '—'}</Txt></View>
            </Row>
            <Txt color={C.onSurfaceVariant}>{tl('Cadence:')} {selected.cadence || '—'}{selected.equipment_type ? ` · ${selected.equipment_type}` : ''}</Txt>
          </Card>
        </>
      ) : (
        <Card style={{ alignItems: 'center', gap: 6, marginBottom: S.md, padding: S.lg }}>
          <Icon name="qr_code_scanner" size={36} color={C.primary} />
          <Txt v="titleMd">{tl('Select an Exercise')}</Txt>
          <Txt color={C.onSurfaceVariant} style={{ textAlign: 'center' }}>{tl('Choose from the list below or scan a QR tag to load machine telemetry.')}</Txt>
        </Card>
      )}

      <RestTimer seconds={rest} total={total} running={live} onToggle={() => setRunning(!live)} onReset={reset} onAdd={(x) => { setRest((s) => s + x); setTotal((s) => s + x); }} />
      <SetLogger key={`${selected?.id ?? 'none'}-${selected?.recommended_weight_kg ?? ''}`} exercise={selected} onLogSet={logSet} />

      <Section title={`${tl('All Exercises (')}${list.length})`}>
        <SearchBar value={filter} onChangeText={setFilter} />
        {loading ? <Loading /> : !list.length ? <Empty title={tl('No exercises yet')} text={tl('Add exercises via the admin panel.')} /> : (
          <View style={{ gap: 6 }}>
            {shown.map((ex) => (
              <Card key={ex.id} onPress={() => setPicked(ex)} accent={selected?.id === ex.id ? 'brand' : undefined} style={{ padding: 12, flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
                {ex.image_url ? <Image source={{ uri: ex.image_url }} style={{ width: 44, height: 44, borderRadius: R.lg }} /> : <Icon name="fitness_center" />}
                <View style={{ flex: 1 }}>
                  <Label>{ex.category}</Label>
                  <Txt v="titleMd">{getLocalized(ex, 'name')}</Txt>
                  <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{ex.primary_muscle}</Txt>
                </View>
                {ex.qr_tag_id ? <Icon name="qr-code-2" color={C.primary} /> : null}
              </Card>
            ))}
          </View>
        )}
      </Section>
    </Screen>
  );
}
