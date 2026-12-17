// Members (admin console, and front desk read-only): filter by status, search name / email / phone /
// Iqama, the member file (plan, visits, payments, facilities), and the admin actions: extend (desk
// payment), freeze / unfreeze, message, reset password, reset 2-step, deactivate / reactivate,
// delete; select several for message / freeze / export CSV.
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { adminService as api } from '../../services/adminService';
import { zatcaService } from '../../services/zatcaService';
import { usePaged, useDebounced } from '../../hooks/useApi';
import { useAuth } from '../../context/auth';
import { canEdit } from '../../utils/roleHome';
import { saveAndShareText } from '../../lib/files';
import { errorMessage } from '../../utils/apiError';
import { formatDate, formatRemaining, formatSAR, formatDay, formatDateTime, formatTime } from '../../utils/format';
import { LOCKER_CREDIT_ENABLED } from '../../config/features';
import { tl } from '../../i18n';
import { List, Card, Txt, Label, Row, Button, Badge, Chips, SearchBar, Sheet, Field, Select, InfoRow, Icon, Section, Notice, C, S } from '../../ui';
import { toast, confirm, ask } from '../../ui/feedback';

const FILTERS = [
  ['', tl('All'), 'total'], ['active', tl('Active'), 'active'], ['expiring', tl('Expiring (14 days)'), 'expiring'],
  ['expired', tl('Expired'), 'expired'], ['frozen', tl('Frozen'), 'frozen'], ['none', tl('No membership'), 'none'], ['inactive', tl('Deactivated'), 'inactive'],
];
const TONE = { active: 'good', expiring: 'warn', expired: 'bad', frozen: 'info', none: 'neutral' };

function ActionSheet({ dialog, busy, onClose, onSubmit }) {
  const [f, setF] = useState({});
  const [companies, setCompanies] = useState([]);
  useEffect(() => {
    setF(dialog?.kind === 'extend' ? { months: 1, payment: 'cash', amount: '' } : dialog?.kind === 'freeze' ? { days: '14' } : { title: '', message: '' });
    if (dialog?.kind === 'extend' && dialog.id) zatcaService.companies({ member: dialog.id }).then((r) => setCompanies(Array.isArray(r) ? r : r?.results || [])).catch(() => {});
    else setCompanies([]);
  }, [dialog]);
  if (!dialog) return null;
  const title = { extend: tl('Extend membership'), freeze: tl('Freeze membership'), message: tl('Send a message') }[dialog.kind];
  const submit = () => onSubmit(dialog.kind === 'freeze' ? { days: Number(f.days) } : dialog.kind === 'extend' ? { ...f, amount: f.payment === 'complimentary' ? undefined : f.amount } : f);
  return (
    <Sheet visible title={`${title}${dialog.ids ? tl(' · {0} members', { 0: dialog.ids.length }) : ''}`} onClose={onClose}
      footer={<Button title={busy ? tl('Saving…') : tl('Confirm')} loading={busy} onPress={submit} full />}>
      {dialog.kind === 'extend' ? (
        <>
          <Label>{tl('Months')}</Label>
          <Chips value={f.months} onChange={(v) => setF({ ...f, months: v })} options={[1, 2, 3, 6, 12].map((n) => ({ value: n, label: String(n) }))} />
          <Select label={tl('Payment')} value={f.payment} onChange={(v) => setF({ ...f, payment: v })} options={[
            { value: 'cash', label: tl('Cash at desk') }, { value: 'card_terminal', label: tl('Card terminal at desk') }, { value: 'complimentary', label: tl('Complimentary (no payment)') }]} />
          {f.payment !== 'complimentary' ? <Field label={tl('Amount received (SAR)')} value={f.amount} onChangeText={(v) => setF({ ...f, amount: v })} keyboardType="decimal-pad" /> : null}
          {f.payment !== 'complimentary' && companies.length ? (
            <Select label={tl('Tax invoice for')} value={f.business_customer_id || ''} allowClear placeholder={tl('The member (simplified invoice)')}
              onChange={(v) => setF({ ...f, business_customer_id: v ? Number(v) : undefined })} options={companies.map((c) => ({ value: c.id, label: `${c.name} · ${c.vat_number}` }))} />
          ) : null}
          <Field label={tl('Note (optional)')} value={f.note || ''} onChangeText={(v) => setF({ ...f, note: v })} maxLength={120} />
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Added after the current expiry (or from today if expired). Desk payments appear in the member’s payment history and in revenue.')}</Txt>
        </>
      ) : null}
      {dialog.kind === 'freeze' ? (
        <>
          <Field label={tl('Days (1–90)')} value={String(f.days ?? '')} onChangeText={(v) => setF({ ...f, days: v })} keyboardType="number-pad" />
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('No gym access during the freeze; the expiry date moves forward by the same number of days. Unfreezing early gives back the unused days.')}</Txt>
        </>
      ) : null}
      {dialog.kind === 'message' ? (
        <>
          <Field label={tl('Title')} value={f.title || ''} onChangeText={(v) => setF({ ...f, title: v })} maxLength={120} />
          <Field label={tl('Message')} value={f.message || ''} onChangeText={(v) => setF({ ...f, message: v })} multiline maxLength={2000} />
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Appears in the member portal’s notifications.')}</Txt>
        </>
      ) : null}
    </Sheet>
  );
}

