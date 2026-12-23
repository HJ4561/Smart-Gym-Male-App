// Member → Attendance: in the gym or not (check out), stats, year heatmap, your timing vs the gym,
// streak milestones (claim rewards), the visit log (export CSV), top zones.
import { useMemo, useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApi } from '../../hooks/useApi';
import { attendanceService } from '../../services/attendanceService';
import { downloadAndShare } from '../../lib/files';
import { formatTime } from '../../utils/format';
import { getLocalized, tl } from '../../i18n';
import { Screen, Card, Txt, Label, Row, Button, Badge, Section, Empty, Loading, Icon, Stat, StatGrid, Progress, C, S, brand } from '../../ui';
import { toast, toastError, confirm } from '../../ui/feedback';

const LEVEL = [C.surfaceContainer, brand(0.25), brand(0.5), brand(0.75), C.primaryContainer];

function Heatmap() {
  const [year, setYear] = useState(new Date().getFullYear());
  const { data, loading } = useApi(() => attendanceService.heatmap(year), [year], { showError: false });
  const weeks = data?.weeks || [];
  return (
    <Card style={{ gap: 8, marginBottom: S.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View><Label color={C.primary}>{tl('Discipline Mapping')}</Label><Txt v="titleMd">{tl('Full Year Attendance Heatmap')}</Txt></View>
        <Row gap={2}>
          <Button small variant="ghost" icon="chevron-left" onPress={() => setYear((y) => y - 1)} />
          <Txt v="labelLg">{year}</Txt>
          <Button small variant="ghost" icon="chevron-right" disabled={year >= new Date().getFullYear()} onPress={() => setYear((y) => y + 1)} />
        </Row>
      </Row>
      {loading ? <Loading /> : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Row gap={2} center={false}>
            {weeks.map((w, i) => (
              <View key={i} style={{ gap: 2 }}>
                {(w.days || w).map((d, j) => <View key={j} style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: d.is_future ? 'transparent' : LEVEL[Math.min(4, d.level || 0)] }} />)}
              </View>
            ))}
          </Row>
        </ScrollView>
      )}
      <Row gap={4}><Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Less')}</Txt>{LEVEL.map((c) => <View key={c} style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: c }} />)}<Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('More')}</Txt></Row>
    </Card>
  );
}

function Hourly({ hourly }) {
  const member = Array.isArray(hourly?.member) ? hourly.member : [];
  const campus = Array.isArray(hourly?.campus) ? hourly.campus : [];
  const maxM = Math.max(1, ...member.map((b) => b.count));
  const maxC = Math.max(1, ...campus.map((b) => b.count));
  const byHour = (list, h) => list.find((b) => b.hour === h)?.count || 0;
  const hours = [...new Set([...member, ...campus].map((b) => b.hour))].sort((a, b) => a - b);
  return (
    <Card style={{ gap: 8, marginBottom: S.md }}>
      <Label color={C.primary}>{tl('Your timing')}</Label>
      <Txt v="titleMd">{tl('Your visits vs gym load')}</Txt>
      <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Bars: when you check in. Line: when everyone checks in.')} · {tl('Last 90 days')}</Txt>
      {!hours.length ? <Txt color={C.onSurfaceVariant}>{tl('Not enough data yet')}</Txt> : (
        <Row gap={2} style={{ alignItems: 'flex-end', height: 110 }}>
          {hours.map((h) => (
            <View key={h} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: 110 }}>
              <View style={{ position: 'absolute', bottom: 14 + (byHour(campus, h) / maxC) * 86, width: 5, height: 5, borderRadius: 3, backgroundColor: C.outline }} />
              <View style={{ width: '70%', height: Math.max(3, (byHour(member, h) / maxM) * 86), backgroundColor: h === hourly.peak_hour ? C.primaryContainer : C.surfaceBright, borderRadius: 2 }} />
              <Txt style={{ fontSize: 8 }} color={C.onSurfaceVariant}>{h}</Txt>
            </View>
          ))}
        </Row>
      )}
      {hourly?.quiet_hour != null ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Quietest time')}: {String(hourly.quiet_hour).padStart(2, '0')}:00</Txt> : null}
    </Card>
  );
}

