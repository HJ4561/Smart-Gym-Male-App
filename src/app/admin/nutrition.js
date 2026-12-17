// Admin → Nutrition: plans members requested (starter targets until reviewed) — review / adjust,
// meal log, body scans, delete; create a plan for a member; and the nutritionists themselves.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useApi, useDebounced } from '../../hooks/useApi';
import { adminService } from '../../services/adminService';
import PersonEditor from '../../components/admin/PersonEditor';
import { MealLogPanel, ScansPanel, PlanTargets, GOALS } from '../../components/NutritionKit';
import { errorMessage, fieldErrors } from '../../utils/apiError';
import { formatDay } from '../../utils/format';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Chips, Select, SearchBar, Sheet, Field, Empty, Loading, Avatar, Notice, Label, C, S } from '../../ui';
import { toast, confirm } from '../../ui/feedback';

const API = { create: (b) => adminService.createNutritionist(b), update: (id, b) => adminService.updateNutritionist(id, b), upload: (id, f) => adminService.uploadNutritionistPhoto(id, f), remove: (id) => adminService.deleteNutritionist(id) };
const NEW_PERSON = { email: '', first_name: '', last_name: '', phone: '', title: '', credentials: '', bio: '', specialties: [], years_experience: 0, hourly_rate: '', is_verified: false, is_accepting_clients: true, is_active: true };
const STATUSES = [['active', tl('Active')], ['paused', tl('Paused')], ['completed', tl('Completed')], ['archived', tl('Archived')]];

function People() {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const q = useDebounced(search);
  const { data, loading, refetch } = useApi(() => adminService.nutritionists({ search: q || undefined }), [q]);
  const list = Array.isArray(data) ? data : data?.results || [];
  return (
    <>
      <SearchBar value={search} onChangeText={setSearch} />
      <Button small icon="person-add" title={tl('+ Add nutritionist')} onPress={() => setEditing(NEW_PERSON)} style={{ alignSelf: 'flex-start', marginBottom: S.sm }} />
      {loading ? <Loading /> : !list.length ? <Empty title={tl('No nutritionists yet.')} /> : (
        <View style={{ gap: S.sm }}>
          {list.map((n) => (
            <Card key={n.id} onPress={() => setEditing(n)} style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
              <Avatar uri={n.photo_url} name={n.user_name} />
              <View style={{ flex: 1 }}>
                <Txt v="titleMd">{n.user_name}{n.is_verified ? ' ✓' : ''}</Txt>
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{n.title}</Txt>
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('{0} active plans', { 0: n.active_plans })}{!n.is_active ? tl(' · hidden') : !n.is_accepting_clients ? tl(' · not taking clients') : ''}</Txt>
              </View>
            </Card>
          ))}
        </View>
      )}
      {editing ? <PersonEditor person={editing} kind="nutritionist" api={API} onClose={() => setEditing(null)} onSaved={refetch} /> : null}
    </>
  );
}

function NewPlan({ onClose, onSaved }) {
  const [f, setF] = useState({ member_id: '', member_label: '', nutritionist_id: '', goal: 'maintenance', target_calories: '2200', target_protein_g: '150', target_carbs_g: '250', target_fats_g: '70', target_water_ml: '3000', cycle_weeks: '8', notes: '' });
  const [find, setFind] = useState('');
  const search = useDebounced(find);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const { data: people } = useApi(() => adminService.nutritionists(), [], { showError: false });
  const { data: found } = useApi(() => (search.trim().length >= 2 ? adminService.members({ search }) : Promise.resolve(null)), [search], { showError: false });
  const matches = (found?.results || []).slice(0, 8);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const save = async () => {
    setBusy(true); setErrors({});
    try { const row = await adminService.createNutritionPlan({ ...f, member_label: undefined }); toast.success(tl('Plan created — the member has been notified')); onSaved(row); } catch (e) { setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Could not create the plan'))); } finally { setBusy(false); }
  };
  return (
    <Sheet visible full title={tl('New nutrition plan')} onClose={onClose} footer={<Button title={busy ? tl('Saving…') : tl('Create plan')} loading={busy} disabled={!f.member_id || !f.nutritionist_id} onPress={save} full />}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Active at once, with no consultation fee. The member is told.')}</Txt>
      <Label style={{ marginBottom: 6 }}>{tl('Member')}</Label>
      {f.member_id ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', marginBottom: S.sm }}><Txt style={{ flex: 1 }}>{f.member_label}</Txt><Button small variant="ghost" title={tl('Change')} onPress={() => setF((p) => ({ ...p, member_id: '', member_label: '' }))} /></Card>
      ) : (
        <>
          <SearchBar value={find} onChangeText={setFind} placeholder={tl('Search name, email, phone or Iqama…')} />
          {matches.map((m) => (
            <Pressable key={m.id} onPress={() => { setF((p) => ({ ...p, member_id: m.id, member_label: `${m.full_name} · ${m.email}` })); setFind(''); }} style={{ paddingVertical: 8 }}>
              <Txt v="titleMd">{m.full_name} <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>· {m.email}</Txt></Txt>
            </Pressable>
          ))}
          {errors.member_id ? <Txt color={C.error}>{errors.member_id}</Txt> : null}
        </>
      )}
      <Select label={tl('Nutritionist')} value={f.nutritionist_id} onChange={set('nutritionist_id')} placeholder={tl('Choose…')} error={errors.nutritionist_id}
        options={(Array.isArray(people) ? people : people?.results || []).filter((n) => n.is_active).map((n) => ({ value: n.id, label: n.user_name }))} />
      <Select label={tl('Goal')} value={f.goal} onChange={set('goal')} error={errors.goal} options={GOALS.map(([v, l]) => ({ value: v, label: l }))} />
      <PlanTargets f={f} set={set} errors={errors} />
      <Field label={tl('Notes for the member')} value={f.notes} onChangeText={set('notes')} multiline error={errors.notes} />
    </Sheet>
  );
}

