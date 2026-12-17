// Coach → My classes: the group classes I teach — dates, who's booked, and messages / videos for one
// date or every week (messages go out at once; videos after an admin approves them).
import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { useApi, useDebounced } from '../../hooks/useApi';
import { coachService } from '../../services/coachService';
import VideoPlayer from '../../components/VideoPlayer';
import { pickImage } from '../../lib/files';
import { errorMessage, fieldErrors } from '../../utils/apiError';
import { formatSAR } from '../../utils/money';
import { formatDateTime } from '../../utils/format';
import { tl, locale } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Chips, SearchBar, Sheet, Field, Empty, Loading, Icon, IconBtn, Label, Notice, C, S } from '../../ui';
import { toast, confirm } from '../../ui/feedback';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const day = (d) => { try { return new Date(`${d}T12:00:00`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' }); } catch { return d; } };

function Post({ p, onDelete }) {
  return (
    <Card style={{ gap: 4, padding: 10, backgroundColor: C.surfaceContainer }}>
      <Row>
        <Icon name={p.kind === 'video' ? 'smart-display' : 'campaign'} color={C.primary} />
        <Txt v="titleMd" style={{ flex: 1 }}>{p.title}</Txt>
        {p.approval_status === 'pending' ? <Badge label={tl('Waiting for approval')} tone="warn" /> : null}
        {p.approval_status === 'rejected' ? <Badge label={tl('Not approved')} tone="bad" /> : null}
        <IconBtn icon="delete" size={18} color={C.error} onPress={() => onDelete(p)} label={tl('Delete')} />
      </Row>
      {p.kind === 'video' ? <VideoPlayer url={p.video_url} thumbnail={p.thumbnail_url} /> : null}
      {p.body ? <Txt color={C.onSurfaceVariant}>{p.body}</Txt> : null}
      <Txt color={C.outline} style={{ fontSize: 10 }}>{formatDateTime(p.created_at)}</Txt>
    </Card>
  );
}

function Composer({ cls, date, onClose, onSent }) {
  const [f, setF] = useState({ kind: 'message', title: '', body: '', video_url: '' });
  const [image, setImage] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const send = async () => {
    setBusy(true); setErrors({});
    const form = new FormData();
    Object.entries(f).forEach(([k, v]) => form.append(k, v));
    if (date) form.append('for_date', date);
    if (image) form.append('image', image);
    try { const res = await coachService.addClassPost(cls.id, form); toast.success(tl(res.detail), { duration: 5000 }); onSent(); } catch (e) { setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Could not send'))); } finally { setBusy(false); }
  };
  return (
    <Sheet visible title={cls.name} onClose={onClose} footer={<Button full loading={busy} title={busy ? tl('Sending…') : f.kind === 'video' ? tl('Send for approval') : tl('Send to the class')} onPress={send} />}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{date ? tl('For the class on {0}', { 0: day(date) }) : tl('For every week of this class')}</Txt>
      <Chips value={f.kind} onChange={set('kind')} options={[{ value: 'message', label: tl('Message'), icon: 'campaign' }, { value: 'video', label: tl('Video'), icon: 'smart-display' }]} />
      <Notice>{f.kind === 'video' ? tl('An admin checks videos first; the class is told once it’s approved.') : tl('Everyone booked is notified straight away.')}</Notice>
      <Field label={tl('Title')} value={f.title} onChangeText={set('title')} maxLength={120} error={errors.title && tl(errors.title)} />
      {f.kind === 'video' ? (
        <>
          <Field label={tl('Video link (YouTube, Vimeo or a file)')} value={f.video_url} onChangeText={set('video_url')} placeholder="https://" autoCapitalize="none" error={errors.video_url && tl(errors.video_url)} />
          {f.video_url.startsWith('https://') ? <View style={{ marginBottom: S.sm }}><VideoPlayer url={f.video_url} /></View> : null}
          <Label style={{ marginBottom: 6 }}>{tl('Thumbnail (optional — YouTube links get one automatically)')}</Label>
          <Row style={{ marginBottom: S.sm }}>
            {image ? <Image source={{ uri: image.uri }} style={{ width: 80, height: 45, borderRadius: 6 }} /> : null}
            <Button small variant="secondary" icon="photo-library" title={image ? tl('Replace') : tl('Choose file')} onPress={async () => { const x = await pickImage({ allowsEditing: false }).catch(() => null); if (x) setImage(x); }} />
          </Row>
          {errors.image ? <Txt color={C.error}>{tl(errors.image)}</Txt> : null}
        </>
      ) : null}
      <Field label={f.kind === 'video' ? tl('Note (optional)') : tl('Message')} value={f.body} onChangeText={set('body')} multiline maxLength={2000} error={errors.body && tl(errors.body)} />
    </Sheet>
  );
}

export default function CoachClasses() {
  const [scope, setScope] = useState('upcoming');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  const [compose, setCompose] = useState(null);
  const search = useDebounced(q);
  const { data, loading, refetch, pull, refreshing } = useApi(() => coachService.classes(scope, { q: search || undefined }), [scope, search], { poll: 15000 });
  const list = Array.isArray(data) ? data : [];
  const remove = async (cls, p) => {
    if (!(await confirm({ title: tl('Delete'), message: tl('Delete “{0}”? Members won’t see it any more.', { 0: p.title }), destructive: true }))) return;
    try { await coachService.deleteClassPost(cls.id, p.id); toast.success(tl('Deleted')); refetch(); } catch (e) { toast.error(errorMessage(e)); }
  };
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('The group classes you teach. Send the class a message or a video for one date or for every week. The gym sets times, rooms and prices.')}</Txt>
      <Chips value={scope} onChange={(v) => { setScope(v); setOpen(null); }} options={[{ value: 'upcoming', label: tl('Upcoming') }, { value: 'past', label: tl('Past') }]} />
      <SearchBar value={q} onChangeText={setQ} placeholder={tl('Search classes…')} />
      {loading && !data ? <Loading /> : !list.length ? <Empty icon="event" title={scope === 'upcoming' ? tl('You don’t teach any classes yet.') : tl('No past classes yet.')} /> : (
        <View style={{ gap: S.sm }}>
          {list.map(({ class: c, roster = [], dates = [], posts = [] }) => {
            const expanded = open === c.id;
            return (
              <Card key={c.id} style={{ gap: 6 }}>
                <Pressable onPress={() => setOpen(expanded ? null : c.id)} style={{ gap: 4 }}>
                  <Row>
                    <Txt v="titleMd" style={{ flex: 1 }}>{c.name}</Txt>
                    {!c.is_active ? <Badge label={tl('Paused')} tone="bad" /> : null}
                    {c.is_paid ? <Badge label={tl('Paid')} tone="warn" /> : null}
                    <Icon name={expanded ? 'expand-less' : 'expand-more'} />
                  </Row>
                  <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl(DAYS[c.day_of_week])} · {c.start_time}–{c.end_time}{c.location ? ` · ${c.location}` : ''}{dates[0] ? ` · ${scope === 'upcoming' ? tl('next {0}', { 0: day(dates[0].date) }) : tl('last {0}', { 0: day(dates[0].date) })}` : ''}</Txt>
                  <Txt style={{ fontSize: 12 }}>{c.is_paid ? `${formatSAR(c.price_per_session)} ${tl('/ session')} · ` : ''}{tl('{0}/{1} booked', { 0: c.booked, 1: c.capacity })}{c.waitlisted > 0 ? ` · ${tl('{0} waiting', { 0: c.waitlisted })}` : ''}</Txt>
                </Pressable>
                {expanded ? (
                  <View style={{ gap: S.sm }}>
                    <Button small icon="campaign" title={tl('Message or video for the class')} onPress={() => setCompose({ cls: c })} style={{ alignSelf: 'flex-start' }} />
                    <Label>{scope === 'upcoming' ? tl('Next dates') : tl('Past dates')}</Label>
                    {dates.map((d) => (
                      <View key={d.date} style={{ gap: 6 }}>
                        <Row style={{ justifyContent: 'space-between' }}>
                          <Txt>{day(d.date)} · {c.start_time}{c.is_paid ? ` · ${tl('{0} drop-ins', { 0: d.drop_ins })}` : ''}</Txt>
                          <Button small variant="secondary" title={tl('Send for this date')} onPress={() => setCompose({ cls: c, date: d.date })} />
                        </Row>
                        {(d.posts || []).map((p) => <Post key={p.id} p={p} onDelete={(x) => remove(c, x)} />)}
                      </View>
                    ))}
                    {posts.length ? <><Label>{tl('For every week')}</Label>{posts.map((p) => <Post key={p.id} p={p} onDelete={(x) => remove(c, x)} />)}</> : null}
                    <Label>{tl('Every week')}</Label>
                    {!roster.length ? <Txt color={C.onSurfaceVariant}>{tl('Nobody yet.')}</Txt> : roster.map((r) => <Txt key={r.id}>{r.name}{r.status === 'waitlist' ? ` · ${tl('waitlist')}` : ''}</Txt>)}
                  </View>
                ) : null}
              </Card>
            );
          })}
        </View>
      )}
      {compose ? <Composer cls={compose.cls} date={compose.date} onClose={() => setCompose(null)} onSent={() => { setCompose(null); refetch(); }} /> : null}
    </Screen>
  );
}