function Ledger() {
  const [page, setPage] = useState(1);
  const { data, loading } = useApi(() => attendanceService.ledger({ page, per_page: 10 }), [page], { showError: false });
  const rows = data?.results || [];
  const pages = data?.total_pages || 1;
  const exportCsv = async () => { try { await downloadAndShare('/attendance/ledger/export/', `smart-gym-visits.csv`, 'text/csv'); toast.success(tl('Ledger exported')); } catch (e) { toastError(e, tl('Export failed')); } };
  return (
    <Section title={tl('Visit log')} action={<Button small variant="secondary" icon="download" title={tl('Export CSV')} onPress={exportCsv} />}>
      {loading ? <Loading /> : !rows.length ? <Empty icon="history" title={tl('No check-ins yet')} /> : (
        <View style={{ gap: 6 }}>
          {rows.map((r) => (
            <Card key={r.id} style={{ padding: 12, gap: 2 }}>
              <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd">{r.date}</Txt><Badge status={r.status} label={tl(r.status)} /></Row>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{r.entry} → {r.exit || '—'} · {r.duration || '—'}{r.zones ? ` · ${r.zones}` : ''}</Txt>
              {r.volume || r.reps ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{r.volume ? `${r.volume}` : ''}{r.reps ? ` · ${r.reps} ${tl('reps')}` : ''}</Txt> : null}
            </Card>
          ))}
          <Row style={{ justifyContent: 'space-between' }}>
            <Button small variant="ghost" title={tl('Previous')} disabled={page === 1} onPress={() => setPage(page - 1)} />
            <Txt color={C.onSurfaceVariant}>{tl('Page')} {page} / {pages}</Txt>
            <Button small variant="ghost" title={tl('Next')} disabled={page >= pages} onPress={() => setPage(page + 1)} />
          </Row>
        </View>
      )}
    </Section>
  );
}