function PlanEditor({ plan, onClose, onSaved }) {
  const [f, setF] = useState(plan);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const { data: scans, refetch: refetchScans } = useApi(() => adminService.memberScans(plan.member_id), [plan.member_id], { showError: false });
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const save = async () => {
    setBusy(true); setErrors({});
    try {
      await adminService.updateNutritionPlan(plan.id, { goal: f.goal, status: f.status, target_calories: f.target_calories, target_protein_g: f.target_protein_g, target_carbs_g: f.target_carbs_g, target_fats_g: f.target_fats_g, target_water_ml: f.target_water_ml, cycle_weeks: f.cycle_weeks, notes: f.notes });
      toast.success(tl('Plan saved — the member has been notified')); onSaved(); onClose();
    } catch (e) { setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Could not save the plan'))); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!(await confirm({ title: tl('Delete'), message: tl('Delete {0}’s plan with {1}? Their meal log and scans stay.', { 0: plan.member, 1: plan.nutritionist }), destructive: true }))) return;
    setBusy(true);
    try { await adminService.deleteNutritionPlan(plan.id); toast.success(tl('Plan deleted')); onSaved(); onClose(); } catch (e) { toast.error(errorMessage(e, tl('Could not delete the plan'))); } finally { setBusy(false); }
  };
  return (
    <Sheet visible full title={plan.member} onClose={onClose}
      footer={<Row><Button variant="danger" title={tl('Delete')} disabled={busy} onPress={remove} /><Button style={{ flex: 1 }} title={busy ? tl('Saving…') : plan.reviewed_at ? tl('Save') : tl('Save & mark reviewed')} loading={busy} onPress={save} /></Row>}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('{0} · with {1}', { 0: tl(plan.goal_label), 1: plan.nutritionist })}</Txt>
      {!plan.reviewed_at ? <Notice tone="warn" icon="pending-actions">{tl('Not reviewed yet.')} {tl('The member is on the default targets for “{0}”. Check their meal log below, adjust the numbers, add a note and press “Save & mark reviewed” — they’ll be notified.', { 0: tl(plan.goal_label) })}</Notice> : null}
      <Select label={tl('Goal')} value={f.goal} onChange={set('goal')} error={errors.goal} options={GOALS.map(([v, l]) => ({ value: v, label: l }))} />
      <PlanTargets f={f} set={set} errors={errors} />
      <Select label={tl('Status')} value={f.status} onChange={set('status')} error={errors.status} options={STATUSES.map(([v, l]) => ({ value: v, label: l }))} />
      <Field label={tl('Notes for the member')} value={f.notes} onChangeText={set('notes')} multiline error={errors.notes} />
      <MealLogPanel load={() => adminService.memberMeals(plan.member_id, 14)} deps={[plan.member_id]} targets={f} />
      <ScansPanel scans={Array.isArray(scans) ? scans : []} add={(b) => adminService.addMemberScan(plan.member_id, b)} onAdded={refetchScans} />
    </Sheet>
  );
}

function Plans() {
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);
  const q = useDebounced(search);
  const { data, loading, refetch } = useApi(() => adminService.nutritionPlans({ status, q: q || undefined }), [status, q], { poll: 30000 });
  const list = Array.isArray(data) ? data : data?.results || [];
  return (
    <>
      <Chips value={status} onChange={setStatus} options={[['all', tl('All')], ['to_review', tl('To review')], ['active', tl('Active')]].map(([value, label]) => ({ value, label }))} />
      <SearchBar value={search} onChangeText={setSearch} placeholder={tl('Search member…')} />
      <Button small icon="add" title={tl('+ New plan')} onPress={() => setAdding(true)} style={{ alignSelf: 'flex-start', marginBottom: S.sm }} />
      {loading ? <Loading /> : !list.length ? <Empty title={status === 'to_review' ? tl('Nothing to review — every plan has been checked.') : tl('No plans.')} /> : (
        <View style={{ gap: S.sm }}>
          {list.map((p) => (
            <Card key={p.id} onPress={() => setEditing(p)} style={{ gap: 3 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt v="titleMd" style={{ flex: 1 }}>{p.member}</Txt>
                <Badge label={p.reviewed_at ? tl('Reviewed') : tl('Starter targets')} tone={p.reviewed_at ? 'good' : 'warn'} />
              </Row>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{p.member_email}</Txt>
              <Txt style={{ fontSize: 12 }}>{p.nutritionist} · {tl(p.goal_label)} · {p.target_calories} {tl('kcal ·')} {p.target_protein_g} {tl('g P')}</Txt>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Requested')} {formatDay(p.created_at)}</Txt>
            </Card>
          ))}
        </View>
      )}
      {editing ? <PlanEditor plan={editing} onClose={() => setEditing(null)} onSaved={refetch} /> : null}
      {adding ? <NewPlan onClose={() => setAdding(false)} onSaved={(p) => { setAdding(false); refetch(); setEditing(p); }} /> : null}
    </>
  );
}

export default function AdminNutrition() {
  const [tab, setTab] = useState('plans');
  return (
    <Screen>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Members request a plan from a nutritionist and get starter targets straight away; review them here.')}</Txt>
      <Chips value={tab} onChange={setTab} options={[{ value: 'plans', label: tl('Plans') }, { value: 'people', label: tl('Nutritionists') }]} />
      {tab === 'plans' ? <Plans /> : <People />}
    </Screen>
  );
}
