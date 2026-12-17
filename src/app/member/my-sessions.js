// Member → My Sessions: upcoming (scheduled / awaiting payment) and history; pay, cancel 24 h+ ahead.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApi } from '../../hooks/useApi';
import { catalogService } from '../../services/catalogService';
import PaySheet from '../../components/PaySheet';
import { formatDateTime } from '../../utils/format';
import { formatSAR } from '../../utils/money';
import { getLocalized, tl } from '../../i18n';
import { LOCKER_CREDIT_ENABLED } from '../../config/features';
import { Screen, Card, Txt, Row, Button, Badge, Chips, Empty, Loading, Avatar, InfoRow, LinkText, C, S } from '../../ui';
import { toast, toastError, confirm } from '../../ui/feedback';

const STATUS = { scheduled: [tl('Scheduled'), 'info'], pending_payment: [tl('Awaiting payment'), 'warn'], completed: [tl('Completed'), 'good'], no_show: [tl('Missed (no-show)'), 'bad'], cancelled: [tl('Cancelled'), 'neutral'] };

export default function MySessions() {
  const router = useRouter();
  const [tab, setTab] = useState('upcoming');
  const [busy, setBusy] = useState(null);
  const [paying, setPaying] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(id); }, []);
  const { data, loading, refetch, refreshing, pull } = useApi(() => catalogService.mySessions(), [], { poll: 60000 });
  const all = Array.isArray(data) ? data : [];
  const isUp = (s) => ['scheduled', 'pending_payment'].includes(s.status) && new Date(s.scheduled_at).getTime() > now;
  const upcoming = all.filter(isUp).sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
  const history = all.filter((s) => !isUp(s) && s.status !== 'pending_payment');
  const list = tab === 'upcoming' ? upcoming : history;

  const cancel = async (s) => {
    const paid = s.status === 'scheduled' && Number(s.amount_charged) > 0;
    const msg = paid
      ? (LOCKER_CREDIT_ENABLED ? tl('Cancel your session with {0}? {1} goes back to your locker credit.', { 0: s.trainer_name, 1: formatSAR(s.amount_charged) })
        : tl('Cancel your session with {0}? {1} is refunded to the card you paid with.', { 0: s.trainer_name, 1: formatSAR(s.amount_charged) }))
      : tl('Cancel your session with {0}?', { 0: s.trainer_name });
    if (!(await confirm({ title: tl('Cancel'), message: msg, destructive: true }))) return;
    setBusy(s.id);
    try {
      await catalogService.cancelSession(s.id);
      toast.success(paid ? (LOCKER_CREDIT_ENABLED ? tl('Cancelled — refunded to your locker credit') : tl('Cancelled — refund on its way')) : tl('Cancelled'));
      refetch();
    } catch (e) { toastError(e, tl('Couldn’t cancel the session.')); } finally { setBusy(null); }
  };

  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.md }}>{tl('Your booked sessions with coaches. You can cancel up to {0} hours before a session starts.', { 0: 24 })}</Txt>
      <Chips value={tab} onChange={setTab} options={[{ value: 'upcoming', label: tl('Upcoming'), count: upcoming.length }, { value: 'history', label: tl('History'), count: history.length }]} />
      {loading && !data ? <Loading /> : !list.length ? (
        <Empty icon="event-busy" title={tab === 'upcoming' ? tl('No upcoming sessions') : tl('No past sessions yet')}
          action={tab === 'upcoming' ? <Button title={tl('Book a coach')} onPress={() => router.push('/member/trainers')} /> : null} />
      ) : (
        <View style={{ gap: S.sm }}>
          {list.map((s) => {
            const [label, tone] = STATUS[s.status] || [s.status, 'neutral'];
            const hoursLeft = (new Date(s.scheduled_at).getTime() - now) / 3600000;
            const canCancel = isUp(s) && (s.status === 'pending_payment' || hoursLeft > 24);
            return (
              <Card key={s.id} style={{ gap: 6 }}>
                <Row>
                  <Avatar uri={s.trainer_photo} name={s.trainer_name} />
                  <View style={{ flex: 1 }}>
                    <LinkText onPress={() => router.push(`/member/trainers/${s.trainer}`)}>{s.trainer_name}</LinkText>
                    {s.trainer_title ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{getLocalized(s, 'trainer_title')}</Txt> : null}
                  </View>
                  <Badge label={label} tone={tone} />
                </Row>
                <InfoRow label={tl('When')} value={formatDateTime(s.scheduled_at)}>
                  <Txt>{formatDateTime(s.scheduled_at)}</Txt>
                  {s.rescheduled_from ? <Txt color={C.warning} style={{ fontSize: 12 }}>{tl('Moved from {0}', { 0: formatDateTime(s.rescheduled_from) })}{s.change_note ? ` — ${s.change_note}` : ''}</Txt> : null}
                </InfoRow>
                <InfoRow label={tl('Length')} value={tl('{0} min', { 0: s.duration_minutes })} />
                <InfoRow label={tl('Price')} value={Number(s.amount_charged) > 0 ? formatSAR(s.amount_charged) : tl('Free')} last />
                {s.focus_area || s.notes ? <Txt color={C.onSurfaceVariant}>{[s.focus_area, s.notes].filter(Boolean).join(' — ')}</Txt> : null}
                {isUp(s) ? (
                  <Row wrap>
                    {s.status === 'pending_payment' ? <Button small icon="credit_card" title={tl('Pay to confirm')} onPress={() => setPaying(s)} /> : null}
                    {canCancel ? <Button small variant="danger" title={tl('Cancel')} loading={busy === s.id} onPress={() => cancel(s)} />
                      : <Txt color={C.onSurfaceVariant} style={{ fontSize: 12, flex: 1 }}>{tl('Less than {0} hours to go — it can’t be cancelled now.', { 0: 24 })}</Txt>}
                  </Row>
                ) : null}
              </Card>
            );
          })}
        </View>
      )}
      <PaySheet request={paying ? { purpose: 'trainer_session', session_id: paying.id } : null} title={paying ? tl('Session with {0}', { 0: paying.trainer_name }) : ''} allowCredit
        onPaid={() => { toast.success(tl('Paid — your session is confirmed.')); refetch(); }} onClose={() => { setPaying(null); refetch(); }} />
    </Screen>
  );
}
