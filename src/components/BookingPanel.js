// Book a 1-on-1 session with a coach: pick a day (next 14 days, only days they work), a free time,
// an optional focus and notes; free sessions confirm at once, paid ones open the payment. Your
// sessions with this coach: pay, or cancel (24 h+ ahead for a full refund).
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { catalogService } from '../services/catalogService';
import { useApi } from '../hooks/useApi';
import PaySheet from './PaySheet';
import { errorMessage } from '../utils/apiError';
import { formatSAR } from '../utils/money';
import { formatDateTime } from '../utils/format';
import { getLocalized, tl, locale } from '../i18n';
import { LOCKER_CREDIT_ENABLED } from '../config/features';
import { Card, Txt, Label, Row, Button, Badge, Chips, Field, Loading, Notice, C, S, R, T } from '../ui';
import { toast, confirm } from '../ui/feedback';

const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const wd = (d) => (d.getDay() + 6) % 7;
const STATUS = { scheduled: [tl('Confirmed'), 'good'], pending_payment: [tl('Awaiting payment'), 'warn'], completed: [tl('Completed'), 'neutral'], no_show: [tl('Missed (no-show)'), 'bad'] };
const canCancel = (s) => s.status === 'pending_payment' || (s.status === 'scheduled' && new Date(s.scheduled_at) > new Date());

