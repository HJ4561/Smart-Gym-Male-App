// Admin → Staff: the team roster (roles, departments, shifts, status), sign-in to their own portals
// (emailed temporary password or a starting password), front-desk modules, reset 2FA, delete.
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApi, useDebounced } from '../../hooks/useApi';
import { useAuth } from '../../context/auth';
import { adminService } from '../../services/adminService';
import { errorMessage, fieldErrors } from '../../utils/apiError';
import { formatDay } from '../../utils/format';
import { isAr, tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Chips, Select, SearchBar, Sheet, Field, Check, Empty, Loading, Avatar, Stat, StatGrid, Notice, Label, IconBtn, LinkText, C, S } from '../../ui';
import DateField from '../../ui/DateField';
import { PhoneField } from '../../components/admin/FormKit';
import { toast, confirm } from '../../ui/feedback';
import ClockLocationCard from '../../components/admin/ClockLocationCard';

const ROLES = [['admin', tl('Admin')], ['manager', tl('Manager')], ['trainer', tl('Trainer')], ['nutritionist', tl('Nutritionist')], ['receptionist', tl('Receptionist')], ['shop_manager', tl('Shop manager')]];
const DEPARTMENTS = [['executive', tl('Executive')], ['operations', tl('Operations')], ['coaching', tl('Coaching')], ['clinical', tl('Clinical')], ['front_desk', tl('Front desk')], ['retail', tl('Shop')], ['facility', tl('Facility')]];
const PORTAL = {
  admin: tl('Signs in to this admin portal — full access.'), manager: tl('Signs in to this admin portal — everything except admins and sign-in security.'),
  trainer: tl('Signs in to the coach portal. Courses and videos need your approval.'), nutritionist: tl('Signs in to the nutritionist portal. Profile changes need your approval.'),
  receptionist: tl('Signs in to the front desk portal — only the modules you tick below.'), shop_manager: tl('Signs in to the shop portal. Orders directly; products, prices and promo codes need your approval.'),
};
const STATUSES = [['active', tl('Active')], ['off_shift', tl('Off shift')], ['on_leave', tl('On leave')], ['suspended', tl('Suspended')]];
const DEFAULT_DEPT = { admin: 'executive', manager: 'operations', trainer: 'coaching', nutritionist: 'clinical', receptionist: 'front_desk', shop_manager: 'retail' };
const NEW = { email: '', first_name: '', last_name: '', phone: '', role: 'receptionist', department: 'front_desk', status: 'active', shift_start: '', shift_end: '', joined_at: '', notes: '', modules: [] };

