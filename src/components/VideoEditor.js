// Add / edit one machine video (coach portal, and admin → Machines with a fixed machine).
// Basic = free; Advanced / Premium = in some plans or bought (price). Same checks as the server.
import { useState } from 'react';
import { View } from 'react-native';
import { errorMessage, fieldErrors } from '../utils/apiError';
import { tl } from '../i18n';
import { Sheet, Field, Select, Button, Row, Txt, Card, Label, Notice, Badge, C, S } from '../ui';
import { toast, confirm } from '../ui/feedback';
import { BiField, ImageUpload } from './admin/FormKit';
import VideoPlayer from './VideoPlayer';

export const TIERS = [
  ['basic', tl('Basic'), tl('Free for every member.'), 'good'],
  ['advanced', tl('Advanced'), tl('Included with some plans, or bought.'), 'info'],
  ['premium', tl('Premium'), tl('Top plans only, or bought.'), 'warn'],
];
export const TIER_LABEL = Object.fromEntries(TIERS.map(([k, l]) => [k, l]));
export const TIER_TONE = Object.fromEntries(TIERS.map(([k, , , t]) => [k, t]));

function check(f, needsMachine) {
  const e = {};
  if (needsMachine && !f.exercise_id) e.exercise_id = tl('Choose the machine this video is for.');
  const title = (f.title || '').trim();
  if (!title) e.title = tl('Give the video a title.'); else if (title.length < 3 || title.length > 120) e.title = tl('Title must be 3–120 characters.');
  const url = (f.video_url || '').trim();
  if (!url) e.video_url = tl('Paste the link to the video.'); else if (!/^https:\/\/\S+\.\S+/.test(url) || url.length > 200) e.video_url = tl('Use the full link starting with https:// (e.g. YouTube or Vimeo).');
  const mins = Number(f.duration_minutes);
  if (!Number.isInteger(mins) || mins < 1 || mins > 180) e.duration_minutes = tl('Length must be a whole number from 1 to 180 minutes.');
  if (f.tier !== 'basic') {
    const price = Number(f.price);
    if (f.price === '' || f.price == null) e.price = tl('Set a price — Advanced and Premium videos are bought by members.');
    else if (!Number.isFinite(price) || price < 1 || price > 1000) e.price = tl('Price must be from SAR 1 to SAR 1000.');
  }
  if ((f.description || '').length > 2000) e.description = tl('Keep it under 2000 characters.');
  return e;
}

