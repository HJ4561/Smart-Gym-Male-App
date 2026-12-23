// Member home — the portal's dashboard: membership time left, training stats, machine scanner,
// today's workout (log sets, finish), last session, tips, how busy the gym is, invite a friend,
// recent workouts.
import { useState } from 'react';
import { Share, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useApi } from '../../../hooks/useApi';
import { dashboardService } from '../../../services/dashboardService';
import { workoutsService } from '../../../services/workoutsService';
import { membersService } from '../../../services/membersService';
import { useAuth } from '../../../context/auth';
import QrScanner from '../../../components/QrScanner';
import { machineTagFrom } from '../../../utils/machineQr';
import { appPath } from '../../../utils/links';
import { formatDate, formatNumber, formatDateTime } from '../../../utils/format';
import { getLocalized, tl } from '../../../i18n';
import { LOCKER_CREDIT_ENABLED } from '../../../config/features';
import { Screen, Card, Txt, Label, Row, Stat, StatGrid, Button, Field, Badge, Progress, Icon, Section, Empty, LinkText, C, S, R } from '../../../ui';
import { toast, toastError, confirm } from '../../../ui/feedback';

function Membership({ m }) {
  if (!m) return <Card style={{ marginBottom: S.md }}><Row><Icon name="card-membership" /><Txt color={C.onSurfaceVariant}>{tl('No active membership.')}</Txt></Row></Card>;
  const t = m.time_remaining || {};
  const expired = !!t.expired;
  const used = Math.min(100, Math.max(0, t.percent_used ?? 0));
  const ending = !expired && (t.total_days_remaining ?? 0) <= 7;
  return (
    <Card accent={expired ? 'bad' : undefined} style={{ marginBottom: S.md, gap: S.sm }}>
      <Label>{tl('Membership ·')} {m.plan?.name || tl('Plan')}</Label>
      {expired ? <Txt v="displayXl" color={C.error} upper>{tl('Expired')}</Txt> : (
        <Row gap={S.lg} style={{ alignItems: 'flex-end' }}>
          <Row gap={4} style={{ alignItems: 'flex-end' }}><Txt v="displayXl">{t.months ?? 0}</Txt><Label style={{ marginBottom: 8 }}>{tl(t.months === 1 ? 'month' : 'months')}</Label></Row>
          <Row gap={4} style={{ alignItems: 'flex-end' }}><Txt v="displayXl">{t.days ?? 0}</Txt><Label style={{ marginBottom: 8 }}>{tl(t.days === 1 ? 'day' : 'days')}</Label></Row>
          <Label style={{ marginBottom: 8 }}>{tl('left')}</Label>
        </Row>
      )}
      <Progress value={used / 100} color={expired || ending ? C.error : C.primaryContainer} />
      <Row style={{ justifyContent: 'space-between' }}>
        <View><Label>{tl('Started (approved)')}</Label><Txt v="titleMd">{formatDate(m.start_date)}</Txt></View>
        <View style={{ alignItems: 'flex-end' }}><Label>{tl('Expires')}</Label><Txt v="titleMd" color={ending || expired ? C.error : C.onSurface}>{formatDate(m.expiry_date)}</Txt></View>
      </Row>
      <Label>{expired ? tl('Renew to keep access') : tl('{0} of {1} days left{2}', { 0: t.total_days_remaining ?? 0, 1: t.plan_total_days ?? 0, 2: ending ? tl(' · ending soon') : '' })}</Label>
    </Card>
  );
}

