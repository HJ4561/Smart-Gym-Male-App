// One course editor for the admin console and the coach portal.
//  · admin: picks the coach, publishes / sends back with a note / archives, featured + plan toggles.
//  · coach: writes drafts, sends them for review; once published, title and price are the gym's.
import { useState } from 'react';
import { View } from 'react-native';
import { errorMessage, fieldErrors } from '../utils/apiError';
import { tl } from '../i18n';
import { COURSE_CATEGORIES, LEVELS, categoryLabel } from '../utils/courseOptions';
import { Sheet, Field, Select, Toggle, Button, Row, Txt, Card, Label, Notice, IconBtn, C, S } from '../ui';
import { toast, confirm } from '../ui/feedback';
import { BiField, ImageUpload } from './admin/FormKit';

export const NEW_COURSE = {
  title: '', subtitle: '', description: '', category: '', level: 'all_levels', trainer_id: '', duration_weeks: 8,
  days_per_week: 3, estimated_minutes_per_session: 60, price: '0', is_included_with_pro: false, is_featured: false,
  promo_video_url: '', status: 'draft', status_label: 'Draft', total_enrolled: 0, modules: [], review_note: '',
};

export default function CourseEditor({ course, mode = 'admin', api, trainers = [], categories = COURSE_CATEGORIES, onClose, onSaved }) {
  const admin = mode === 'admin';
  const [f, setF] = useState(() => ({ ...course, modules: course.modules || [], trainer_id: course.trainer_id || trainers[0]?.id || '' }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const setKV = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const setLesson = (i, k, v) => setF((p) => ({ ...p, modules: p.modules.map((m, j) => (j === i ? { ...m, [k]: v } : m)) }));
  const move = (i, d) => setF((p) => { const m = [...p.modules]; [m[i], m[i + d]] = [m[i + d], m[i]]; return { ...p, modules: m }; });
  const lockedLive = !admin && f.status === 'published';
  const lockedReview = !admin && f.status === 'pending';

  const body = () => {
    const b = {
      title: f.title, subtitle: f.subtitle, description: f.description, category: f.category, level: f.level,
      title_ar: f.title_ar || '', subtitle_ar: f.subtitle_ar || '', description_ar: f.description_ar || '',
      duration_weeks: Number(f.duration_weeks), days_per_week: Number(f.days_per_week), estimated_minutes_per_session: Number(f.estimated_minutes_per_session),
      price: f.price || 0, promo_video_url: f.promo_video_url,
      modules: f.modules.map(({ id, title, title_ar, description, description_ar, week_number, day_number, duration_minutes, video_url, pdf_url }) => ({
        id, title, title_ar: title_ar || '', description, description_ar: description_ar || '', week_number: Number(week_number), day_number: Number(day_number),
        duration_minutes: Number(duration_minutes), video_url, pdf_url })),
    };
    if (admin) Object.assign(b, { trainer_id: f.trainer_id, is_included_with_pro: f.is_included_with_pro, is_featured: f.is_featured });
    return b;
  };
  const run = async (fn, done) => {
    setBusy(true); setErrors({});
    try { const row = await fn(); setF((p) => ({ ...p, ...row })); toast.success(done(row)); onSaved?.(); return row; } catch (e) {
      setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Could not save the course'))); return null;
    } finally { setBusy(false); }
  };
  const save = (status) => run(() => (f.id ? api.update(f.id, admin && status ? { ...body(), status } : body()) : api.create(body())),
    (row) => (f.id && status && status !== f.status ? tl('Course {0}', { 0: String(row.status_label || '').toLowerCase() }) : tl('Course saved')));
  const submit = async () => { const saved = await save(); if (saved) await run(() => api.submit(saved.id), () => tl('Sent to the gym for review')); };
  const sendBack = () => run(() => api.update(f.id, { status: 'draft', review_note: note }), () => tl('Sent back to the coach')).then((row) => row && setNote(null));
  const remove = async () => {
    if (!(await confirm({ title: tl('Delete'), message: tl('Delete “{0}”? This can’t be undone.', { 0: f.title }), destructive: true, confirmText: tl('Delete') }))) return;
    try { await api.remove(f.id); toast.success(tl('Course deleted')); onSaved?.(); onClose(); } catch (e) { toast.error(errorMessage(e, tl('Could not delete the course'))); }
  };
  const upload = async (file) => {
    try { const row = await api.upload(f.id, file); setF((p) => ({ ...p, cover_image_url: row.cover_image_url })); toast.success(tl('Cover updated')); onSaved?.(); } catch (e) { toast.error(errorMessage(e, tl('Upload failed'))); throw e; }
  };
  const subtitle = f.id ? tl('{0} · {1} enrolled', { 0: tl(f.status_label), 1: f.total_enrolled })
    : admin ? tl('Saved as a draft — members see it once you publish.') : tl('Saved as a draft. Send it for review when it’s ready — the gym publishes it.');

  return (
    <Sheet visible full title={f.id ? f.title : tl('New course')} onClose={onClose}
      footer={(
        <Row wrap>
          {f.id && !lockedReview ? <Button small variant="danger" title={tl('Delete')} onPress={remove} /> : null}
          {admin && f.id && f.status === 'pending' && note === null ? <Button small variant="secondary" title={tl('Send back')} disabled={busy} onPress={() => setNote('')} /> : null}
          {admin && f.id && f.status === 'published' ? <Button small variant="secondary" title={tl('Archive')} disabled={busy} onPress={() => save('archived')} /> : null}
          {admin && f.id && f.status === 'archived' ? <Button small variant="secondary" title={tl('Back to draft')} disabled={busy} onPress={() => save('draft')} /> : null}
          {!lockedReview ? <Button small title={busy ? tl('Saving…') : tl('Save')} loading={busy} onPress={() => save()} /> : null}
          {admin && f.id && f.status !== 'published' ? <Button small variant="success" title={tl('Publish')} disabled={busy} onPress={() => save('published')} /> : null}
          {!admin && ['draft', 'archived'].includes(f.status) ? <Button small variant="success" title={tl('Send for review')} disabled={busy} onPress={submit} /> : null}
        </Row>
      )}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{subtitle}</Txt>
      {lockedReview ? <Notice tone="warn">{tl('Waiting for the gym to review it. You can edit it again if they send it back.')}</Notice> : null}
      {f.review_note && f.status === 'draft' ? <Notice tone="warn" icon="rate-review">{tl('Changes requested by the gym')}: {f.review_note}</Notice> : null}
      {note !== null ? (
        <Card style={{ marginBottom: S.sm }}>
          <Field label={tl('What should the coach change?')} value={note} onChangeText={setNote} multiline error={errors.review_note} autoFocus />
          <Row><Button small variant="ghost" title={tl('Cancel')} onPress={() => setNote(null)} /><Button small title={tl('Send back to coach')} disabled={busy || !note.trim()} onPress={sendBack} /></Row>
        </Card>
      ) : null}
      {f.id ? <ImageUpload label={tl('Cover')} url={f.cover_image_url} onUpload={upload} /> : <Notice>{tl('You can add a cover image after the first save.')}</Notice>}
      <View pointerEvents={lockedReview ? 'none' : 'auto'} style={{ opacity: lockedReview ? 0.6 : 1 }}>
        <BiField label={tl('Title')} form={f} field="title" errors={errors} required maxLength={120} readOnly={lockedLive} onChange={setKV}
          hint={lockedLive ? tl('The gym changes the title of a live course.') : undefined} />
        <BiField label={tl('Subtitle')} form={f} field="subtitle" errors={errors} maxLength={200} onChange={setKV} />
        <BiField label={tl('Description')} form={f} field="description" errors={errors} multiline required onChange={setKV} />
        {admin ? <Select label={tl('Trainer')} value={f.trainer_id} onChange={set('trainer_id')} error={errors.trainer_id}
          options={trainers.map((t) => ({ value: t.id, label: `${t.user_name}${t.is_active ? '' : tl(' (hidden)')}` }))} /> : null}
        <Select label={tl('Category')} value={f.category} onChange={set('category')} error={errors.category} placeholder={tl('Choose a category')} options={categories.map((c) => ({ value: c, label: categoryLabel(c) }))} />
        <Select label={tl('Level')} value={f.level} onChange={set('level')} error={errors.level} options={LEVELS.map(([v, l]) => ({ value: v, label: l }))} />
        <Field label={tl('Price (SAR, 0 = free)')} value={String(f.price ?? '')} onChangeText={set('price')} keyboardType="decimal-pad" editable={!lockedLive} error={errors.price} />
        <Row center={false}>
          <Field style={{ flex: 1 }} label={tl('Weeks')} value={String(f.duration_weeks ?? '')} onChangeText={set('duration_weeks')} keyboardType="number-pad" error={errors.duration_weeks} />
          <Field style={{ flex: 1 }} label={tl('Days per week')} value={String(f.days_per_week ?? '')} onChangeText={set('days_per_week')} keyboardType="number-pad" error={errors.days_per_week} />
        </Row>
        <Field label={tl('Minutes per session')} value={String(f.estimated_minutes_per_session ?? '')} onChangeText={set('estimated_minutes_per_session')} keyboardType="number-pad" error={errors.estimated_minutes_per_session} />
        <Field label={tl('Promo video link')} value={f.promo_video_url} onChangeText={set('promo_video_url')} placeholder="https://…" autoCapitalize="none" error={errors.promo_video_url} />
      </View>
      {admin ? (
        <>
          <Toggle label={tl('Included with plans that include courses')} hint={tl('Those members enrol without paying.')} value={f.is_included_with_pro} onChange={set('is_included_with_pro')} />
          <Toggle label={tl('Featured')} hint={tl('Shown first in the member portal.')} value={f.is_featured} onChange={set('is_featured')} />
        </>
      ) : null}
      <View pointerEvents={lockedReview ? 'none' : 'auto'} style={{ opacity: lockedReview ? 0.6 : 1, marginTop: S.sm }}>
        <Row style={{ justifyContent: 'space-between', marginBottom: S.sm }}>
          <Txt v="titleLg">{tl('Lessons ({0})', { 0: f.modules.length })}</Txt>
          <Button small icon="add" title={tl('+ Add lesson')} onPress={() => setF((p) => ({ ...p, modules: [...p.modules, { title: '', description: '', week_number: 1, day_number: 1, duration_minutes: 30, video_url: '', pdf_url: '' }] }))} />
        </Row>
        {errors.modules ? <Txt color={C.error}>{typeof errors.modules === 'string' ? errors.modules : JSON.stringify(errors.modules)}</Txt> : null}
        {!f.modules.length ? <Txt color={C.onSurfaceVariant}>{tl('A course needs at least one lesson before it can be published.')}</Txt> : null}
        {f.modules.map((m, i) => (
          <Card key={m.id ?? `new-${i}`} style={{ marginBottom: S.sm }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Label>{tl('Lesson {0}', { 0: i + 1 })}</Label>
              <Row gap={0}>
                <IconBtn icon="arrow-upward" size={18} onPress={i === 0 ? undefined : () => move(i, -1)} color={i === 0 ? C.outlineVariant : C.onSurfaceVariant} label={tl('Move lesson up')} />
                <IconBtn icon="arrow-downward" size={18} onPress={i === f.modules.length - 1 ? undefined : () => move(i, 1)} color={i === f.modules.length - 1 ? C.outlineVariant : C.onSurfaceVariant} label={tl('Move lesson down')} />
                <IconBtn icon="delete" size={18} color={C.error} onPress={() => setF((p) => ({ ...p, modules: p.modules.filter((_, j) => j !== i) }))} label={tl('Remove')} />
              </Row>
            </Row>
            <BiField label={tl('Title')} form={m} field="title" maxLength={200} onChange={(k, v) => setLesson(i, k, v)} />
            <Row center={false}>
              <Field style={{ flex: 1 }} label={tl('Week')} value={String(m.week_number ?? '')} onChangeText={(v) => setLesson(i, 'week_number', v)} keyboardType="number-pad" />
              <Field style={{ flex: 1 }} label={tl('Day')} value={String(m.day_number ?? '')} onChangeText={(v) => setLesson(i, 'day_number', v)} keyboardType="number-pad" />
              <Field style={{ flex: 1 }} label={tl('Min')} value={String(m.duration_minutes ?? '')} onChangeText={(v) => setLesson(i, 'duration_minutes', v)} keyboardType="number-pad" />
            </Row>
            <Field label={tl('Video link')} value={m.video_url} onChangeText={(v) => setLesson(i, 'video_url', v)} placeholder="https://…" autoCapitalize="none" />
            <Field label={tl('PDF link')} value={m.pdf_url} onChangeText={(v) => setLesson(i, 'pdf_url', v)} placeholder="https://…" autoCapitalize="none" />
            <BiField label={tl('Notes')} form={m} field="description" multiline onChange={(k, v) => setLesson(i, k, v)} />
          </Card>
        ))}
      </View>
    </Sheet>
  );
}
