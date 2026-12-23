// Website sign-ups (admin console and front desk): approve a paid sign-up (creates the account and
// membership), reject with a reason and refund, approve all paid today / all paid.
import { useEffect, useMemo, useState } from 'react';
import { Image, Linking, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { adminService } from '../../services/adminService';
import { useDebounced } from '../../hooks/useApi';
import { formatDate, formatRemaining } from '../../utils/format';
import { formatSAR } from '../../utils/money';
import { errorMessage } from '../../utils/apiError';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Chips, SearchBar, Sheet, Field, Check, Empty, Loading, Stat, StatGrid, LinkText, Notice, C, S } from '../../ui';
import DateField from '../../ui/DateField';
import { toast, confirm } from '../../ui/feedback';

const FILTERS = [['pending', tl('Pending')], ['payment_confirmed', tl('Paid')], ['approved', tl('Approved')], ['rejected', tl('Rejected')], ['all', tl('All')]];
const TONE = { pending: 'warn', payment_confirmed: 'info', approved: 'good', rejected: 'bad', expired: 'neutral' };

function RejectSheet({ reg, busy, onClose, onSubmit }) {
  const paid = reg.payment_status === 'paid';
  const [reason, setReason] = useState('');
  const [refund, setRefund] = useState(paid);
  return (
    <Sheet visible title={`${tl('Reject')} ${reg.full_name}`} onClose={onClose}
      footer={<Button variant="danger" full loading={busy} title={busy ? tl('Rejecting…') : refund && paid ? tl('Reject & refund') : tl('Reject')} onPress={() => onSubmit({ reason: reason.trim(), refund: paid && refund })} />}>
      <Field label={tl('Reason (emailed to the applicant)')} value={reason} onChangeText={setReason} multiline maxLength={500} placeholder={tl('e.g. The Iqama photo is unreadable')} autoFocus />
      {paid ? (
        <>
          <Check label={`${tl('Refund')} ${formatSAR(reg.payment_amount)} ${tl('to their card through Moyasar')}`} value={refund} onChange={setRefund} />
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Untick only if the money was already returned another way.')}</Txt>
        </>
      ) : <Notice>{tl('No payment was taken for this signup, so there is nothing to refund.')}</Notice>}
    </Sheet>
  );
}

