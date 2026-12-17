// Admin → Membership Plans: plans and prices on the public website and signup.
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { siteContentService as api } from '../../services/siteContentService';
import { errorMessage, fieldErrors } from '../../utils/apiError';
import { formatSAR } from '../../utils/money';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Sheet, Field, Toggle, Empty, Loading, Label, Icon, C, S } from '../../ui';
import { BiField } from '../../components/admin/FormKit';
import { toast, confirm } from '../../ui/feedback';

const NEW = { name: '', display_name: '', display_name_ar: '', description: '', description_ar: '', price_monthly: '', price_annual: '', features: [], features_ar: [], session_limit_minutes: null, video_access: 'basic', is_active: true };
const VIDEO = [['basic', tl('Basic videos only'), tl('Advanced and Premium videos are bought one by one.')], ['advanced', tl('Basic + Advanced videos'), tl('Premium videos are bought one by one.')], ['premium', tl('All videos (Premium)'), tl('Every machine video is included.')]];
const toList = (t) => String(t || '').split('\n').map((s) => s.trim()).filter(Boolean);

function PlanEditor({ plan, onClose, onSaved }) {
  const isNew = !plan.id;
  const [f, setF] = useState({ ...plan, featuresText: (plan.features || []).join('\n'), featuresArText: (plan.features_ar || []).join('\n'), price_monthly: String(plan.price_monthly ?? ''), price_annual: String(plan.price_annual ?? ''), session_limit_minutes: plan.session_limit_minutes == null ? '' : String(plan.session_limit_minutes) });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (v) => { setF((p) => ({ ...p, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };
  const save = async () => {
    setSaving(true); setErrors({});
    const payload = { name: f.name, display_name: f.display_name, display_name_ar: f.display_name_ar, description: f.description, description_ar: f.description_ar, price_monthly: f.price_monthly, price_annual: f.price_annual,
      features: toList(f.featuresText), features_ar: toList(f.featuresArText), session_limit_minutes: f.session_limit_minutes === '' ? null : Number(f.session_limit_minutes), video_access: f.video_access || 'basic', is_active: f.is_active };
    try { if (isNew) await api.createPlan(payload); else await api.updatePlan(plan.id, payload); toast.success(isNew ? tl('Plan added') : tl('Plan saved')); onSaved(); } catch (e) { setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Please fix the highlighted fields.'))); } finally { setSaving(false); }
  };
  const remove = async () => {
    if (!(await confirm({ title: tl('Delete'), message: tl('Delete the plan “{0}”? This can’t be undone.', { 0: plan.display_name }), destructive: true }))) return;
    setSaving(true);
    try { await api.deletePlan(plan.id); toast.success(tl('Plan deleted')); onSaved(); } catch (e) { toast.error(errorMessage(e, tl('Could not delete the plan')), { duration: 7000 }); } finally { setSaving(false); }
  };
  return (
    <Sheet visible full title={isNew ? tl('New plan') : plan.display_name} onClose={onClose}
      footer={<Row>{!isNew ? <Button variant="danger" title={tl('Delete')} disabled={saving} onPress={remove} /> : null}<Button style={{ flex: 1 }} title={saving ? tl('Saving…') : isNew ? tl('Create plan') : tl('Save plan')} loading={saving} onPress={save} /></Row>}>
      <Field label={`${tl('Plan code')} *`} value={f.name} onChangeText={set('name')} editable={isNew} autoCapitalize="none" placeholder={tl('e.g. student')} error={errors.name}
        hint={isNew ? tl('Short, unique, lowercase — used internally.') : tl('Can\'t be changed after creation.')} />
      <BiField label={tl('Plan name')} required form={f} field="display_name" errors={errors} onChange={(k, v) => set(k)(v)} />
      <BiField label={tl('Description')} multiline form={f} field="description" errors={errors} onChange={(k, v) => set(k)(v)} />
      <Row center={false}>
        <Field style={{ flex: 1 }} label={`${tl('Monthly price (SAR)')} *`} value={f.price_monthly} onChangeText={set('price_monthly')} keyboardType="decimal-pad" error={errors.price_monthly} />
        <Field style={{ flex: 1 }} label={`${tl('Yearly price (SAR)')} *`} value={f.price_annual} onChangeText={set('price_annual')} keyboardType="decimal-pad" error={errors.price_annual} />
      </Row>
      <Field label={tl('Max minutes per visit')} value={f.session_limit_minutes} onChangeText={set('session_limit_minutes')} keyboardType="number-pad" placeholder={tl('Unlimited')} error={errors.session_limit_minutes} />
      <Label style={{ marginBottom: 6 }}>{tl('Machine Guide videos included')}</Label>
      <View style={{ gap: 6, marginBottom: S.sm }}>
        {VIDEO.map(([v, label, hint]) => (
          <Card key={v} onPress={() => set('video_access')(v)} accent={(f.video_access || 'basic') === v ? 'brand' : undefined} style={{ padding: 10 }}>
            <Txt v="titleMd">{label}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{hint}</Txt>
          </Card>
        ))}
      </View>
      <Field label={tl('Features (one per line)')} value={f.featuresText} onChangeText={set('featuresText')} multiline error={errors.features} />
      <Field label="الميزات (سطر لكل ميزة)" value={f.featuresArText} onChangeText={set('featuresArText')} multiline inputStyle={{ textAlign: 'right' }} error={errors.features_ar} />
      <Toggle label={tl('Show this plan on the website and signup')} value={!!f.is_active} onChange={set('is_active')} />
    </Sheet>
  );
}

export default function SitePlans() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [version, setVersion] = useState(0);
  const load = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    let alive = true;
    (async () => { setLoading(true); try { const d = await api.plans(); if (alive) setPlans(Array.isArray(d) ? d : d?.results || []); } catch (e) { toast.error(errorMessage(e)); } finally { if (alive) setLoading(false); } })();
    return () => { alive = false; };
  }, [version]);
  return (
    <Screen onRefresh={load} refreshing={false}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Plans and prices on the public website and signup. Price changes apply to new signups only. A plan can be deleted until someone signs up for it; after that, hide it instead.')}</Txt>
      <Button small icon="add" title={tl('Add plan')} onPress={() => setEditing(NEW)} style={{ alignSelf: 'flex-start', marginBottom: S.sm }} />
      {loading ? <Loading /> : !plans.length ? <Empty icon="sell" title={tl('No plans yet.')} /> : (
        <View style={{ gap: S.sm }}>
          {plans.map((p) => {
            const missingAr = !p.display_name_ar || (p.features.length > 0 && (p.features_ar || []).length < p.features.length);
            return (
              <Card key={p.id} onPress={() => setEditing(p)} style={{ gap: 6, opacity: p.is_active ? 1 : 0.7 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}><Txt v="titleLg">{p.display_name}</Txt>{p.display_name_ar ? <Txt color={C.onSurfaceVariant}>{p.display_name_ar}</Txt> : null}<Txt color={C.outline} style={{ fontSize: 11 }}>{p.name}</Txt></View>
                  <Badge icon={p.is_active ? 'visibility' : 'visibility-off'} label={p.is_active ? tl('On website') : tl('Hidden')} tone={p.is_active ? 'good' : 'neutral'} />
                </Row>
                <Row gap={S.lg}>
                  <View><Txt v="titleLg" color={C.primary}>{formatSAR(p.price_monthly)}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('per month')}</Txt></View>
                  <View><Txt v="titleLg">{formatSAR(p.price_annual)}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('per year')}</Txt></View>
                </Row>
                {p.features.length ? p.features.slice(0, 4).map((f) => <Row key={f} gap={6}><Icon name="check" size={14} color={C.success} /><Txt style={{ fontSize: 12, flex: 1 }}>{f}</Txt></Row>) : <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('No features listed yet.')}</Txt>}
                {p.features.length > 4 ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('+{0} more', { 0: p.features.length - 4 })}</Txt> : null}
                <Row wrap gap={4}>
                  <Badge icon="timer" label={p.session_limit_minutes ? tl('{0} min per visit', { 0: p.session_limit_minutes }) : tl('No visit limit')} tone="neutral" />
                  <Badge icon="smart-display" label={VIDEO.find(([v]) => v === (p.video_access || 'basic'))?.[1]} tone="neutral" />
                  <Badge icon="how-to-reg" label={tl(p.registrations === 1 ? '{0} signup' : '{0} signups', { 0: p.registrations })} tone="neutral" />
                  {missingAr ? <Badge icon="translate" label={tl('Arabic missing')} tone="warn" /> : null}
                </Row>
              </Card>
            );
          })}
        </View>
      )}
      {editing ? <PlanEditor plan={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} /> : null}
    </Screen>
  );
}