export default function VideoEditor({ video, machines = [], fixedMachine, api, onClose, onSaved }) {
  const [f, setF] = useState({ ...video, duration_minutes: String(video.duration_minutes ?? 5), price: String(video.price ?? '') });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const needsMachine = !f.id && !fixedMachine;
  const set = (k) => (v) => { setF((p) => ({ ...p, [k]: v })); setErrors((x) => ({ ...x, [k]: undefined })); };
  const setKV = (k, v) => set(k)(v);
  const save = async (patch = {}) => {
    setFormError('');
    if (patch.is_active === undefined) {
      const found = check(f, needsMachine);
      if (Object.keys(found).length) { setErrors(found); return; }
    }
    setBusy(true); setErrors({});
    const body = { tier: f.tier, title: (f.title || '').trim(), title_ar: (f.title_ar || '').trim(), video_url: (f.video_url || '').trim(),
      duration_minutes: Number(f.duration_minutes), price: f.tier === 'basic' ? 0 : f.price, description: f.description, description_ar: f.description_ar || '', ...patch };
    try {
      const res = f.id ? await api.update(f.id, body) : await api.add(fixedMachine ? body : { ...body, exercise_id: f.exercise_id }, fixedMachine);
      toast.success(res?.detail ? tl(res.detail) : f.id ? tl('Video saved') : tl('Video added — members can see it now'), { duration: res?.detail ? 6000 : 3000 });
      onSaved(); onClose();
    } catch (err) {
      const fe = fieldErrors(err);
      setErrors(fe);
      setFormError(err?.response?.data?.detail || (!Object.keys(fe).length ? errorMessage(err, tl('Could not save the video')) : ''));
    } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!(await confirm({ title: tl('Delete'), message: tl('Delete “{0}”?', { 0: f.title }), destructive: true }))) return;
    try { await api.remove(f.id); toast.success(tl('Video deleted')); onSaved(); onClose(); } catch (e) { setFormError(errorMessage(e)); }
  };
  return (
    <Sheet visible full title={f.id ? f.title : tl('Add a machine video')} onClose={onClose}
      footer={<Row wrap>
        {f.id ? <Button small variant="danger" title={tl('Delete')} disabled={busy} onPress={remove} /> : null}
        {f.id ? <Button small variant="secondary" title={f.is_active ? tl('Hide') : tl('Show again')} disabled={busy} onPress={() => save({ is_active: !f.is_active })} /> : null}
        <Button small title={busy ? tl('Saving…') : tl('Save')} loading={busy} onPress={() => save()} />
      </Row>}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{f.id ? `${f.exercise || ''} · ${TIER_LABEL[f.tier]}` : tl('Members see it on the machine’s page in the Machine Guide.')}</Txt>
      {formError ? <Notice tone="bad">{formError}</Notice> : null}
      {f.pending_change ? <Notice tone="warn">{tl('A change is waiting for an admin. Members see the current version until then; saving again adds to it.')}</Notice> : null}
      {(f.video_url || '').startsWith('https://') ? <View style={{ marginBottom: S.sm }}><VideoPlayer url={f.video_url} thumbnail={f.thumbnail_url} /></View> : null}
      {f.id && api.thumbnail ? <ImageUpload label={tl('Thumbnail')} url={f.own_thumbnail} onUpload={async (file) => {
        try { const res = await api.thumbnail(f.id, file); toast.success(res?.detail ? tl(res.detail) : tl('Thumbnail updated')); setF((p) => ({ ...p, ...res })); onSaved(); } catch (e) { toast.error(errorMessage(e, tl('Upload failed'))); throw e; }
      }} /> : null}
      {needsMachine ? <Select label={tl('Machine')} value={f.exercise_id} onChange={set('exercise_id')} error={errors.exercise_id} placeholder={tl('Choose a machine')} searchable
        options={machines.map((m) => ({ value: m.id, label: `${m.name}${m.machine_id ? ` (${m.machine_id})` : ''}` }))} /> : null}
      <Label style={{ marginBottom: 6 }}>{tl('Who can watch it')}</Label>
      <View style={{ gap: 6, marginBottom: S.sm, opacity: f.purchases > 0 ? 0.6 : 1 }} pointerEvents={f.purchases > 0 ? 'none' : 'auto'}>
        {TIERS.map(([k, label, hint, tone]) => (
          <Card key={k} onPress={() => { setF((p) => ({ ...p, tier: k })); setErrors((x) => ({ ...x, tier: undefined, price: undefined })); }} accent={f.tier === k ? 'brand' : undefined} style={{ padding: 10, flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Badge label={label} tone={tone} />
            <Txt color={C.onSurfaceVariant} style={{ flex: 1, fontSize: 12 }}>{hint}</Txt>
          </Card>
        ))}
        {f.purchases > 0 ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Members bought this video, so its tier stays the same.')}</Txt> : null}
      </View>
      <BiField label={tl('Title')} form={f} field="title" errors={errors} maxLength={120} placeholder={tl('e.g. Seat height and grip')} onChange={setKV} />
      <Field label={tl('Video link')} value={f.video_url} onChangeText={set('video_url')} error={errors.video_url} keyboardType="url" autoCapitalize="none" placeholder="https://youtu.be/…" />
      <Field label={tl('Length (minutes)')} value={f.duration_minutes} onChangeText={set('duration_minutes')} keyboardType="number-pad" error={errors.duration_minutes} />
      <Field label={f.tier === 'basic' ? tl('Price') : tl('Price to buy it (SAR)')} value={f.tier === 'basic' ? tl('Free') : f.price} editable={f.tier !== 'basic'} onChangeText={set('price')} keyboardType="decimal-pad" placeholder="15" error={errors.price} />
      <BiField label={tl('What members learn (optional)')} form={f} field="description" errors={errors} multiline maxLength={2000} onChange={setKV} />
    </Sheet>
  );
}
