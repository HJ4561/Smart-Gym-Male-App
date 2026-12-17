// Coach → 1-on-1 sessions: upcoming / past; mark completed or no-show once started; delay / move /
// edit (the member is told); cancel with a refund.
import { useState } from 'react';
import { View } from 'react-native';
import { useApi, useDebounced } from '../../../hooks/useApi';
import { coachService } from '../../../services/coachService';
import SessionChange from '../../../components/SessionChange';
import { formatDateTime } from '../../../utils/format';
import { formatSAR } from '../../../utils/money';
import { errorMessage } from '../../../utils/apiError';
import { tl } from '../../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Chips, Select, SearchBar, Empty, Loading, C, S } from '../../../ui';
import DateField from '../../../ui/DateField';
import { toast, confirm } from '../../../ui/feedback';
import { SESSION } from '../../../utils/sessionStatus';

export default function CoachSessions() {
  const [scope, setScope] = useState('upcoming');
  const [changing, setChanging] = useState(null);
  const [q, setQ] = useState('');
  const [state, setState] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const search = useDebounced(q);
  const { data, loading, refetch, pull, refreshing } = useApi(() => coachService.sessions(scope, { q: search || undefined, status: state || undefined, from: from || undefined, to: to || undefined }), [scope, search, state, from, to], { poll: 15000 });
  const list = Array.isArray(data) ? data : data?.results || [];
  const started = (s) => new Date(s.scheduled_at) <= new Date();
  const setStatus = async (s, status) => {
    const msg = status === 'cancelled' ? tl('Cancel {0}’s session? {1} goes back to their locker credit and they’re told.', { 0: s.member?.name, 1: formatSAR(s.amount_charged) })
      : status === 'no_show' ? tl('Mark {0} as a no-show?', { 0: s.member?.name }) : tl('Mark this session as completed?');
    if (!(await confirm({ title: tl('Are you sure?'), message: msg, destructive: status === 'cancelled' }))) return;
    try { await coachService.setSessionStatus(s.id, status); toast.success(tl('Updated')); refetch(); } catch (e) { toast.error(errorMessage(e)); }
  };
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Members book 60-minute slots inside your weekly hours. Mark each session after it starts.')}</Txt>
      <Chips value={scope} onChange={setScope} options={[{ value: 'upcoming', label: tl('Upcoming') }, { value: 'past', label: tl('Past') }]} />
      <SearchBar value={q} onChangeText={setQ} placeholder={tl('Search member or focus…')} />
      <Select value={state} onChange={setState} allowClear placeholder={tl('Any status')} options={['scheduled', 'completed', 'no_show', 'cancelled'].map((v) => ({ value: v, label: SESSION[v][0] }))} />
      <Row center={false}><DateField style={{ flex: 1 }} label={tl('From')} value={from} onChange={setFrom} /><DateField style={{ flex: 1 }} label={tl('To')} value={to} onChange={setTo} /></Row>
      {loading && !data ? <Loading /> : !list.length ? <Empty icon="event-busy" title={scope === 'upcoming' ? tl('No upcoming sessions.') : tl('No past sessions yet.')} /> : (
        <View style={{ gap: S.sm }}>
          {list.map((s) => (
            <Card key={s.id} style={{ gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd">{formatDateTime(s.scheduled_at)}</Txt><Badge label={(SESSION[s.status] || [s.status])[0]} tone={(SESSION[s.status] || [0, 'neutral'])[1]} /></Row>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('{0} min', { 0: s.duration_minutes })} · {formatSAR(s.amount_charged)}</Txt>
              {s.rescheduled_from ? <Txt color={C.warning} style={{ fontSize: 12 }}>{tl('Moved from {0}', { 0: formatDateTime(s.rescheduled_from) })}</Txt> : null}
              <Txt v="titleMd">{s.member?.name} <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>· {s.member?.email}</Txt></Txt>
              {s.focus_area || s.notes ? <Txt color={C.onSurfaceVariant}>{[s.focus_area, s.notes].filter(Boolean).join(' — ')}</Txt> : null}
              {s.change_note ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Note to member: {0}', { 0: s.change_note })}</Txt> : null}
              {s.status === 'scheduled' ? (
                <Row wrap>
                  <Button small variant="success" title={tl('Completed')} disabled={!started(s)} onPress={() => setStatus(s, 'completed')} />
                  <Button small variant="secondary" title={tl('No-show')} disabled={!started(s)} onPress={() => setStatus(s, 'no_show')} />
                  <Button small variant="secondary" title={tl('Delay / move / edit')} onPress={() => setChanging(s)} />
                  <Button small variant="danger" title={tl('Cancel')} onPress={() => setStatus(s, 'cancelled')} />
                </Row>
              ) : null}
            </Card>
          ))}
        </View>
      )}
      {changing ? <SessionChange s={changing} change={(body) => coachService.changeSession(changing.id, body)} onClose={() => setChanging(null)} onSaved={() => { setChanging(null); refetch(); }} /> : null}
    </Screen>
  );
}