export default function BookingPanel({ trainer }) {
  const [days] = useState(() => Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); return d; }));
  const [day, setDay] = useState(null);
  const [slots, setSlots] = useState(null);
  const [meta, setMeta] = useState(null);
  const [slot, setSlot] = useState(null);
  const [focus, setFocus] = useState('');
  const [notes, setNotes] = useState('');
  const [booking, setBooking] = useState(false);
  const [paySession, setPaySession] = useState(null);
  const [since] = useState(() => new Date(Date.now() - 30 * 86400000));
  const { data: sessions, refetch } = useApi(() => catalogService.mySessions(), [], { showError: false });
  const mine = useMemo(() => (Array.isArray(sessions) ? sessions : [])
    .filter((s) => s.trainer === trainer?.id && s.status !== 'cancelled' && (['scheduled', 'pending_payment'].includes(s.status) || new Date(s.scheduled_at) > since))
    .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at)), [sessions, trainer?.id, since]);

  useEffect(() => {
    if (!trainer?.id) return undefined;
    let alive = true;
    (async () => {
      try {
        const res = await catalogService.trainerSlots(trainer.id, isoDate(days[0]));
        if (!alive) return;
        setMeta(res);
        const first = days.find((d) => res.available_weekdays.includes(wd(d)));
        setDay(first ? isoDate(first) : null);
      } catch (e) { if (alive) toast.error(errorMessage(e, tl('Could not load availability'))); }
    })();
    return () => { alive = false; };
  }, [trainer?.id, days]);

  useEffect(() => {
    if (!trainer?.id || !day) return undefined;
    let alive = true;
    (async () => {
      setSlots(null); setSlot(null);
      try { const res = await catalogService.trainerSlots(trainer.id, day); if (alive) setSlots(res.slots); } catch { if (alive) setSlots([]); }
    })();
    return () => { alive = false; };
  }, [trainer?.id, day]);

  const reload = async () => { if (!day) return; try { setSlots((await catalogService.trainerSlots(trainer.id, day)).slots); } catch { /* keep */ } };
  const book = async () => {
    if (!slot) return;
    setBooking(true);
    try {
      const s = await catalogService.bookSession({ trainer_id: trainer.id, scheduled_at: slot.start, focus_area: focus, notes });
      if (s.status === 'scheduled') { toast.success(tl('Session booked — see you there!')); setNotes(''); setFocus(''); refetch(); reload(); } else setPaySession(s);
    } catch (e) { toast.error(errorMessage(e, tl('Could not book that slot'))); reload(); } finally { setBooking(false); }
  };
  const cancel = async (s) => {
    if (!(await confirm({ title: tl('Cancel'), message: `${formatDateTime(s.scheduled_at)}`, confirmText: tl('Confirm'), cancelText: tl('Keep'), destructive: true }))) return;
    try { await catalogService.cancelSession(s.id); toast.success(tl('Session cancelled')); refetch(); reload(); } catch (e) { toast.error(errorMessage(e, tl('Could not cancel'))); }
  };

  const specialties = Array.isArray(getLocalized(trainer, 'specialties')) ? getLocalized(trainer, 'specialties') : [];
  const accepting = meta ? meta.accepting : trainer?.is_accepting_clients;
  const price = meta?.price ?? trainer?.hourly_rate ?? 0;
  const priceLabel = Number(price) > 0 ? formatSAR(price) : tl('Free');

  return (
    <Card style={{ gap: S.sm, marginBottom: S.md }} accent="brand">
      <Label color={C.primary}>{tl('1-on-1 session')}</Label>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="headlineMd" upper>{tl('Book a session')}</Txt>
        <Txt v="titleMd" color={C.primary}>{priceLabel}<Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}> / 60 min</Txt></Txt>
      </Row>
      {!accepting ? <Notice tone="warn">{tl('This trainer isn’t taking new 1-on-1 bookings right now.')}</Notice>
        : meta && meta.available_weekdays.length === 0 ? <Notice tone="warn">{tl('No booking hours have been set for this trainer yet.')}</Notice> : (
          <>
            <Label>{tl('Day')}</Label>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {days.map((d) => {
                const works = meta?.available_weekdays.includes(wd(d));
                const id = isoDate(d);
                const on = day === id;
                return (
                  <Pressable key={id} disabled={!works} onPress={() => setDay(id)}
                    style={{ width: 54, paddingVertical: 8, borderRadius: R.lg, alignItems: 'center', backgroundColor: on ? C.primaryContainer : C.surfaceContainer, opacity: works ? 1 : 0.35, borderWidth: 1, borderColor: on ? C.primaryContainer : C.surfaceHigh }}>
                    <Txt v="labelMd" color={on ? C.onPrimaryContainer : C.onSurfaceVariant}>{d.toLocaleDateString(locale, { weekday: 'short' })}</Txt>
                    <Txt v="titleLg" color={on ? C.onPrimaryContainer : C.onSurface}>{d.getDate()}</Txt>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Label>{tl('Time')}</Label>
            {slots === null ? <Loading /> : !slots.length ? <Txt color={C.onSurfaceVariant}>{tl('No free slots that day — try another day.')}</Txt> : (
              <Row wrap gap={6}>
                {slots.map((s) => (
                  <Pressable key={s.start} onPress={() => setSlot(s)} style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: R.lg, backgroundColor: slot?.start === s.start ? C.primaryContainer : C.surfaceContainer, borderWidth: 1, borderColor: C.surfaceHigh }}>
                    <Txt v="labelLg" color={slot?.start === s.start ? C.onPrimaryContainer : C.onSurface}>{s.label}</Txt>
                  </Pressable>
                ))}
              </Row>
            )}
            {specialties.length ? <><Label>{tl('Focus (optional)')}</Label><Chips value={focus} onChange={(v) => setFocus(focus === v ? '' : v)} options={specialties.map((s) => ({ value: s, label: s }))} /></> : null}
            <Field label={tl('Notes for the trainer')} value={notes} onChangeText={setNotes} multiline maxLength={500} placeholder={tl('Anything the trainer should know (injuries, goals)…')} />
            <Button full loading={booking} disabled={!slot} onPress={book} title={booking ? tl('Reserving…') : slot ? tl('Book {0} · {1}', { 0: slot.label, 1: priceLabel }) : tl('Pick a time')} />
            <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Cancel up to')} 24 {LOCKER_CREDIT_ENABLED ? tl('hours before for a full refund to your locker credit.') : tl('hours before for a full refund.')}</Txt>
          </>
        )}
      {mine.length ? (
        <View style={{ gap: 6, marginTop: S.sm }}>
          <Label>{tl('Your sessions')}</Label>
          {mine.map((s) => {
            const [label, tone] = STATUS[s.status] || [s.status, 'neutral'];
            return (
              <Row key={s.id} style={{ justifyContent: 'space-between', backgroundColor: C.surfaceContainer, padding: 10, borderRadius: R.lg }}>
                <View style={{ flex: 1 }}><Txt v="titleMd">{formatDateTime(s.scheduled_at)}</Txt><Badge label={label} tone={tone} /></View>
                {s.status === 'pending_payment' ? <Button small title={tl('Pay')} onPress={() => setPaySession(s)} /> : null}
                {canCancel(s) ? <Button small variant="ghost" title={tl('Cancel')} onPress={() => cancel(s)} /> : null}
              </Row>
            );
          })}
        </View>
      ) : null}
      <PaySheet request={paySession ? { purpose: 'trainer_session', session_id: paySession.id } : null}
        title={paySession ? tl('Session with {0}', { 0: trainer?.user?.full_name || tl('trainer') }) : ''} allowCredit
        onPaid={() => { toast.success(tl('Session confirmed!')); setNotes(''); setFocus(''); }}
        onClose={() => { setPaySession(null); refetch(); reload(); }} />
    </Card>
  );
}