function ExerciseRow({ ex, onLogged }) {
  const last = ex.sets?.[ex.sets.length - 1];
  const [reps, setReps] = useState(String(last?.reps ?? 8));
  const [weight, setWeight] = useState(String(last?.weight_kg ?? 0));
  const [saving, setSaving] = useState(false);
  const log = async () => {
    const r = parseInt(reps, 10);
    const w = parseFloat(weight);
    if (!(r > 0) || !(w >= 0)) { toast.error(tl('Enter reps and weight')); return; }
    setSaving(true);
    try {
      const set = await workoutsService.logSet(ex.id, { set_number: (ex.total_sets || 0) + 1, reps: r, weight_kg: w });
      toast.success(set.is_pr ? tl('New PR on {0}!', { 0: getLocalized(ex, 'name') }) : tl('Set {0} logged', { 0: set.set_number }));
      onLogged?.();
    } catch (err) { toastError(err, tl('Could not log the set')); } finally { setSaving(false); }
  };
  return (
    <View style={{ backgroundColor: C.surfaceContainer, borderRadius: R.lg, padding: S.sm, gap: 8 }}>
      <View>
        <Txt v="titleMd">{getLocalized(ex, 'name')}</Txt>
        <Label>{ex.muscle ? `${ex.muscle} · ` : ''}{ex.total_sets || 0} {tl('sets')}{last ? tl(' · last {0} kg × {1}', { 0: last.weight_kg, 1: last.reps }) : ''}</Label>
      </View>
      <Row gap={6}>
        <Field value={reps} onChangeText={setReps} keyboardType="number-pad" style={{ flex: 1, marginBottom: 0 }} inputStyle={{ textAlign: 'center' }} />
        <Txt color={C.onSurfaceVariant}>{tl('reps ×')}</Txt>
        <Field value={weight} onChangeText={setWeight} keyboardType="decimal-pad" style={{ flex: 1, marginBottom: 0 }} inputStyle={{ textAlign: 'center' }} />
        <Txt color={C.onSurfaceVariant}>kg</Txt>
        <Button title={tl('+ Log')} small loading={saving} onPress={log} />
      </Row>
    </View>
  );
}

function Workout({ workout, onStart, starting, onChanged, router }) {
  const exercises = workout?.exercises || [];
  const [finishing, setFinishing] = useState(false);
  const finish = async () => {
    if (!(await confirm({ title: tl('Finish workout'), confirmText: tl('Finish'), message: tl('Finish and save this workout? You can’t add more sets to it after.') }))) return;
    setFinishing(true);
    try {
      const done = await workoutsService.complete(workout.id);
      toast.success(tl('Workout saved — {0} sets, {1} kg', { 0: done.total_sets, 1: formatNumber(done.total_tonnage_kg) }));
      onChanged?.();
    } catch (e) { toastError(e, tl('Could not finish the workout')); } finally { setFinishing(false); }
  };
  return (
    <Card style={{ marginBottom: S.md, gap: S.sm }}>
      <Badge label={workout ? tl('In progress') : tl('Ready')} tone={workout ? 'brand' : 'neutral'} />
      <Txt v="headlineMd" upper>{workout?.name || tl('Ready for today’s session')}</Txt>
      <Txt color={C.onSurfaceVariant}>
        {workout
          ? tl('Started {0} · {1} exercise{2} · {3} sets', { 0: formatDateTime(workout.started_at, { hour: '2-digit', minute: '2-digit' }), 1: exercises.length, 2: exercises.length === 1 ? '' : 's', 3: exercises.reduce((n, e) => n + (e.total_sets || 0), 0) })
          : tl('Start a session, then scan machines or pick exercises to log your sets.')}
      </Txt>
      {workout && exercises.map((ex) => <ExerciseRow key={ex.id} ex={ex} onLogged={onChanged} />)}
      {workout && !exercises.length ? <Txt color={C.onSurfaceVariant}>{tl('No exercises yet — scan a machine or open the')} {tl('Machine Guide')} {tl('to log your first set.')}</Txt> : null}
      <Row wrap>
        {!workout ? <Button icon="play-arrow" title={starting ? tl('Starting…') : tl('Start workout')} loading={starting} onPress={onStart} />
          : <>
            <Button icon="add" variant="secondary" title={tl('Add exercise')} onPress={() => router.push('/member/machine-guide')} />
            <Button icon="flag" title={finishing ? tl('Saving…') : tl('Finish workout')} loading={finishing} onPress={finish} />
          </>}
      </Row>
    </Card>
  );
}

