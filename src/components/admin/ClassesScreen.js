// Classes timetable (admin console; front desk read-only): by day, search / category / level / coach,
// add / edit / pause / remove a class, price and dates, and its roster (remove someone).
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useApi, useDebounced } from '../../hooks/useApi';
import { adminService } from '../../services/adminService';
import { classesService } from '../../services/classesService';
import { useAuth } from '../../context/auth';
import { canEdit } from '../../utils/roleHome';
import { errorMessage, fieldErrors } from '../../utils/apiError';
import { formatDay } from '../../utils/format';
import { tl, locale } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Chips, Select, SearchBar, Sheet, Field, Toggle, Empty, Loading, Stat, StatGrid, Label, Icon, C, S } from '../../ui';
import DateField from '../../ui/DateField';
import { BiField } from './FormKit';
import { toast, confirm } from '../../ui/feedback';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const CATEGORIES = [['strength', tl('Strength')], ['hiit', tl('HIIT')], ['combat', tl('Combat')], ['mobility', tl('Mobility')], ['endurance', tl('Endurance')], ['olympic', tl('Olympic lifting')], ['recovery', tl('Recovery')]];
const LEVELS = [['all_levels', tl('All levels')], ['beginner', tl('Beginner')], ['intermediate', tl('Intermediate')], ['advanced', tl('Advanced')]];
const NEW = { name: '', name_ar: '', category: 'strength', level: 'all_levels', description: '', description_ar: '', trainer_id: '', day_of_week: 0, start_time: '18:00', duration_minutes: 60, capacity: 12, location: '', is_active: true, price_per_session: '0', full_price: '', starts_on: '', ends_on: '' };
const TODAY = (new Date().getDay() + 6) % 7;

