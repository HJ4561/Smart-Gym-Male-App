// Admin → Approvals: everything staff and members sent that waits for an admin (videos, products,
// profile changes, reviews…). Open one, adjust the values if needed, approve or reject with a note.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { approvalsService as api } from '../../../services/approvalsService';
import { useApi, useDebounced } from '../../../hooks/useApi';
import { errorMessage, fieldErrors } from '../../../utils/apiError';
import { formatDateTime } from '../../../utils/format';
import { isAr, tl } from '../../../i18n';
import { Screen, Card, Txt, Label, Row, Button, Badge, Chips, Select, SearchBar, Sheet, Field, Toggle, Empty, Loading, Notice, C, S } from '../../../ui';
import { toast, confirm } from '../../../ui/feedback';

const STATUS = [{ value: 'pending', label: tl('Waiting') }, { value: 'approved', label: tl('Approved') }, { value: 'rejected', label: tl('Rejected') }, { value: 'withdrawn', label: tl('Withdrawn') }];
const KINDS = [{ value: 'create', label: tl('New') }, { value: 'update', label: tl('Change') }, { value: 'delete', label: tl('Remove') }];
const KIND_TONE = { create: 'good', update: 'warn', delete: 'bad' };
const show = (v) => {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? tl('Yes') : tl('No');
  if (typeof v === 'object') return Array.isArray(v) ? v.join(', ') || '—' : JSON.stringify(v);
  return String(v);
};
const label = (field) => tl(field.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()));

function Editor({ value, onChange }) {
  if (typeof value === 'boolean') return <Toggle label="" value={value} onChange={onChange} />;
  if (typeof value === 'number') return <Field value={String(value)} onChangeText={(t) => onChange(t === '' ? '' : Number(t))} keyboardType="decimal-pad" style={{ marginBottom: 0 }} />;
  if (Array.isArray(value)) return <Field value={value.join('\n')} onChangeText={(t) => onChange(t.split('\n').filter(Boolean))} multiline style={{ marginBottom: 0 }} />;
  const s = value == null ? '' : String(value);
  return <Field value={s} onChangeText={onChange} multiline={s.length > 60} style={{ marginBottom: 0 }} />;
}