function MemberFile({ file, gate }) {
  const router = useRouter();
  const m = file.membership;
  return (
    <View style={{ gap: S.sm }}>
      <Card style={{ paddingVertical: 4 }}>
        <InfoRow label={tl('Plan')} value={m?.plan?.display_name || tl('No membership')} />
        <InfoRow label={tl('Status')} value={file.membership_status === 'frozen' ? tl('Frozen until {0}', { 0: formatDate(file.frozen_until) }) : tl(file.membership_status)} />
        <InfoRow label={tl('Expires')} value={m ? `${formatDate(m.expiry_date)} (${formatRemaining(m.time_remaining)})` : '—'} />
        <InfoRow label={tl('Iqama · Pass')} value={m ? `${m.iqama_number || '—'} · ${m.pass_id}` : '—'} />
        {LOCKER_CREDIT_ENABLED ? <InfoRow label={tl('Locker credit')} value={formatSAR(file.locker_credit)} /> : null}
        <InfoRow label={tl('Visits')} value={m?.total_check_ins ?? 0} last />
      </Card>
      {file.must_change_password ? <Notice tone="warn">{tl('Must change password at next login.')}</Notice> : null}
      <Label>{tl('Facilities')}</Label>
      {file.facilities?.length ? file.facilities.map((f) => <Txt key={f.name}>{f.name} {tl('· until')} {formatDate(f.expires_on)}</Txt>) : <Txt color={C.onSurfaceVariant}>{tl('None')}</Txt>}
      <Label>{tl('Recent payments')}</Label>
      {file.recent_payments?.length ? file.recent_payments.map((p, i) => (
        <Row key={i} style={{ justifyContent: 'space-between' }}><Txt style={{ flex: 1 }} numberOfLines={2}>{formatDay(p.date)} · {p.description}</Txt><Txt v="titleMd">{formatSAR(p.amount)}</Txt></Row>
      )) : <Txt color={C.onSurfaceVariant}>{tl('None')}</Txt>}
      <Label>{tl('Recent visits')}</Label>
      {file.recent_visits?.length ? file.recent_visits.map((v, i) => (
        <Txt key={i} style={{ fontSize: 12 }}>{formatDateTime(v.check_in)} {v.check_out ? `→ ${formatTime(v.check_out)}` : tl('· in the gym')} · {v.zone}</Txt>
      )) : <Txt color={C.onSurfaceVariant}>{tl('None')}</Txt>}
      {file.iqama_number ? <Button variant="outline" icon="person_search" title={tl('Open in Member Lookup (check in) →')} onPress={() => router.push(`${gate}?iqama=${file.iqama_number}`)} /> : null}
    </View>
  );
}