function StaffEditor({ person, me, isAdmin, onClose, onSaved }) {
  const router = useRouter();
  const isNew = !person.id;
  const isMe = person.id === me?.id;
  const locked = !isAdmin && ['admin', 'manager'].includes(person.role);
  const [f, setF] = useState({ ...person, shift_start: person.shift_start ? String(person.shift_start).slice(0, 5) : '', shift_end: person.shift_end ? String(person.shift_end).slice(0, 5) : '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const roles = isAdmin ? ROLES : ROLES.filter(([r]) => !['admin', 'manager'].includes(r));
  const { data: modules } = useApi(() => adminService.staffModules(), [], { showError: false });
  const toggleModule = (m) => setF((p) => ({ ...p, modules: (p.modules || []).includes(m) ? p.modules.filter((x) => x !== m) : [...(p.modules || []), m] }));
  const save = async () => {
    setBusy(true); setErrors({});
    const body = { first_name: f.first_name, last_name: f.last_name, phone: f.phone, role: f.role, status: f.status, shift_start: f.shift_start || null, shift_end: f.shift_end || null,
      joined_at: f.joined_at || null, notes: f.notes, ...(f.role === 'receptionist' ? { modules: f.modules || [] } : {}), ...(f.password ? { password: f.password } : {}) };
    try {
      const row = isNew ? await adminService.createStaff({ ...body, email: f.email }) : await adminService.updateStaff(person.id, body);
      if (row.warning) toast.error(row.warning, { duration: 8000 });
      else if (f.password) toast.success(tl('Saved — {0} can sign in at {1} with the password you set (they’ll change it on first sign-in).', { 0: row.user_email, 1: '/login' }), { duration: 7000 });
      else if (row.can_sign_in && (isNew || !person.can_sign_in)) toast.success(tl('Saved — sign-in details emailed to {0}', { 0: row.user_email }));
      else toast.success(isNew ? tl('{0} added', { 0: row.user_name }) : tl('Saved'));
      onSaved(); onClose();
    } catch (e) { setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Could not save'))); } finally { setBusy(false); }
  };
  const act = async (fn, okMsg) => { setBusy(true); try { toast.success((await fn()).detail || okMsg, { duration: 7000 }); onSaved(); return true; } catch (e) { toast.error(errorMessage(e)); return false; } finally { setBusy(false); } };
  const remove = async () => {
    if (!(await confirm({ title: tl('Delete'), message: tl('Remove {0} from the team? If they’re also a gym member, their member account stays.', { 0: person.user_name }), destructive: true }))) return;
    if (await act(() => adminService.deleteStaff(person.id))) onClose();
  };
  const reset2fa = async () => {
    if (!(await confirm({ title: tl('Reset 2FA'), message: tl('Turn off 2-step verification for {0}? Use this when they lost their phone. They set it up again at their next sign-in.', { 0: person.user_name }), destructive: true }))) return;
    act(() => adminService.resetStaff2fa(person.id));
  };
  return (
    <Sheet visible full title={isNew ? tl('Add staff') : person.user_name} onClose={onClose}
      footer={locked ? <Button title={tl('Close')} variant="ghost" onPress={onClose} /> : (
        <Row wrap>
          {!isNew && person.status !== 'suspended' ? <Button small variant="secondary" disabled={busy} title={person.can_sign_in ? tl('Reset password by email') : tl('Send sign-in email')} onPress={() => act(() => adminService.sendStaffSignIn(person.id))} /> : null}
          {!isNew && person.two_factor && !isMe ? <Button small variant="secondary" disabled={busy} title={tl('Reset 2FA')} onPress={reset2fa} /> : null}
          {!isNew && !isMe ? <Button small variant="danger" disabled={busy} title={tl('Delete')} onPress={remove} /> : null}
          <Button small title={busy ? tl('Saving…') : tl('Save')} loading={busy} onPress={save} />
        </Row>
      )}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{isNew ? tl('Everyone gets an email to sign in to their own portal (or set a starting password below).') : person.user_email}</Txt>
      {locked ? <Notice tone="warn">{tl('Only an admin can change admins and managers.')}</Notice> : null}
      <View pointerEvents={locked ? 'none' : 'auto'} style={{ opacity: locked ? 0.6 : 1 }}>
        {isNew ? <Field label={tl('Email')} value={f.email} onChangeText={set('email')} error={errors.email} keyboardType="email-address" autoCapitalize="none" hint={tl('If this email already has a member account, it’s moved onto the team.')} /> : null}
        <Row center={false}>
          <Field style={{ flex: 1 }} label={tl('First name')} value={f.first_name} onChangeText={set('first_name')} error={errors.first_name} />
          <Field style={{ flex: 1 }} label={tl('Last name')} value={f.last_name} onChangeText={set('last_name')} error={errors.last_name} />
        </Row>
        <PhoneField value={f.phone} onChange={set('phone')} error={errors.phone} />
        <Select label={tl('Role')} value={f.role} error={errors.role} onChange={isMe ? () => {} : (v) => setF((p) => ({ ...p, role: v, department: DEFAULT_DEPT[v] }))}
          options={(roles.some(([r]) => r === f.role) ? roles : ROLES).map(([v, l]) => ({ value: v, label: l }))} />
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 11, marginTop: -6, marginBottom: S.sm }}>{PORTAL[f.role]}</Txt>
        <Field label={isNew ? tl('Starting password (optional)') : tl('Set a new password (optional)')} value={f.password || ''} onChangeText={set('password')} error={errors.password} autoCapitalize="none"
          placeholder={tl('At least 8 characters, not only numbers')} hint={tl('Leave empty to email them a temporary password instead. Either way they choose their own password at first sign-in.')} />
        <Field label={tl('Department')} value={(DEPARTMENTS.find(([v]) => v === (DEFAULT_DEPT[f.role] || f.department)) || [])[1] || ''} editable={false} hint={tl('Set by the role.')} />
        <Select label={tl('Status')} value={f.status} onChange={isMe ? () => {} : set('status')} error={errors.status} options={STATUSES.map(([v, l]) => ({ value: v, label: l }))} />
        {f.status === 'suspended' ? <Txt color={C.warning} style={{ fontSize: 11, marginTop: -6, marginBottom: S.sm }}>{tl('Suspended accounts can’t sign in.')}</Txt> : null}
        <Row center={false}>
          <DateField style={{ flex: 1 }} mode="time" label={tl('Shift starts (gym time)')} value={f.shift_start} onChange={set('shift_start')} error={errors.shift_start} />
          <DateField style={{ flex: 1 }} mode="time" label={tl('Shift ends')} value={f.shift_end} onChange={set('shift_end')} error={errors.shift_end} />
        </Row>
        <DateField label={tl('Started on')} value={f.joined_at || ''} onChange={set('joined_at')} error={errors.joined_at} />
        <Field label={tl('Notes (staff only)')} value={f.notes} onChangeText={set('notes')} multiline error={errors.notes} />
        {f.role === 'receptionist' ? (
          <Card style={{ gap: 4 }}>
            <Label>{tl('Front desk modules')}</Label>
            <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('They see only the modules you tick. Signup approvals here don’t need your approval.')}</Txt>
            {(modules || []).map((m) => <Check key={m.value} label={isAr ? m.label_ar : tl(m.label)} value={(f.modules || []).includes(m.value)} onChange={() => toggleModule(m.value)} />)}
            {errors.modules ? <Txt color={C.error}>{tl(errors.modules)}</Txt> : null}
          </Card>
        ) : null}
      </View>
      {!isNew && f.role === 'trainer' ? <LinkText style={{ marginTop: S.sm }} onPress={() => { onClose(); router.push('/admin/trainers'); }}>{person.has_trainer_profile ? tl('Edit their trainer profile →') : tl('Set up their trainer profile so members can book them →')}</LinkText> : null}
    </Sheet>
  );
}