function Review({ id, onClose, onDone }) {
  const [r, setR] = useState(null);
  const [edits, setEdits] = useState({});
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.detail(id).then(setR).catch((e) => { toast.error(errorMessage(e)); onClose(); }); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!r) return <Sheet visible title={tl('Loading…')} onClose={onClose}><Loading /></Sheet>;
  const pending = r.status === 'pending';
  const proposed = r.kind === 'update' ? r.payload : r.current;
  const value = (f) => (f in edits ? edits[f] : proposed?.[f]);
  const editable = new Set(r.editable || []);
  const fields = Array.from(new Set([...Object.keys(r.kind === 'update' ? r.payload : {}), ...Object.keys(r.current || {})]));
  const act = async (approve) => {
    if (approve && note.trim() && !(await confirm({ title: tl('Approve'), message: tl('You wrote a note. Approve anyway? To refuse this request with your note, press Reject instead.') }))) return;
    if (!(await confirm(approve
      ? { title: tl('Approve'), confirmText: tl('Approve'), message: tl('Approve “{0}”? It goes live straight away.', { 0: r.title || '' }) }
      : { title: tl('Reject'), confirmText: tl('Reject'), destructive: true, message: tl('Reject “{0}”? They’ll be told why.', { 0: r.title || '' }) }))) return;
    setBusy(true); setErrors({});
    try {
      if (approve) {
        const changed = Object.keys(edits).length ? { ...(r.kind === 'update' ? r.payload : {}), ...edits } : undefined;
        await api.approve(r.id, { payload: changed, note });
        toast.success(tl('Approved — it’s live now'));
      } else { await api.reject(r.id, note); toast.success(tl('Rejected — they’ve been told why')); }
      onDone();
    } catch (e) { setErrors(fieldErrors(e)); toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <Sheet visible title={r.summary} onClose={onClose} full
      footer={pending ? (
        <Row>
          <Button variant="danger" title={tl('Reject')} disabled={busy} onPress={() => act(false)} style={{ flex: 1 }} />
          <Button title={busy ? tl('Saving…') : r.kind === 'delete' ? tl('Approve removal') : tl('Approve')} loading={busy} disabled={!r.exists} onPress={() => act(true)} style={{ flex: 1 }} />
        </Row>
      ) : null}>
      <Txt color={C.onSurfaceVariant} style={{ fontSize: 12, marginBottom: S.sm }}>
        {isAr ? r.type_label_ar : tl(r.type_label)} · {tl(r.kind_label)} · {tl('From {0}', { 0: r.submitted_by?.name || '—' })} · {formatDateTime(r.created_at)}
      </Txt>
      {!r.exists ? <Notice tone="bad">{tl('The item no longer exists.')}</Notice> : null}
      {!pending ? <Notice tone="info">{tl('{0} by {1} on {2}.', { 0: tl(r.status), 1: r.reviewed_by?.name || '—', 2: formatDateTime(r.reviewed_at) })}{r.review_note ? `\n${tl('Note')}: ${r.review_note}` : ''}</Notice> : null}
      <View style={{ gap: 6 }}>
        {fields.map((f) => {
          const changed = r.kind === 'update' && f in r.payload;
          const v = value(f);
          return (
            <Card key={f} accent={changed ? 'warn' : undefined} style={{ padding: 10, gap: 4 }}>
              <Label>{label(f)}</Label>
              {r.kind === 'update' ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Live now')}: {show(r.current?.[f])}</Txt> : null}
              {pending && editable.has(f) && (r.kind === 'create' || changed)
                ? <Editor value={v} onChange={(nv) => setEdits((e) => ({ ...e, [f]: nv }))} />
                : <Txt color={changed ? C.warning : C.onSurface}>{r.kind === 'update' ? `${tl('Proposed')}: ` : ''}{show(v)}</Txt>}
              {errors[f] ? <Txt color={C.error} style={{ fontSize: 12 }}>{tl(errors[f])}</Txt> : null}
            </Card>
          );
        })}
      </View>
      {pending ? <Field label={tl('Note to the person (required to reject)')} value={note} onChangeText={setNote} multiline maxLength={2000} error={errors.note} style={{ marginTop: S.sm }} /> : null}
    </Sheet>
  );
}

export default function Approvals() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState('pending');
  const [type, setType] = useState('');
  const [kind, setKind] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(Number(params.open) || null);
  const search = useDebounced(q);
  const { data: raw, loading, refetch, pull, refreshing } = useApi(() => api.queue({ status, type: type || undefined, kind: kind || undefined, q: search || undefined, page }), [status, type, kind, search, page], { poll: 30000 });
  const data = raw || { results: [], types: [], count: 0, pages: 1 };
  const reset = (fn) => (v) => { fn(v); setPage(1); };
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Videos, products, profile changes and member reviews stay hidden until you approve them. Live items keep their current version while a change waits here.')}</Txt>
      <Chips value={status} onChange={reset(setStatus)} options={STATUS.map((s) => ({ ...s, count: s.value === status ? data.count : undefined }))} />
      <SearchBar value={q} onChangeText={reset(setQ)} placeholder={tl('Search title or person…')} />
      <Row center={false}>
        <Select style={{ flex: 1 }} value={type} onChange={reset(setType)} allowClear placeholder={tl('All: {0}', { 0: tl('Type') })} options={(data.types || []).map((t) => ({ value: t.value, label: isAr ? t.label_ar : tl(t.label) }))} />
        <Select style={{ flex: 1 }} value={kind} onChange={reset(setKind)} allowClear placeholder={tl('All: {0}', { 0: tl('Request') })} options={KINDS} />
      </Row>
      {data.courses_waiting > 0 ? <Card onPress={() => router.push('/admin/trainers?tab=courses&status=pending')} accent="warn" style={{ marginBottom: S.sm }}>
        <Txt color={C.warning}>{tl('{0} new course(s) from coaches are waiting for review on the Coaches page →', { 0: data.courses_waiting })}</Txt>
      </Card> : null}
      {loading ? <Loading /> : !data.results.length ? <Empty icon="fact-check" title={status === 'pending' ? tl('Nothing is waiting for approval.') : tl('No requests match.')} /> : (
        <View style={{ gap: S.sm }}>
          {data.results.map((r) => (
            <Card key={r.id} onPress={() => setOpenId(r.id)} style={{ gap: 4 }}>
              <Row wrap gap={6}>
                <Badge label={tl(r.kind_label)} tone={KIND_TONE[r.kind] || 'neutral'} />
                <Badge label={isAr ? r.type_label_ar : tl(r.type_label)} tone="neutral" />
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{formatDateTime(r.created_at)}</Txt>
              </Row>
              <Txt v="titleMd">{r.summary}</Txt>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>
                {tl('From {0}', { 0: r.submitted_by ? `${r.submitted_by.name} (${tl(r.submitted_by.role)})` : '—' })}{r.reviewed_by ? ` · ${tl('{0} by {1}', { 0: tl(r.status), 1: r.reviewed_by.name })}` : ''}
              </Txt>
              {r.kind === 'update' ? (r.changes || []).slice(0, 3).map((c) => (
                <Txt key={c.field} style={{ fontSize: 12 }}><Txt v="labelMd" color={C.onSurfaceVariant}>{label(c.field)}: </Txt>{show(c.before)} → <Txt color={C.warning} style={{ fontSize: 12 }}>{show(c.after)}</Txt></Txt>
              )) : null}
              {r.kind === 'update' && r.changes?.length > 3 ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('+{0} more', { 0: r.changes.length - 3 })}</Txt> : null}
            </Card>
          ))}
          <Row style={{ justifyContent: 'space-between' }}>
            <Button small variant="ghost" title={tl('Previous')} disabled={page <= 1} onPress={() => setPage(page - 1)} />
            <Txt color={C.onSurfaceVariant}>{tl('Page')} {data.page || page} / {data.pages || 1}</Txt>
            <Button small variant="ghost" title={tl('Next')} disabled={page >= (data.pages || 1)} onPress={() => setPage(page + 1)} />
          </Row>
        </View>
      )}
      {openId ? <Review id={openId} onClose={() => setOpenId(null)} onDone={() => { setOpenId(null); refetch(); }} /> : null}
    </Screen>
  );
}