export default function Attendance() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(0);
  const { data: summary, refetch: refetchSummary, pull, refreshing } = useApi(() => attendanceService.summary(), []);
  const { data: milestones, refetch: refetchMilestones } = useApi(() => attendanceService.milestones(), [], { showError: false });
  const { data: hourly } = useApi(() => attendanceService.hourly(), [], { showError: false });
  const { data: arenas } = useApi(() => attendanceService.arenas(), [], { showError: false });
  const { data: checkIns, refetch: refetchCheckIns } = useApi(() => attendanceService.checkIns(), [], { showError: false });
  const open = useMemo(() => (Array.isArray(checkIns) ? checkIns : checkIns?.results || []).find((c) => !c.check_out_time), [checkIns]);

  const checkOut = async () => {
    if (!(await confirm({ title: tl('Check out'), confirmText: tl('Check out'), message: tl('Check out of the gym now?') }))) return;
    setBusy(true);
    try { const r = await attendanceService.checkOut(open.id); toast.success(tl('Checked out — {0} min session', { 0: r.duration_minutes ?? 0 })); refetchCheckIns(); refetchSummary(); setKey((k) => k + 1); } catch (e) { toastError(e, tl('Check-out failed')); } finally { setBusy(false); }
  };
  const claim = async (id) => { try { await attendanceService.claimMilestone(id); toast.success(tl('Milestone claimed! 🎉')); refetchMilestones(); refetchSummary(); } catch { toast.error(tl('Failed to claim')); } };
  const ms = Array.isArray(milestones) ? milestones : [];
  const zones = Array.isArray(arenas) ? arenas : [];

  return (
    <Screen onRefresh={() => { pull(); refetchCheckIns(); refetchMilestones(); }} refreshing={refreshing}>
      <Card accent={open ? 'good' : undefined} style={{ gap: S.sm, marginBottom: S.md }}>
        <Row gap={8}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: open ? C.success : C.outline }} />
          <Txt v="titleMd" style={{ flex: 1 }}>{open ? tl('In the gym since {0}', { 0: formatTime(open.check_in_time) }) : tl('Not checked in')}</Txt>
        </Row>
        {open ? <Button icon="logout" title={busy ? tl('Checking out…') : tl('Check out')} loading={busy} onPress={checkOut} full />
          : <Button icon="qr-code-2" variant="secondary" title={tl('Show entry pass')} onPress={() => router.push('/member/profile')} full />}
      </Card>

      <StatGrid>
        {[['current_streak', 'local_fire_department', tl('Current Streak'), 'brand'], ['month_check_ins', 'calendar_month', tl('Month Check-Ins')],
          ['workout_hours', 'timer', tl('Workout Hours')], ['prime_window', 'schedule', tl('Prime Window')]].map(([k, icon, label, tone]) => {
          const x = summary?.[k];
          const obj = x && typeof x === 'object';
          return <Stat key={k} icon={icon} tone={tone} label={label} value={obj ? `${x.value ?? '—'}${x.unit ? ` ${x.unit}` : ''}` : (x ?? '—')} hint={obj ? [x.footer, x.footer_right].filter(Boolean).join(' · ') : undefined} />;
        })}
      </StatGrid>

      <Heatmap />
      <Hourly hourly={hourly} />

      <Section title={tl('Milestone Reward Tiers')}>
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 12, marginBottom: 6 }}>{tl('Continuous Streak unlocks automated perks')}</Txt>
        {!ms.length ? <Empty title={tl('No milestones configured')} /> : (
          <View style={{ gap: 6 }}>
            {ms.map((m) => (
              <Card key={m.id} accent={m.status === 'claimed' ? 'good' : m.status === 'active' ? 'brand' : undefined} style={{ gap: 6, opacity: m.status === 'locked' ? 0.6 : 1 }}>
                <Row>
                  <Icon name={m.icon || 'emoji_events'} color={C.primary} />
                  <View style={{ flex: 1 }}><Label>{getLocalized(m, 'tier')}</Label><Txt v="titleMd">{getLocalized(m, 'title')}</Txt></View>
                  <Txt v="labelMd" color={m.status === 'claimed' ? C.success : C.onSurfaceVariant}>{m.status === 'claimed' ? tl('Claimed') : `${m.current_days}/${m.target_days} ${tl('Days')}`}</Txt>
                </Row>
                {m.status === 'claimed' ? <Txt color={C.success}>{tl('Coupon:')} {m.reward_code}</Txt> : null}
                {m.status === 'active' ? <><Progress value={(m.progress || 0) / 100} /><Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Progress (')}{m.progress}%)</Txt></> : null}
                {m.progress >= 100 && m.status !== 'claimed' ? <Button small icon="redeem" title={tl('Claim Reward')} onPress={() => claim(m.id)} /> : null}
              </Card>
            ))}
          </View>
        )}
      </Section>

      <Ledger key={key} />

      {zones.length ? (
        <Section title={tl('Top zones')}>
          <View style={{ gap: S.sm }}>
            {zones.map((a, i) => (
              <Card key={i} style={{ padding: 0, overflow: 'hidden' }}>
                {a.image ? <Image source={{ uri: a.image }} style={{ width: '100%', height: 120 }} /> : null}
                <View style={{ padding: 12, gap: 4 }}>{a.tag ? <Badge label={a.tag} tone="brand" /> : null}<Txt v="titleMd">{a.title}</Txt>{a.description ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{a.description}</Txt> : null}</View>
              </Card>
            ))}
          </View>
        </Section>
      ) : <Txt color={C.onSurfaceVariant} style={{ fontSize: 12, textAlign: 'center' }}>{tl('Start checking in to unlock your top arena zones.')}</Txt>}
    </Screen>
  );
}
