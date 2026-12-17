// Admin → Reviews: every member review of a course or coach — filter, search, delete.
import { useState } from 'react';
import { View } from 'react-native';
import { adminService as api } from '../../services/adminService';
import { useApi, useDebounced } from '../../hooks/useApi';
import { errorMessage } from '../../utils/apiError';
import { formatDay } from '../../utils/format';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Chips, Select, SearchBar, Empty, Loading, Stars, C, S } from '../../ui';
import { toast, confirm } from '../../ui/feedback';

const STATUS = [{ value: 'approved', label: tl('Published') }, { value: 'pending', label: tl('Waiting for approval') }, { value: 'rejected', label: tl('Not approved') }];

export default function AdminReviews() {
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [rating, setRating] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(null);
  const search = useDebounced(q);
  const { data, loading, refetch, pull, refreshing } = useApi(() => api.reviews({ type: type || undefined, status: status || undefined, rating: rating || undefined, q: search || undefined, page }), [type, status, rating, search, page], { poll: 60000 });
  const rows = data?.results || [];
  const r1 = (fn) => (v) => { fn(v); setPage(1); };
  const remove = async (r) => {
    if (!(await confirm({ title: tl('Delete'), message: tl('Delete this {0}★ review by {1}? It comes off the page and out of the rating straight away.', { 0: r.rating, 1: r.member?.name }), destructive: true }))) return;
    setBusy(r.id);
    try { await api.deleteReview(r.type, r.id); toast.success(tl('Review deleted')); refetch(); } catch (e) { toast.error(errorMessage(e, tl('Could not delete the review'))); } finally { setBusy(null); }
  };
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('What members wrote about courses and coaches. New reviews are approved on the Approvals page; delete one here to take it down.')}</Txt>
      <Chips value={type} onChange={r1(setType)} options={[{ value: '', label: tl('All') }, { value: 'course', label: tl('Courses'), count: data?.counts?.course }, { value: 'trainer', label: tl('Coaches'), count: data?.counts?.trainer }]} />
      <SearchBar value={q} onChangeText={r1(setQ)} placeholder={tl('Search course, coach, member or words…')} />
      <Row center={false}>
        <Select style={{ flex: 1 }} value={status} onChange={r1(setStatus)} allowClear placeholder={tl('All: {0}', { 0: tl('Status') })} options={STATUS} />
        <Select style={{ flex: 1 }} value={rating} onChange={r1(setRating)} allowClear placeholder={tl('All: {0}', { 0: tl('Stars') })} options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: tl('{0} stars', { 0: n }) }))} />
      </Row>
      {loading && !data ? <Loading /> : !rows.length ? <Empty icon="reviews" title={q || type || status || rating ? tl('No reviews match.') : tl('No reviews yet.')} /> : (
        <View style={{ gap: S.sm }}>
          {rows.map((r) => (
            <Card key={`${r.type}-${r.id}`} style={{ gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Stars value={r.rating} size={15} />
                <Badge status={r.status} label={STATUS.find((s) => s.value === r.status)?.label || r.status} />
              </Row>
              <Txt v="titleMd">{r.type === 'course' ? tl('Course') : tl('Coach')} · {r.about}</Txt>
              <Txt color={r.comment ? C.onSurface : C.onSurfaceVariant}>{r.comment || tl('No comment — stars only.')}</Txt>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{r.member?.name} · {r.member?.email} · {formatDay(r.created_at)}</Txt>
              <Button small variant="danger" icon="delete" title={tl('Delete')} loading={busy === r.id} onPress={() => remove(r)} style={{ alignSelf: 'flex-start' }} />
            </Card>
          ))}
          <Row style={{ justifyContent: 'space-between' }}>
            <Button small variant="ghost" title={tl('Previous')} disabled={page <= 1} onPress={() => setPage(page - 1)} />
            <Txt color={C.onSurfaceVariant}>{tl('Page')} {data?.page || page} / {data?.pages || 1}</Txt>
            <Button small variant="ghost" title={tl('Next')} disabled={page >= (data?.pages || 1)} onPress={() => setPage(page + 1)} />
          </Row>
        </View>
      )}
    </Screen>
  );
}