function ClassEditor({ cls, trainers, readOnly, onClose, onSaved }) {
  const isNew = !cls.id;
  const [f, setF] = useState({ ...cls, trainer_id: cls.trainer_id ?? '', full_price: cls.full_price ?? '', starts_on: cls.starts_on || '', ends_on: cls.ends_on || '', duration_minutes: String(cls.duration_minutes ?? 60), capacity: String(cls.capacity ?? 12), price_per_session: String(cls.price_per_session ?? '0'), start_time: String(cls.start_time || '18:00').slice(0, 5) });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const { data: roster, refetch: refetchRoster } = useApi(() => (isNew ? Promise.resolve(null) : classesService.roster(cls.id)), [cls.id], { showError: false });
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const setKV = (k, v) => set(k)(v);
  const save = async () => {
    setBusy(true); setErrors({});
    const body = { name: f.name, name_ar: f.name_ar || '', category: f.category, level: f.level, description: f.description, description_ar: f.description_ar || '', trainer_id: f.trainer_id || null,
      day_of_week: Number(f.day_of_week), start_time: f.start_time, duration_minutes: Number(f.duration_minutes), capacity: Number(f.capacity), location: f.location, location_ar: f.location_ar || '',
      is_active: f.is_active, price_per_session: f.price_per_session || 0, full_price: f.full_price === '' ? null : f.full_price, starts_on: f.starts_on || null, ends_on: f.ends_on || null };
    try { await (isNew ? classesService.create(body) : classesService.update(cls.id, body)); toast.success(isNew ? tl('Class added — members can book it now') : tl('Class saved')); onSaved(); onClose(); } catch (e) {
      setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Could not save the class')));
    } finally { setBusy(false); }
  };
  const remove = async () => {
    const n = (cls.booked || 0) + (cls.waitlisted || 0);
    if (!(await confirm({ title: tl('Remove'), message: tl('Remove {0} from the timetable?{1}', { 0: cls.name, 1: n ? ` ${tl('{0} booked/waitlisted members will be notified.', { 0: n })}` : '' }), destructive: true }))) return;
    try { await classesService.remove(cls.id); toast.success(tl('Class removed')); onSaved(); onClose(); } catch (e) { toast.error(errorMessage(e, tl('Could not remove the class'))); }
  };
  const kick = async (p) => {
    if (!(await confirm({ title: tl('Remove'), message: tl('Remove {0} from this class? They’ll be notified.', { 0: p.name }), destructive: true }))) return;
    try { toast.success((await classesService.removeFromRoster(cls.id, p.id)).detail); refetchRoster(); onSaved(); } catch (e) { toast.error(errorMessage(e, tl('Could not remove them'))); }
  };
  const people = roster?.roster || [];
  const singles = roster?.sessions || [];
  return (
    <Sheet visible full title={isNew ? tl('Add class') : cls.name} onClose={onClose}
      footer={readOnly ? null : <Row>{!isNew ? <Button variant="danger" title={tl('Remove')} onPress={remove} /> : null}<Button style={{ flex: 1 }} title={busy ? tl('Saving…') : tl('Save')} loading={busy} onPress={save} /></Row>}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{isNew ? tl('Repeats every week at the same time.') : tl('{0}s {1}–{2} · {3}/{4} booked', { 0: tl(cls.day), 1: cls.start_time, 2: cls.end_time, 3: cls.booked, 4: cls.capacity })}</Txt>
      <View pointerEvents={readOnly ? 'none' : 'auto'}>
        <BiField label={tl('Name')} form={f} field="name" errors={errors} required maxLength={120} placeholder={tl('Morning HIIT')} onChange={setKV} />
        <Select label={tl('Day')} value={Number(f.day_of_week)} onChange={(v) => set('day_of_week')(Number(v))} error={errors.day_of_week} options={DAYS.map((d, i) => ({ value: i, label: tl(d) }))} />
        <Row center={false}>
          <DateField style={{ flex: 1 }} mode="time" label={tl('Starts (gym time)')} value={f.start_time} onChange={set('start_time')} clearable={false} error={errors.start_time} />
          <Field style={{ flex: 1 }} label={tl('Length (minutes)')} value={f.duration_minutes} onChangeText={set('duration_minutes')} keyboardType="number-pad" error={errors.duration_minutes} />
        </Row>
        <Field label={tl('Spots')} value={f.capacity} onChangeText={set('capacity')} keyboardType="number-pad" error={errors.capacity} />
        <Row center={false}>
          <Select style={{ flex: 1 }} label={tl('Category')} value={f.category} onChange={set('category')} error={errors.category} options={CATEGORIES.map(([v, l]) => ({ value: v, label: l }))} />
          <Select style={{ flex: 1 }} label={tl('Level')} value={f.level} onChange={set('level')} error={errors.level} options={LEVELS.map(([v, l]) => ({ value: v, label: l }))} />
        </Row>
        <Select label={tl('Trainer')} value={f.trainer_id} onChange={set('trainer_id')} allowClear placeholder={tl('No trainer')} error={errors.trainer_id}
          options={[...(readOnly && cls.trainer_id ? [{ value: cls.trainer_id, label: cls.trainer }] : []), ...trainers.map((t) => ({ value: t.id, label: t.user_name }))]} />
        <BiField label={tl('Room')} form={f} field="location" errors={errors} maxLength={100} placeholder={tl('Studio 1')} onChange={setKV} />
        <BiField label={tl('Description')} form={f} field="description" errors={errors} multiline maxLength={2000} onChange={setKV} />
        <Card style={{ gap: 4, marginBottom: S.sm }}>
          <Label>{tl('Price and dates')}</Label>
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Leave the price at 0 for a free class. A paid class is locked for members until they pay — per session, or for the whole class if it has a last day.')}</Txt>
          <Field label={tl('Price per session (SAR)')} value={f.price_per_session} onChangeText={set('price_per_session')} keyboardType="decimal-pad" error={errors.price_per_session} />
          <Field label={tl('Whole-class price (SAR, optional)')} value={String(f.full_price ?? '')} onChangeText={set('full_price')} keyboardType="decimal-pad" placeholder={tl('Empty = per-session price × sessions left')} error={errors.full_price} />
          <Row center={false}>
            <DateField style={{ flex: 1 }} label={tl('First day (optional)')} value={f.starts_on} onChange={set('starts_on')} error={errors.starts_on} />
            <DateField style={{ flex: 1 }} label={tl('Last day (optional)')} value={f.ends_on} onChange={set('ends_on')} error={errors.ends_on} />
          </Row>
        </Card>
        <Toggle label={tl('On the timetable')} hint={tl('Untick to pause it: members keep their spots but can’t see or book it until you turn it back on.')} value={!!f.is_active} onChange={set('is_active')} />
      </View>
      {!isNew ? (
        <View style={{ gap: 6, marginTop: S.md }}>
          <Txt v="titleLg">{tl('Roster (')}{people.filter((p) => p.status === 'booked').length} {tl('booked,')} {people.filter((p) => p.status === 'waitlist').length} {tl('waiting)')}</Txt>
          {!people.length ? <Txt color={C.onSurfaceVariant}>{tl('Nobody has booked yet.')}</Txt> : people.map((p) => (
            <Card key={p.id} style={{ padding: 10, flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
              <View style={{ flex: 1 }}><Txt v="titleMd">{p.name}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{p.email} {tl('· since')} {formatDay(p.since)}</Txt></View>
              <Badge label={p.status === 'booked' ? tl('Booked') : tl('Waitlist')} tone={p.status === 'booked' ? 'good' : 'warn'} />
              {!readOnly ? <Button small variant="ghost" title={tl('Remove')} onPress={() => kick(p)} /> : null}
            </Card>
          ))}
          {singles.length ? <Label>{tl('Single sessions paid ({0})', { 0: singles.length })}</Label> : null}
          {singles.map((s) => <Txt key={s.id} style={{ fontSize: 12 }}>{s.name} · {new Date(`${s.date}T12:00:00`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })} · SAR {s.amount}</Txt>)}
        </View>
      ) : null}
    </Sheet>
  );
}

export default function ClassesScreen() {
  const edit = canEdit(useAuth().user);
  const [paused, setPaused] = useState(false);
  const [editing, setEditing] = useState(null);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [level, setLevel] = useState('');
  const [coach, setCoach] = useState('');
  const [day, setDay] = useState(TODAY);
  const search = useDebounced(q);
  const { data, loading, refetch, pull, refreshing } = useApi(() => classesService.adminList({ include_paused: paused ? 1 : undefined, q: search || undefined, category: category || undefined, level: level || undefined, trainer: coach || undefined }), [paused, search, category, level, coach], { poll: 60000 });
  const { data: everything } = useApi(() => classesService.adminList({ include_paused: 1 }), [], { showError: false });
  const { data: stats, refetch: refetchStats } = useApi(() => classesService.stats(), [], { showError: false });
  const { data: trainers } = useApi(() => (edit ? adminService.trainersAdmin() : Promise.resolve([])), [edit], { showError: false });
  const list = Array.isArray(data) ? data : [];
  const coaches = useMemo(() => [...new Map((Array.isArray(everything) ? everything : []).filter((c) => c.trainer_id).map((c) => [c.trainer_id, c.trainer])).entries()], [everything]);
  const saved = () => { refetch(); refetchStats(); };
  const shown = list.filter((c) => c.day_of_week === day).sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));
  return (
    <Screen onRefresh={() => { pull(); refetchStats(); }} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Weekly timetable (gym time). Members book a standing spot from their portal.')}</Txt>
      <Row style={{ justifyContent: 'space-between', marginBottom: S.sm }}>
        <Toggle label={tl('Show paused')} value={paused} onChange={setPaused} />
        {edit ? <Button small icon="add" title={tl('+ Add class')} onPress={() => setEditing({ ...NEW, day_of_week: day })} /> : null}
      </Row>
      <StatGrid>
        <Stat label={tl('Classes a week')} value={stats?.total_classes ?? '—'} />
        <Stat label={tl('Spots booked')} value={stats?.active_enrollments ?? '—'} />
        <Stat label={tl('Fill rate')} value={stats ? `${stats.fill_rate}%` : '—'} />
        <Stat label={tl('Full classes')} value={stats?.full_classes ?? '—'} />
        <Stat label={tl('On waitlists')} value={stats?.waitlisted ?? '—'} />
        <Stat label={tl('Members booked')} value={stats?.members_booked ?? '—'} />
      </StatGrid>
      <SearchBar value={q} onChangeText={setQ} placeholder={tl('Search class, coach or room…')} />
      <Row center={false}>
        <Select style={{ flex: 1 }} value={category} onChange={setCategory} allowClear placeholder={tl('All categories')} options={CATEGORIES.map(([v, l]) => ({ value: v, label: l }))} />
        <Select style={{ flex: 1 }} value={level} onChange={setLevel} allowClear placeholder={tl('All levels')} options={LEVELS.map(([v, l]) => ({ value: v, label: l }))} />
      </Row>
      <Select value={coach} onChange={setCoach} allowClear placeholder={tl('All coaches')} options={coaches.map(([id, name]) => ({ value: String(id), label: name }))} />
      <Chips value={day} onChange={setDay} options={DAYS.map((d, i) => ({ value: i, label: tl(d).slice(0, 3), count: list.filter((c) => c.day_of_week === i).length || undefined }))} />
      {loading ? <Loading /> : !list.length ? <Empty icon="event" title={tl('No classes on the timetable yet.')} action={edit ? <Button title={tl('Add the first class')} onPress={() => setEditing(NEW)} /> : null} />
        : !shown.length ? <Empty icon="event" title={tl('No classes on {0}.', { 0: tl(DAYS[day]) })} /> : (
          <View style={{ gap: S.sm }}>
            {shown.map((c) => (
              <Card key={c.id} onPress={() => setEditing(c)} style={{ gap: 4, opacity: c.is_active ? 1 : 0.6 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt v="labelLg" color={C.primary}>{c.start_time}{c.end_time ? `–${c.end_time}` : ''}</Txt>
                  {c.is_paid ? <Badge icon="lock" label={tl('SAR {0}/session', { 0: Number(c.price_per_session) })} tone="warn" /> : null}
                </Row>
                <Txt v="titleMd">{c.name}</Txt>
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{c.trainer || tl('No trainer')}{c.location ? ` · ${c.location}` : ''}</Txt>
                <Row gap={6}>
                  <Icon name="groups" size={16} />
                  <Txt style={{ fontSize: 12 }}>{c.booked}/{c.capacity}{c.waitlisted > 0 ? tl(' · {0} waiting', { 0: c.waitlisted }) : ''}{!c.is_active ? tl(' · paused') : ''}</Txt>
                </Row>
              </Card>
            ))}
          </View>
        )}
      {editing ? <ClassEditor cls={editing} trainers={Array.isArray(trainers) ? trainers : trainers?.results || []} readOnly={!edit} onClose={() => setEditing(null)} onSaved={saved} /> : null}
    </Screen>
  );
}