function Referral() {
  const { data } = useApi(() => membersService.referral(), [], { showError: false });
  if (!data?.link) return null;
  const reward = Number(data.reward || 0).toFixed(0);
  return (
    <Card style={{ marginBottom: S.md, gap: S.sm }}>
      <Txt v="headlineMd" upper>{tl('Invite a friend')}</Txt>
      <Txt color={C.onSurfaceVariant}>{tl('Get SAR {0} locker credit when a friend joins with your link.', { 0: reward })}</Txt>
      <Row gap={S.lg}>
        <View><Txt v="headlineLg">{data.joined ?? 0}</Txt><Label>{tl('Joined')}</Label></View>
        <View><Txt v="headlineLg">{Number(data.earned || 0).toFixed(0)}</Txt><Label>{tl('SAR earned')}</Label></View>
      </Row>
      <Txt selectable style={{ fontSize: 12 }} color={C.primary}>{data.link}</Txt>
      <Row>
        <Button small variant="secondary" icon="content-copy" title={tl('Copy link')} onPress={async () => { await Clipboard.setStringAsync(data.link); toast.success(tl('Link copied')); }} />
        <Button small icon="share" title={tl('Share')} onPress={() => Share.share({ message: `${tl('Join me at Smart Gym')} ${data.link}` })} />
      </Row>
      <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Your code: {0} · The credit arrives once the gym approves their membership.', { 0: data.code })}</Txt>
      {!LOCKER_CREDIT_ENABLED ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('It’s saved for you and ready when locker credit launches.')}</Txt> : null}
    </Card>
  );
}

