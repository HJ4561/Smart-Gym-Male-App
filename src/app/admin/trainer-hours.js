// Admin → Trainer Hours: each trainer's weekly 1:1 booking hours, rate and switches; the sessions
// members booked (completed / no-show / delay-move-edit / cancel with refund).
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { opsService as api } from '../../services/opsService';
import { useDebounced } from '../../hooks/useApi';
import { errorMessage, fieldErrors } from '../../utils/apiError';
import { formatDateTime } from '../../utils/format';
import { tl } from '../../i18n';
import HoursEditor, { hoursSummary } from '../../components/HoursEditor';
import SessionChange from '../../components/SessionChange';
import { Screen, Card, Txt, Row, Button, Badge, Chips, Select, SearchBar, Sheet, Field, Toggle, Empty, Loading, C, S } from '../../ui';
import DateField from '../../ui/DateField';
import { toast, confirm } from '../../ui/feedback';

export default function TrainerHours() {
  const [tab, setTab] = useState('hours');
  const [trainers, setTrainers] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [scope, setScope] = useState('upcoming');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [changing, setChanging] = useState(null);
  const [q, setQ] = useState('');
  const [state, setState] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(0);
  const search = useDebounced(q);
  const quiet = useRef(false);
  const load = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => { const id = setInterval(() => { quiet.current = true; load(); }, 30000); return () => clearInterval(id); }, [load]);
  useEffect(() => {
    let alive = true;
    const bg = quiet.current; quiet.current = false;
    (async () => {
      if (!bg) setLoading(true);
      try {
        const [t, s] = await Promise.all([
          api.trainerHours({ q: tab === 'hours' ? search || undefined : undefined }),
          api.trainerSessions({ scope, q: tab === 'sessions' ? search || undefined : undefined, status: state || undefined, from: from || undefined, to: to || undefined }),
        ]);
        if (!alive) return;
        setTrainers(Array.isArray(t) ? t : t?.results || []);
        setSessions(Array.isArray(s) ? s : s?.results || []);
      } catch (e) { if (!bg) toast.error(errorMessage(e)); } finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [scope, version, tab, search, state, from, to]);
  const save = async () => {
    setSaving(true); setErrors({});
    try {
      await api.saveTrainerHours(editing.id, { hourly_rate: editing.hourly_rate, is_accepting_clients: editing.is_accepting_clients, offers_1on1: editing.offers_1on1, windows: editing.windows.map(({ day_of_week, start_time, end_time }) => ({ day_of_week, start_time, end_time })) });
      toast.success(tl('{0} saved', { 0: editing.name })); setEditing(null); load();
    } catch (e) { setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Fix the highlighted hours'))); } finally { setSaving(false); }
  };
  const setStatus = async (s, status) => {
    const msg = status === 'cancelled' ? tl('Cancel {0}\'s session? SAR {1} goes back to their locker credit.', { 0: s.member?.name, 1: s.amount_charged }) : status === 'no_show' ? tl('Mark this session as a no-show?') : tl('Mark this session as completed?');
    if (!(await confirm({ title: tl('Are you sure?'), message: msg, destructive: status === 'cancelled' }))) return;
    try { await api.setSessionStatus(s.id, status); toast.success(tl('Updated')); load(); } catch (e) { toast.error(errorMessage(e)); }
  };
  return (
    <Screen onRefresh={load} refreshing={false}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Weekly hours members can book 1:1 sessions in (60-minute slots, gym local time), each trainer\'s hourly rate, and the sessions booked so far.')}</Txt>
      <Chips value={tab} onChange={setTab} options={[{ value: 'hours', label: tl('Booking hours') }, { value: 'sessions', label: tl('Booked sessions') }]} />
      <SearchBar value={q} onChangeText={setQ} placeholder={tab === 'hours' ? tl('Search coaches…') : tl('Search coach, member or focus…')} />
      {tab === 'sessions' ? (
        <>
          <Chips value={scope} onChange={setScope} options={[{ value: 'upcoming', label: tl('Upcoming') }, { value: 'past', label: tl('Past') }]} />
          <Select value={state} onChange={setState} allowClear placeholder={tl('Any status')} options={['scheduled', 'completed', 'no_show', 'cancelled'].map((v) => ({ value: v, label: tl(v) }))} />
          <Row center={false}>
            <DateField style={{ flex: 1 }} label={tl('From')} value={from} onChange={setFrom} />
            <DateField style={{ flex: 1 }} label={tl('To')} value={to} onChange={setTo} />
          </Row>
        </>
      ) : null}
      {loading ? <Loading /> : tab === 'hours' ? (!trainers.length ? <Empty title={tl('No trainers yet.')} /> : (
        <View style={{ gap: S.sm }}>
          {trainers.map((t) => (
            <Card key={t.id} style={{ gap: 4 }}>
              <Txt v="titleMd">{t.name} <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>· {t.title}</Txt></Txt>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{hoursSummary(t.windows)}</Txt>
              <Row wrap gap={4}>
                <Badge label={tl('SAR {0} / hour', { 0: t.hourly_rate })} tone="brand" />
                {!t.is_accepting_clients ? <Badge label={tl('Not accepting clients')} tone="warn" /> : null}
                {!t.offers_1on1 ? <Badge label={tl('No 1:1')} tone="neutral" /> : null}
                <Badge label={tl('{0} upcoming sessions', { 0: t.upcoming_sessions })} tone="neutral" />
              </Row>
              <Button small variant="secondary" icon="schedule" title={tl('Edit hours')} onPress={() => { setErrors({}); setEditing({ ...t, hourly_rate: String(t.hourly_rate ?? ''), windows: t.windows.map((w) => ({ ...w })) }); }} style={{ alignSelf: 'flex-start' }} />
            </Card>
          ))}
        </View>
      )) : (!sessions.length ? <Empty title={tl('No sessions.')} /> : (
        <View style={{ gap: S.sm }}>
          {sessions.map((s) => (
            <Card key={s.id} style={{ gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd">{formatDateTime(s.scheduled_at)}</Txt><Badge status={s.status} label={tl(String(s.status).replace('_', ' '))} /></Row>
              <Txt>{s.trainer?.name} → {s.member?.name} <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>· {s.member?.email}</Txt></Txt>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{s.focus_area || '—'}{s.notes ? ` · ${s.notes}` : ''}</Txt>
              {s.status === 'scheduled' ? (
                <Row wrap>
                  <Button small variant="success" title={tl('Completed')} onPress={() => setStatus(s, 'completed')} />
                  <Button small variant="secondary" title={tl('No-show')} onPress={() => setStatus(s, 'no_show')} />
                  <Button small variant="secondary" title={tl('Delay / move / edit')} onPress={() => setChanging(s)} />
                  <Button small variant="danger" title={tl('Cancel')} onPress={() => setStatus(s, 'cancelled')} />
                </Row>
              ) : null}
            </Card>
          ))}
        </View>
      ))}
      {changing ? <SessionChange s={changing} change={(body) => api.changeSession(changing.id, body)} onClose={() => setChanging(null)} onSaved={() => { setChanging(null); load(); }} /> : null}
      <Sheet visible={!!editing} full title={editing ? tl('{0} — booking hours', { 0: editing.name }) : ''} onClose={() => setEditing(null)}
        footer={<Button title={saving ? tl('Saving…') : tl('Save')} loading={saving} onPress={save} full />}>
        {editing ? (
          <>
            <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Members can book 60-minute slots inside these hours.')}</Txt>
            <Field label={tl('Hourly rate (SAR)')} value={editing.hourly_rate} onChangeText={(v) => setEditing({ ...editing, hourly_rate: v })} keyboardType="decimal-pad" error={errors.hourly_rate} />
            <Toggle label={tl('Accepting clients')} value={editing.is_accepting_clients} onChange={(v) => setEditing({ ...editing, is_accepting_clients: v })} />
            <Toggle label={tl('Offers 1:1')} value={editing.offers_1on1} onChange={(v) => setEditing({ ...editing, offers_1on1: v })} />
            <HoursEditor windows={editing.windows} onChange={(w) => setEditing({ ...editing, windows: w })} errors={errors} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}