export default function RegistrationsScreen() {
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [rejecting, setRejecting] = useState(null);
  const q = useDebounced(search, 250);
  const load = async (bg = false) => {
    if (!bg) setLoading(true);
    try {
      const [list, st] = await Promise.all([adminService.registrations({ status, search: q, filter_submitted_after: from || undefined, filter_submitted_before: to || undefined }), adminService.registrationStats()]);
      setRows(list.results || []);
      setStats(st);
    } catch (e) { if (!bg) toast.error(errorMessage(e, tl('Failed to load registrations'))); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [status, q, from, to]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const id = setInterval(() => load(true), 20000); return () => clearInterval(id); }, [status, q, from, to]); // eslint-disable-line react-hooks/exhaustive-deps
  const paidCount = useMemo(() => stats?.paid || 0, [stats]);

  const approve = async (id, name) => {
    if (!(await confirm({ title: tl('Approve signup'), confirmText: tl('Approve'),
      message: tl('Approve {0}? Their membership starts and they get an email with their sign-in details.', { 0: name || '' }) }))) return;
    setBusyId(id);
    try { const res = await adminService.approveRegistration(id); toast.success(tl('Approved. Pass: {0}', { 0: res.membership?.pass_id || tl('created') })); await load(); } catch (e) { toast.error(errorMessage(e, tl('Approval failed'))); } finally { setBusyId(null); }
  };
  const reject = async ({ reason, refund }) => {
    const id = rejecting.id;
    setBusyId(id);
    try { const res = await adminService.rejectRegistration(id, reason, refund); toast.success(res.refunded ? tl('Rejected and {0} refunded', { 0: formatSAR(rejecting.payment_amount) }) : tl('Registration rejected')); setRejecting(null); await load(); } catch (e) { toast.error(errorMessage(e, tl('Rejection failed'))); } finally { setBusyId(null); }
  };
  const bulk = async (onlyToday) => {
    const ok = await confirm({ title: onlyToday ? tl('Approve Today') : tl('Approve All'), message: onlyToday ? tl('Approve all PAID registrations submitted today? Each payment is re-verified with Moyasar; unpaid ones are skipped.') : tl('Approve ALL paid registrations (not just today)? Each payment is re-verified with Moyasar. This will create user accounts.') });
    if (!ok) return;
    setBulkBusy(true);
    try {
      const res = await adminService.bulkApproveRegistrations(onlyToday ? { onlyToday: true } : {});
      toast.success(tl('Approved {0}. Failed: {1}', { 0: res.approved_count, 1: res.failed_count }));
      if (res.failed?.length) toast.error(res.failed.map((f) => `#${f.id}: ${f.error}`).join('\n'), { duration: 8000 });
      await load();
    } catch (e) { toast.error(errorMessage(e, tl('Bulk approve failed'))); } finally { setBulkBusy(false); }
  };
  const copy = async (id) => { await Clipboard.setStringAsync(id); toast.success(tl('Payment ID copied — search it in the Moyasar dashboard')); };

  return (
    <Screen onRefresh={() => load()} refreshing={false}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Approve public-site signups. On approval, a User + Membership is created automatically.')}</Txt>
      {stats ? (
        <StatGrid>
          <Stat label={tl('Pending')} value={stats.pending} tone="warn" />
          <Stat label={tl('Paid')} value={stats.paid} tone="info" />
          <Stat label={tl('Approved')} value={stats.approved} tone="good" />
          <Stat label={tl('Rejected')} value={stats.rejected} tone="bad" />
          <Stat label={tl('Today Total')} value={stats.today_total} />
          <Stat label={tl('Today Pending')} value={stats.today_pending} tone="warn" />
        </StatGrid>
      ) : null}
      <Chips value={status} onChange={setStatus} options={FILTERS.map(([value, label]) => ({ value, label }))} />
      <SearchBar value={search} onChangeText={setSearch} placeholder={tl('Search Iqama / name / email / phone')} />
      <Row center={false}>
        <DateField style={{ flex: 1 }} label={tl('Signed up from')} value={from} onChange={setFrom} />
        <DateField style={{ flex: 1 }} label={tl('Signed up until')} value={to} onChange={setTo} />
      </Row>
      <Row style={{ marginBottom: S.sm }}>
        <Button small icon="done-all" title={tl('Approve Today')} disabled={bulkBusy || !paidCount} onPress={() => bulk(true)} />
        <Button small variant="secondary" icon="done-all" title={tl('Approve All')} disabled={bulkBusy || !paidCount} onPress={() => bulk(false)} />
      </Row>
      {loading ? <Loading /> : !rows.length ? <Empty icon="how-to-reg" title={tl('No registrations match this filter.')} /> : (
        <View style={{ gap: S.sm }}>
          {rows.map((r) => {
            const actionable = r.status === 'pending' || r.status === 'payment_confirmed';
            const canApprove = r.payment_status === 'paid' && !!r.moyasar_payment_id;
            return (
              <Card key={r.id} style={{ gap: 6 }}>
                <Row style={{ alignItems: 'flex-start' }}>
                  {r.photo_url ? <Image source={{ uri: r.photo_url }} style={{ width: 54, height: 54, borderRadius: 8, backgroundColor: C.surfaceHigh }} /> : null}
                  <View style={{ flex: 1 }}>
                    <Txt v="titleMd">{r.full_name}</Txt>
                    <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Iqama')}: {r.iqama_number}</Txt>
                    <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }} selectable>{r.email} · {r.phone}</Txt>
                  </View>
                  <Badge label={tl(String(r.status).replace('_', ' '))} tone={TONE[r.status] || 'neutral'} />
                </Row>
                {r.address || r.address_lat ? <LinkText onPress={() => Linking.openURL(r.address_lat ? `https://www.google.com/maps?q=${r.address_lat},${r.address_lng}` : `https://www.google.com/maps/search/${encodeURIComponent(r.address)}`)}>{r.address || tl('Map')}</LinkText> : null}
                <Txt>{r.plan_name} · {tl('{0} mo', { 0: r.duration_months })}{r.facilities?.length ? ` + ${r.facilities.map((f) => `${f.name} (${tl('{0} mo', { 0: f.months })})`).join(', ')}` : ''}</Txt>
                <Row wrap gap={6}>
                  <Txt v="titleMd" color={C.primary}>{formatSAR(r.payment_amount)}</Txt>
                  <Badge status={r.payment_status} label={tl(r.payment_status)} />
                  {r.receipt_url ? <LinkText onPress={() => Linking.openURL(r.receipt_url)}>{tl('Receipt')}</LinkText> : null}
                </Row>
                {r.payment_failure_reason ? <Txt color={C.error} style={{ fontSize: 12 }}>{r.payment_failure_reason}</Txt> : null}
                {r.moyasar_payment_id ? <LinkText onPress={() => copy(r.moyasar_payment_id)}>{r.moyasar_payment_id}</LinkText> : null}
                {r.membership ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{r.membership.time_remaining?.expired ? tl('Expired {0}', { 0: formatDate(r.membership.expiry_date) }) : tl('{0} left', { 0: formatRemaining(r.membership.time_remaining) })}</Txt> : null}
                {actionable ? (
                  <Row>
                    <Button small variant="success" icon="check" title={tl('Approve')} disabled={busyId === r.id || !canApprove} loading={busyId === r.id} onPress={() => approve(r.id, r.full_name)} />
                    <Button small variant="danger" title={tl('Reject')} disabled={busyId === r.id} onPress={() => setRejecting(r)} />
                    {!canApprove ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 11, flex: 1 }}>{tl('Approval needs a paid Moyasar payment')}</Txt> : null}
                  </Row>
                ) : <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{r.created_user_email || (r.status === 'rejected' ? r.rejection_reason : '—')}</Txt>}
              </Card>
            );
          })}
        </View>
      )}
      {rejecting ? <RejectSheet reg={rejecting} busy={busyId === rejecting.id} onClose={() => setRejecting(null)} onSubmit={reject} /> : null}
    </Screen>
  );
}