export default function MemberHome() {
  const router = useRouter();
  const { user: authUser } = useAuth();
  const [starting, setStarting] = useState(false);
  const [scan, setScan] = useState(false);
  const [code, setCode] = useState('');
  const [looking, setLooking] = useState(false);
  const { data, loading, refreshing, pull, refetch } = useApi(() => dashboardService.fetch(), []);
  const { data: history, refetch: refetchHistory } = useApi(() => workoutsService.list(), [], { showError: false });

  const stats = data?.stats;
  const user = data?.user || authUser;
  const streak = stats?.current_streak_days ?? 0;
  const total = stats?.total_workouts ?? 0;
  const name = user?.first_name || user?.full_name?.split(' ')[0] || tl('Athlete');
  const passId = user?.id?.toString().padStart(4, '0') || '0000';
  const refreshAll = () => { refetch(); refetchHistory(); };

  const start = async () => {
    setStarting(true);
    try { await workoutsService.start({ name: 'Training Session' }); toast.success(tl('Workout started — log sets below or scan a machine')); refreshAll(); } catch { toast.error(tl('Failed to start workout')); } finally { setStarting(false); }
  };

  const openMachine = async (raw) => {
    const tag = machineTagFrom(raw);
    if (!tag) return;
    setScan(false); setLooking(true);
    try {
      const ex = await workoutsService.exerciseByQR(tag);
      toast.success(tl('Found: {0}', { 0: getLocalized(ex, 'name') }));
      router.push(`/member/machine-guide?qr=${encodeURIComponent(tag)}`);
    } catch { toast.error(tl('No machine matches that code')); } finally { setLooking(false); }
  };

  const bio = data?.biometric;
  const density = data?.floor_density;
  const recent = (history || []).filter((w) => w.status === 'completed').slice(0, 8);

  return (
    <Screen onRefresh={() => { pull(); refetchHistory(); }} refreshing={refreshing}>
      <Badge label={`${tl('Member #')}${passId}`} tone="neutral" style={{ marginBottom: 6 }} />
      <Txt v="displayXl" upper style={{ fontSize: 36, lineHeight: 38 }}>{tl('Welcome Back,')} <Txt v="displayXl" color={C.brandText} upper style={{ fontSize: 36, lineHeight: 38 }}>{name}</Txt></Txt>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.md }}>
        {loading ? tl('Loading your telemetry...') : total > 0
          ? tl('You\'ve logged {0} workout{1} and moved {2} kg total.', { 0: total, 1: total === 1 ? '' : 's', 2: formatNumber(stats?.total_tonnage_all_time) })
          : tl('Start your first workout to begin tracking progress.')}
      </Txt>

      <Row wrap gap={6} style={{ marginBottom: S.md }}>
        {[['qr_code_scanner', tl('Scan Machine QR'), () => setScan(true)], ['badge', tl('Show My Pass'), () => router.push('/member/profile')],
          ['restaurant', tl('Log Meal'), () => router.push('/member/nutritionists')], ['shopping_bag', tl('Open Shop'), () => router.push('/member/shop')],
          ['credit_card', tl('Membership & Payments'), () => router.push('/member/payments')]].map(([icon, label, fn]) => (
          <Button key={label} small variant="secondary" icon={icon} title={label} onPress={fn} />
        ))}
      </Row>
      <Card accent="brand" style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm, marginBottom: S.md }}>
        <Icon name="local_fire_department" size={30} color={C.primaryContainer} />
        <View style={{ flex: 1 }}>
          <Txt v="headlineMd">{streak} {tl(streak === 1 ? 'day' : 'days')}</Txt>
          <Label>{streak > 0 ? tl('Streak active') : tl('Current Streak')} · {tl('Target')} 7</Label>
        </View>
        <Progress value={Math.min(1, streak / 7)} style={{ width: 90 }} />
      </Card>

      {loading ? null : <Membership m={data?.membership} />}

      <StatGrid>
        <Stat icon="fitness_center" label={tl('Total Workouts')} value={loading ? '—' : total} hint={stats?.recent_30d?.workouts ? tl('{0} this month', { 0: stats.recent_30d.workouts }) : tl('No recent activity')} />
        <Stat icon="bolt" tone="brand" label={tl('30-Day Tonnage')} value={loading ? '—' : `${Math.round(Number(stats?.recent_30d?.total_tonnage_kg ?? 0) / 1000)}k`} hint={tl('kg lifted')} />
        <Stat icon="local_fire_department" tone="brand" label={tl('Current Streak')} value={streak} hint={tl('days')} />
        <Stat icon="emoji_events" label={tl('Personal Records')} value={loading ? '—' : stats?.total_prs ?? 0} hint={tl('{0} exercises', { 0: stats?.total_prs ?? 0 })} />
      </StatGrid>

      <Card style={{ marginBottom: S.md, gap: S.sm }}>
        <Label color={C.primary}>{tl('Machine Scanner')}</Label>
        <Txt v="headlineMd" upper>{tl('Scan a machine')}</Txt>
        <Txt color={C.onSurfaceVariant}>{tl('Scan the QR sticker on any machine to open its guide and log your sets.')}</Txt>
        <Button icon="qr_code_scanner" title={looking ? tl('Looking up…') : tl('Open camera')} loading={looking} onPress={() => setScan(true)} full />
        <Field label={tl('Or type the machine code')} value={code} onChangeText={setCode} placeholder={tl('Code printed under the QR')} autoCapitalize="none"
          onSubmitEditing={() => openMachine(code)} right={<Button title={tl('Open')} small disabled={!code.trim()} onPress={() => openMachine(code)} style={{ marginEnd: 6 }} />} />
        <Row style={{ justifyContent: 'space-between' }}>
          <LinkText onPress={() => router.push('/member/profile')}>{tl('My entry pass')}</LinkText>
          <LinkText onPress={() => router.push('/member/machine-guide')}>{tl('All machines')}</LinkText>
        </Row>
      </Card>
      <QrScanner open={scan} title={tl('Scan machine QR')} manualLabel={tl('Or type the machine code')} onResult={openMachine} onClose={() => setScan(false)} />

      <Workout workout={data?.today_workout} onStart={start} starting={starting} onChanged={refreshAll} router={router} />

      <Section title={tl('Last session')}>
        {bio ? (
          <StatGrid>
            <Stat label={tl('Volume moved')} value={`${formatNumber(bio.tonnage_kg)} kg`} hint={bio.workout_name} />
            <Stat label={tl('Duration')} value={`${bio.duration_minutes ?? 0} min`} hint={`${bio.total_sets ?? 0} ${tl('sets')} · ${bio.total_reps ?? 0} ${tl('reps')}`} />
            <Stat label={tl('Avg effort')} value={bio.rpe_avg ?? '—'} hint="RPE" />
            <Stat label={tl('Energy (est.)')} value={bio.calories ? `${bio.calories} kcal` : '—'} hint={tl('Estimated from session length')} />
          </StatGrid>
        ) : <Card><Txt color={C.onSurfaceVariant}>{tl('Finish your first workout to see its volume, duration and effort here.')}</Txt></Card>}
      </Section>

      {(data?.directives || []).length ? (
        <Section title={tl('For you today')}>
          <View style={{ gap: S.sm }}>
            {data.directives.map((d, i) => (
              <Card key={i} onPress={() => { const p = appPath(d.link); if (p) router.push(p); }}>
                <Row style={{ alignItems: 'flex-start' }}>
                  <Icon name={d.icon || 'tips_and_updates'} size={22} color={C.primary} />
                  <View style={{ flex: 1, gap: 4 }}>
                    {d.tag ? <Badge label={d.tag} tone="brand" /> : null}
                    <Txt v="titleMd">{d.title}</Txt>
                    {d.body ? <Txt color={C.onSurfaceVariant}>{d.body}</Txt> : null}
                    {d.cta ? <Txt v="labelMd" color={C.primary} upper>{d.cta}</Txt> : null}
                  </View>
                </Row>
              </Card>
            ))}
          </View>
        </Section>
      ) : null}

      <Section title={tl('Gym right now')}>
        <Card style={{ gap: S.sm }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt v="headlineLg">{density?.overall_percent ?? 0}%</Txt>
            <Txt color={C.onSurfaceVariant}>{tl('{0} member{1} checked in', { 0: density?.current ?? 0, 1: density?.current === 1 ? '' : 's' })}</Txt>
          </Row>
          {density?.label ? <Badge label={density.label} /> : null}
          {(density?.zones || []).map((z) => (
            <View key={z.label} style={{ gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}><Txt color={C.onSurfaceVariant}>{z.label}</Txt><Txt v="labelMd">{z.count} {tl('here')}</Txt></Row>
              <Progress value={(z.percent || 0) / 100} color={z.accent ? C.primaryContainer : C.surfaceBright} />
            </View>
          ))}
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{density?.peak_window ? tl('Usually busiest {0}', { 0: density.peak_window }) : tl('Busiest hours appear once there is enough data')}</Txt>
        </Card>
      </Section>

      <Referral />

      <Section title={tl('Recent workouts')}>
        {recent.length ? (
          <View style={{ gap: S.sm }}>
            {recent.map((w) => (
              <Card key={w.id}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt v="titleMd" style={{ flex: 1 }}>{w.name}</Txt>
                  {w.is_pr ? <Badge label="PR" tone="brand" /> : null}
                </Row>
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>
                  {formatDateTime(w.completed_at || w.started_at)} · {w.total_exercises ?? 0} {tl('exercises ·')} {w.total_sets ?? 0} {tl('sets')} · {formatNumber(w.total_tonnage_kg)} kg · {w.duration_minutes ?? 0} min
                </Txt>
              </Card>
            ))}
          </View>
        ) : <Empty icon="fitness_center" title={tl('No workouts yet')} text={tl('Your first session will appear here.')} />}
      </Section>
    </Screen>
  );
}
