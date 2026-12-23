// Member → Classes: the weekly timetable. Free classes: book once, your spot is kept every week (full →
// waitlist). Paid classes: buy the whole class or single sessions; paid sessions can be cancelled.
// Coaches' messages and videos for your classes show at the top.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useApi, useDebounced } from '../../../hooks/useApi';
import { classesService } from '../../../services/classesService';
import PaySheet from '../../../components/PaySheet';
import VideoPlayer from '../../../components/VideoPlayer';
import { formatSAR } from '../../../utils/money';
import { getLocalized, tl, locale } from '../../../i18n';
import { LOCKER_CREDIT_ENABLED } from '../../../config/features';
import { Screen, Card, Txt, Label, Row, Button, Badge, Chips, SearchBar, Select, Section, Empty, Loading, Icon, C, S } from '../../../ui';
import { toast, toastError, confirm } from '../../../ui/feedback';

const TODAY = (new Date().getDay() + 6) % 7;
const fmtDay = (d) => { try { return new Date(`${d}T12:00:00`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' }); } catch { return d; } };

function CoachPosts({ classes }) {
  const ids = classes.map((c) => c.id).join(',');
  const { data } = useApi(async () => {
    const lists = await Promise.all(classes.map((c) => classesService.posts(c.id).catch(() => [])));
    return lists.flatMap((rows, i) => (rows || []).map((p) => ({ ...p, className: getLocalized(classes[i], 'name') })))
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 12);
  }, [ids], { poll: 60000, showError: false });
  if (!data?.length) return null;
  return (
    <Section title={tl('From your coaches')}>
      <View style={{ gap: S.sm }}>
        {data.map((p) => (
          <Card key={p.id} style={{ gap: 6 }}>
            <Label>{p.className}{p.for_date ? ` · ${fmtDay(p.for_date)}` : ''} · {p.author}</Label>
            {p.kind === 'video' ? <VideoPlayer url={p.video_url} thumbnail={p.thumbnail_url} /> : null}
            <Txt v="titleMd">{p.title}</Txt>
            {p.body ? <Txt color={C.onSurfaceVariant}>{p.body}</Txt> : null}
          </Card>
        ))}
      </View>
    </Section>
  );
}

function PaidPanel({ c, open, onToggleDates, onBuy, onCancelSession }) {
  const paid = c.my_access?.sessions || [];
  const perSession = Number(c.price_per_session) > 0;
  const dates = (c.session_dates || []).filter((d) => !paid.includes(d.date));
  return (
    <View style={{ gap: 8, marginTop: 8 }}>
      <Row wrap>
        {perSession ? <Badge label={tl('{0} / session', { 0: formatSAR(c.price_per_session) })} tone="brand" /> : null}
        {c.full_offer ? <Badge label={tl('Whole class {0} · {1} sessions until {2}', { 0: formatSAR(c.full_offer.price), 1: c.full_offer.sessions, 2: fmtDay(c.full_offer.until) })} tone="neutral" /> : null}
      </Row>
      {c.my_access?.full ? <Txt color={C.success}>{tl('You have the whole class — see you every week until {0}.', { 0: fmtDay(c.my_access.full) })}</Txt> : (
        <>
          {paid.map((d) => (
            <Row key={d} style={{ justifyContent: 'space-between' }}>
              <Txt color={C.success}>✓ {fmtDay(d)}</Txt>
              <Button title={tl('Cancel')} variant="ghost" small onPress={() => onCancelSession(d)} />
            </Row>
          ))}
          <Row wrap>
            {c.full_offer ? <Button title={tl('Buy whole class')} small icon="lock-open" onPress={() => onBuy('full')} /> : null}
            {perSession ? <Button title={paid.length ? tl('Add a session') : tl('Pay for one session')} small variant="secondary" onPress={onToggleDates} /> : null}
          </Row>
          {open ? (dates.length === 0 ? <Txt color={C.onSurfaceVariant}>{tl('No upcoming sessions to book.')}</Txt> : (
            <View style={{ gap: 6 }}>
              {dates.map((d) => (
                <Card key={d.date} onPress={d.spots_left > 0 ? () => onBuy('session', d.date) : undefined} style={{ padding: 10, opacity: d.spots_left > 0 ? 1 : 0.5 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Txt v="titleMd">{fmtDay(d.date)}</Txt>
                    <Txt color={C.onSurfaceVariant}>{d.spots_left > 0 ? tl('{0} spots left', { 0: d.spots_left }) : tl('Full')}</Txt>
                  </Row>
                </Card>
              ))}
            </View>
          )) : null}
        </>
      )}
    </View>
  );
}

export default function MemberClasses() {
  const [day, setDay] = useState(TODAY);
  const [busy, setBusy] = useState(null);
  const [buy, setBuy] = useState(null);
  const [pick, setPick] = useState(null);
  const [q, setQ] = useState('');
  const [level, setLevel] = useState('');
  const search = useDebounced(q);
  const { data, loading, refreshing, pull, refetch: refetchAll } = useApi(() => classesService.list(), []);
  const { data: found, refetch: refetchFound } = useApi(() => (search.trim() || level
    ? classesService.list({ q: search.trim() || undefined, level: level || undefined }) : Promise.resolve(null)), [search, level], { showError: false });
  const refetch = () => { refetchAll(); refetchFound(); };

  const days = data?.days || [];
  const classes = data?.classes || [];
  const mine = classes.filter((c) => c.my_status || c.my_access?.full || c.my_access?.sessions?.length);
  const matchIds = found?.classes ? new Set(found.classes.map((c) => c.id)) : null;
  const fits = (c) => !matchIds || matchIds.has(c.id);
  const shown = classes.filter((c) => c.day_of_week === day && fits(c));
  const dayOptions = useMemo(() => days.map((d, i) => ({ value: i, label: `${tl(d).slice(0, 3)}${i === TODAY ? tl(' · today') : ''}`, count: classes.filter((c) => c.day_of_week === i && fits(c)).length })), [days, classes, found]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (c) => {
    if (c.my_status && !(await confirm({ title: tl('Cancel booking'), confirmText: tl('Yes, cancel'), destructive: true,
      message: tl('Cancel your place in {0}? Someone on the waitlist may take it.', { 0: getLocalized(c, 'name') }) }))) return;
    setBusy(c.id);
    try { const res = c.my_status ? await classesService.cancel(c.id) : await classesService.book(c.id); toast.success(res.detail); refetch(); } catch (err) { toastError(err, tl('Something went wrong')); } finally { setBusy(null); }
  };
  const cancelSession = async (c, date) => {
    const ok = await confirm({
      title: tl('Cancel'),
      message: LOCKER_CREDIT_ENABLED
        ? tl('Cancel {0} on {1}? The price goes back to your locker credit.', { 0: getLocalized(c, 'name'), 1: fmtDay(date) })
        : tl('Cancel {0} on {1}? The price is refunded to the card you paid with.', { 0: getLocalized(c, 'name'), 1: fmtDay(date) }),
      destructive: true,
    });
    if (!ok) return;
    try { toast.success((await classesService.cancel(c.id, date)).detail); refetch(); } catch (err) { toastError(err); }
  };

  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.md }}>{tl('Book a free class once and your spot is kept every week. Paid classes show a lock — buy the whole class or single sessions.')}</Txt>

      {mine.length ? (
        <Section title={tl('My classes')}>
          <View style={{ gap: 6 }}>
            {mine.map((c) => (
              <Card key={c.id} onPress={() => setDay(c.day_of_week)} style={{ padding: 12 }}>
                <Txt v="titleMd">{getLocalized(c, 'name')}</Txt>
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>
                  {tl(c.day).slice(0, 3)} {c.start_time}
                  {c.my_status === 'waitlist' ? tl(' · waitlist #{0}', { 0: c.my_waitlist_position }) : ''}
                  {c.my_access?.full ? tl(' · until {0}', { 0: fmtDay(c.my_access.full) }) : ''}
                  {!c.my_access?.full && c.my_access?.sessions?.length ? ` · ${c.my_access.sessions.map(fmtDay).join(', ')}` : ''}
                </Txt>
              </Card>
            ))}
          </View>
        </Section>
      ) : null}
      {mine.length ? <CoachPosts classes={mine} /> : null}

      <SearchBar value={q} onChangeText={setQ} placeholder={tl('Search class or coach…')} />
      <Select value={level} onChange={setLevel} allowClear placeholder={tl('All levels')} options={[
        { value: 'beginner', label: tl('Beginner') }, { value: 'intermediate', label: tl('Intermediate') },
        { value: 'advanced', label: tl('Advanced') }, { value: 'all_levels', label: tl('All Levels') },
      ]} />
      <Chips options={dayOptions} value={day} onChange={setDay} />

      {loading ? <Loading /> : shown.length === 0 ? <Empty icon="event" title={tl('No classes on {0}.', { 0: days[day] ? tl(days[day]) : tl('this day') })} /> : (
        <View style={{ gap: S.sm }}>
          {shown.map((c) => (
            <Card key={c.id}>
              <Row style={{ alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}>
                  <Txt v="labelLg" color={C.primary}>{c.start_time}–{c.end_time}</Txt>
                  <Txt v="titleLg">{getLocalized(c, 'name')}</Txt>
                  <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>
                    {tl(c.category_label)} · {c.level_label}{c.trainer ? ` · ${c.trainer}` : ''}{getLocalized(c, 'location') ? ` · ${getLocalized(c, 'location')}` : ''}
                  </Txt>
                </View>
                {c.is_paid && c.locked ? <Badge icon="lock" label={tl('Paid')} tone="warn" />
                  : (c.my_status || c.my_access?.full) ? <Badge label={c.my_status === 'waitlist' ? tl('Waitlist #{0}', { 0: c.my_waitlist_position }) : tl('Booked')} tone="good" /> : null}
              </Row>
              {getLocalized(c, 'description') ? <Txt color={C.onSurfaceVariant} style={{ marginTop: 6 }}>{getLocalized(c, 'description')}</Txt> : null}
              {c.is_paid ? (
                <PaidPanel c={c} open={pick === c.id} onToggleDates={() => setPick(pick === c.id ? null : c.id)}
                  onBuy={(kind, date) => setBuy({ cls: c, kind, date })} onCancelSession={(date) => cancelSession(c, date)} />
              ) : (
                <Row style={{ justifyContent: 'space-between', marginTop: 10 }}>
                  <Txt color={c.spots_left > 0 ? C.onSurfaceVariant : C.warning} style={{ flex: 1 }}>
                    {c.spots_left > 0 ? tl('{0} of {1} spots left', { 0: c.spots_left, 1: c.capacity }) : tl('Full{0}', { 0: c.waitlisted ? ` · ${c.waitlisted} ${tl('waiting')}` : '' })}
                  </Txt>
                  <Button small loading={busy === c.id} variant={c.my_status ? 'secondary' : 'primary'}
                    title={c.my_status === 'enrolled' ? tl('Cancel') : c.my_status === 'waitlist' ? tl('Leave waitlist') : c.spots_left > 0 ? tl('Book') : tl('Join waitlist')}
                    onPress={() => act(c)} />
                </Row>
              )}
            </Card>
          ))}
        </View>
      )}

      <PaySheet
        request={buy ? { purpose: 'class_pass', class_id: buy.cls.id, kind: buy.kind, ...(buy.date ? { date: buy.date } : {}) } : null}
        title={buy ? (buy.kind === 'full' ? tl('{0} — whole class', { 0: getLocalized(buy.cls, 'name') }) : tl('{0} — {1}', { 0: getLocalized(buy.cls, 'name'), 1: fmtDay(buy.date) })) : ''}
        allowCredit
        onPaid={() => { toast.success(tl('You’re booked in!')); setPick(null); refetch(); }}
        onClose={() => { setBuy(null); refetch(); }}
      />
    </Screen>
  );
}