export default function AdminStaff() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState(null);
  const q = useDebounced(search);
  const { data, loading, refetch, pull, refreshing } = useApi(() => adminService.staffAdmin({ role: role || undefined, search: q || undefined, status: status || undefined }), [role, q, status]);
  const { data: stats, refetch: refetchStats } = useApi(() => adminService.staffStats(), [], { showError: false });
  const list = Array.isArray(data) ? data : data?.results || [];
  const isAdmin = user?.role === 'admin';
  const saved = () => { refetch(); refetchStats(); };
  const canRemove = (s) => s.id !== user?.id && (isAdmin || !['admin', 'manager'].includes(s.role));
  const remove = async (s) => {
    if (!(await confirm({ title: tl('Delete'), message: tl('Remove {0} from the team? If they’re also a gym member, their member account stays.', { 0: s.user_name }), destructive: true }))) return;
    try { toast.success((await adminService.deleteStaff(s.id)).detail); saved(); } catch (e) { toast.error(errorMessage(e, tl('Could not remove')), { duration: 7000 }); }
  };
  return (
    <Screen onRefresh={() => { pull(); refetchStats(); }} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Your team, their shifts, and who can sign in to this admin portal.')}</Txt>
      <ClockLocationCard />
      <Button small icon="person-add" title={tl('+ Add staff')} onPress={() => setEditing(NEW)} style={{ alignSelf: 'flex-start', marginBottom: S.sm }} />
      <StatGrid>
        <Stat label={tl('Team')} value={stats?.total ?? '—'} />
        <Stat label={tl('On shift now')} value={stats?.on_shift_now ?? '—'} />
        <Stat label={tl('On leave')} value={stats?.on_leave ?? '—'} />
        <Stat label={tl('Hours not set')} value={stats?.hours_not_set ?? '—'} />
        <Stat label={tl('Avg time with us')} value={stats ? tl('{0} yrs', { 0: stats.avg_tenure_years }) : '—'} />
      </StatGrid>
      <Chips value={role} onChange={setRole} options={[['', tl('All roles')], ...ROLES].map(([value, label]) => ({ value, label }))} />
      <Select value={status} onChange={setStatus} allowClear placeholder={tl('Any status')} options={[{ value: 'on_shift', label: tl('On shift now') }, ...STATUSES.map(([v, l]) => ({ value: v, label: l }))]} />
      <SearchBar value={search} onChangeText={setSearch} placeholder={tl('Search name, email, phone…')} />
      {loading ? <Loading /> : !list.length ? <Empty title={search || role || status ? tl('No one matches.') : tl('No staff yet.')} /> : (
        <View style={{ gap: S.sm }}>
          {list.map((s) => (
            <Card key={s.id} onPress={() => setEditing(s)} style={{ gap: 6 }}>
              <Row>
                <Avatar name={s.user_name} size={42} />
                <View style={{ flex: 1 }}>
                  <Txt v="titleMd">{s.user_name}{s.id === user?.id ? ` ${tl('(you)')}` : ''}</Txt>
                  <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }} numberOfLines={1}>{s.user_email}{s.phone ? ` · ${s.phone}` : ''}</Txt>
                </View>
                {canRemove(s) ? <IconBtn icon="delete" color={C.error} size={20} onPress={() => remove(s)} label={tl('Delete {0}', { 0: s.user_name })} /> : null}
              </Row>
              <Row wrap gap={6}>
                <Badge label={tl(s.role_label)} tone="brand" />
                <Badge label={tl(s.department_label)} tone="neutral" />
                <Badge status={s.status} label={tl(s.status_label)} />
                {s.on_shift ? <Badge label={tl('On now')} tone="good" /> : null}
                {s.can_sign_in ? <Badge label={s.two_factor ? tl('2FA') : tl('No 2FA yet')} tone={s.two_factor ? 'good' : 'warn'} /> : null}
              </Row>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>
                {tl('Shift')}: {s.shift_display || '—'} · {tl('Admin sign-in')}: {s.can_sign_in ? (s.last_login ? tl('Last {0}', { 0: formatDay(s.last_login) }) : tl('Invited')) : '—'}
              </Txt>
            </Card>
          ))}
        </View>
      )}
      {editing ? <StaffEditor person={editing} me={user} isAdmin={isAdmin} onClose={() => setEditing(null)} onSaved={saved} /> : null}
    </Screen>
  );
}