export default function MembersScreen({ gate = '/admin/member-lookup', walkIn = '/admin/walk-in' }) {
  const router = useRouter();
  const params = useLocalSearchParams();
  const edit = canEdit(useAuth().user);
  const [status, setStatus] = useState(FILTERS.some(([id]) => id && id === params.status) ? params.status : '');
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [stats, setStats] = useState({});
  const [selected, setSelected] = useState([]);
  const [file, setFile] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const list = usePaged((p) => api.members({ status, search: q.trim(), ids: params.highlight || undefined, ...p }), [status, q, params.highlight]);
  useEffect(() => { api.memberStats().then(setStats).catch(() => {}); }, [list.rows]);

  const openFile = async (id) => { try { setFile(await api.member(id)); } catch (e) { toast.error(errorMessage(e)); } };
  const run = async (id, action, fields = {}, ok = tl('Done')) => {
    setBusy(true);
    try { await api.memberAction(id, action, fields); toast.success(ok); setDialog(null); if (file?.id === id) setFile(await api.member(id)); list.reload(); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  const bulk = async (action, fields = {}) => {
    setBusy(true);
    try {
      if (action === 'export') {
        const csv = await api.bulkMemberAction('export', selected);
        await saveAndShareText(csv, 'smart-gym-members.csv', 'text/csv');
      } else {
        const res = await api.bulkMemberAction(action, selected, fields);
        toast.success(res.detail);
        if (res.errors?.length) toast.error(res.errors.slice(0, 3).join('\n'));
        setDialog(null);
        list.reload();
      }
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  const removeMember = async () => {
    const typed = await ask({ title: tl('Delete member'), message: tl('Delete {0} for good? Their account, profile, photo, Iqama, visits, workouts and meals are erased. Payments and invoices are kept for tax records, without their details. This can’t be undone.\n\nType DELETE to confirm.', { 0: file.full_name }), placeholder: 'DELETE', multiline: false, destructive: true, confirmText: tl('Delete member') });
    if (typed == null) return;
    if (typed.trim().toUpperCase() !== 'DELETE') { toast.error(tl('Type DELETE to confirm.')); return; }
    setBusy(true);
    try { const res = await api.deleteMember(file.id); toast.success(tl(res.detail), { duration: 6000 }); setFile(null); list.reload(); } catch (e) { toast.error(errorMessage(e, tl('Could not delete the member'))); } finally { setBusy(false); }
  };
  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const yes = async (message) => confirm({ title: tl('Are you sure?'), message, destructive: true });

  return (
    <>
      <List
        data={list.rows} loading={list.loading} refreshing={list.refreshing} onRefresh={list.refresh} onEndReached={list.more} loadingMore={list.loadingMore}
        header={(
          <View>
            <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Search by name, email, phone or Iqama. Open a member to extend, freeze, message or reset their password.')}</Txt>
            {edit ? <Button small icon="person-add" title={tl('+ Add member')} onPress={() => router.push(walkIn)} style={{ alignSelf: 'flex-start', marginBottom: S.sm }} /> : null}
            <Chips value={status} onChange={setStatus} options={FILTERS.map(([id, label, key]) => ({ value: id, label, count: stats[key] ?? 0 }))} />
            <SearchBar value={search} onChangeText={setSearch} placeholder={tl('Search name, email, phone, Iqama…')} />
            {params.highlight ? <Notice tone="info">{tl('Showing the members from the alert.')}</Notice> : null}
            {edit && selected.length ? (
              <Card style={{ gap: 6, marginBottom: S.sm }}>
                <Txt v="titleMd">{tl('{0} selected', { 0: selected.length })}</Txt>
                <Row wrap>
                  <Button small title={tl('Message')} onPress={() => setDialog({ kind: 'message', ids: selected })} />
                  <Button small variant="secondary" title={tl('Freeze')} onPress={() => setDialog({ kind: 'freeze', ids: selected })} />
                  <Button small variant="secondary" title={tl('Export CSV')} loading={busy} onPress={() => bulk('export')} />
                  <Button small variant="ghost" title={tl('Clear')} onPress={() => setSelected([])} />
                </Row>
              </Card>
            ) : null}
            <Txt color={C.onSurfaceVariant} style={{ fontSize: 12, marginBottom: 6 }}>{tl('{0} members', { 0: list.count ?? 0 })}</Txt>
          </View>
        )}
        empty={<Txt color={C.onSurfaceVariant} style={{ textAlign: 'center', padding: S.lg }}>{tl('No members here.')}</Txt>}
        renderItem={({ item: m }) => (
          <Card onPress={() => openFile(m.id)} style={{ flexDirection: 'row', gap: S.sm, alignItems: 'center' }}>
            {edit ? (
              <Pressable onPress={() => toggle(m.id)} hitSlop={8}>
                <Icon name={selected.includes(m.id) ? 'check-box' : 'check-box-outline-blank'} color={selected.includes(m.id) ? C.primaryContainer : C.outline} />
              </Pressable>
            ) : null}
            <View style={{ flex: 1, gap: 2 }}>
              <Txt v="titleMd">{m.full_name}</Txt>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }} numberOfLines={1}>{m.email}{m.phone ? ` · ${m.phone}` : ''}</Txt>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Iqama')}: {m.iqama_number || '—'} · {m.plan || '—'}</Txt>
              {m.expiry_date ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{formatDate(m.expiry_date)} · {formatRemaining(m.time_remaining)}</Txt> : null}
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Badge label={m.membership_status === 'none' ? tl('No plan') : tl(m.membership_status)} tone={TONE[m.membership_status] || 'neutral'} />
              {!m.is_active ? <Badge label={tl('Deactivated')} tone="bad" /> : null}
            </View>
          </Card>
        )}
      />
      <Sheet visible={!!file} title={file?.full_name} onClose={() => setFile(null)} full
        footer={file && edit ? (
          <Row wrap>
            {file.membership ? <Button small title={tl('Extend')} onPress={() => setDialog({ kind: 'extend', id: file.id })} /> : null}
            {file.membership ? (file.membership_status === 'frozen'
              ? <Button small variant="secondary" title={tl('Unfreeze')} onPress={() => run(file.id, 'unfreeze', {}, tl('Unfrozen'))} />
              : <Button small variant="secondary" title={tl('Freeze')} onPress={() => setDialog({ kind: 'freeze', id: file.id })} />) : null}
            <Button small variant="secondary" title={tl('Message')} onPress={() => setDialog({ kind: 'message', id: file.id })} />
            <Button small variant="secondary" title={tl('Reset password')} onPress={async () => (await yes(tl('Email {0} a temporary password? Their current password stops working.', { 0: file.email }))) && run(file.id, 'reset_password', {}, tl('Temporary password emailed'))} />
            {file.two_factor ? <Button small variant="secondary" title={tl('Reset 2-step verification')} onPress={async () => (await yes(tl('Turn off 2-step verification for {0}? Use this when they lost their phone or email access.', { 0: file.full_name }))) && run(file.id, 'reset_2fa', {}, tl('2-step verification turned off'))} /> : null}
            {file.is_active
              ? <Button small variant="danger" title={tl('Deactivate')} onPress={async () => (await yes(tl('Deactivate {0}? They can\'t log in until reactivated.', { 0: file.full_name }))) && run(file.id, 'deactivate', {}, tl('Deactivated'))} />
              : <Button small variant="success" title={tl('Reactivate')} onPress={() => run(file.id, 'reactivate', {}, tl('Reactivated'))} />}
            <Button small variant="danger" icon="delete-forever" title={tl('Delete member')} loading={busy} onPress={removeMember} />
          </Row>
        ) : null}>
        {file ? (
          <>
            <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{file.email}{file.phone ? ` · ${file.phone}` : ''}</Txt>
            <MemberFile file={file} gate={gate} />
          </>
        ) : null}
      </Sheet>
      <ActionSheet dialog={dialog} busy={busy} onClose={() => setDialog(null)}
        onSubmit={(fields) => (dialog.ids ? bulk(dialog.kind, fields) : run(dialog.id, dialog.kind, fields, { extend: tl('Membership extended'), freeze: tl('Membership frozen'), message: tl('Message sent') }[dialog.kind]))} />
    </>
  );
}
