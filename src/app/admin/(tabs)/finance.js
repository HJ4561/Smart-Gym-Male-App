// Admin → Finance: received / this month / to review / refunds for a period, money per month,
// where it comes from (by type, by payment method), top members, and every transaction (search,
// type, status, dates) with its invoice: print / share as PDF, open receipt, email the member.
import { useState } from 'react';
import { Linking, View } from 'react-native';
import * as Print from 'expo-print';
import { useApi } from '../../../hooks/useApi';
import { adminService } from '../../../services/adminService';
import { formatSAR } from '../../../utils/money';
import { formatDateTime } from '../../../utils/format';
import { tl } from '../../../i18n';
import { Screen, Card, Txt, Label, Row, Button, Badge, Chips, Select, SearchBar, Section, Empty, Loading, Sheet, InfoRow, Stat, StatGrid, Divider, C, S } from '../../../ui';
import { Bars, ShareBars } from '../../../ui/charts';
import DateField from '../../../ui/DateField';
import { toast, toastError } from '../../../ui/feedback';
import { BRAND } from '../../../variant';

const RANGES = [['1d', tl('Today')], ['7d', tl('7 days')], ['30d', tl('30 days')], ['90d', tl('90 days')], ['ytd', tl('Year to date')]];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function printReceipt(t) {
  const row = (k, v) => `<tr><td>${esc(k)}</td><td style="text-align:right">${esc(v)}</td></tr>`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:sans-serif;margin:32px;color:#111}h1{font-size:20px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:16px}td{padding:6px 0;border-bottom:1px solid #eee;font-size:13px}.total td{font-weight:700;border-bottom:0;font-size:15px}.muted{color:#666;font-size:12px}</style></head>
  <body><h1>${BRAND} — Receipt</h1><div class="muted">${esc(t.invoice?.number || t.transaction_id)} · ${esc(formatDateTime(t.settled_at || t.created_at))}</div>
  <table>${row('Member', `${t.member} (${t.member_email})`)}${row('Item', t.description)}${row('Type', t.type)}${row('Paid with', t.method)}
  ${t.tax_amount ? row('Subtotal', formatSAR(t.subtotal)) + row('VAT', formatSAR(t.tax_amount)) : ''}
  <tr class="total"><td>Total</td><td style="text-align:right">${esc(formatSAR(t.amount))}</td></tr></table>
  ${t.gateway_reference ? `<p class="muted">Payment reference: ${esc(t.gateway_reference)}</p>` : ''}</body></html>`;
  await Print.printAsync({ html });
}

function Invoice({ t, onClose }) {
  const [sending, setSending] = useState(false);
  const amount = Number(t.amount);
  const subtotal = Number(t.subtotal ?? t.amount);
  const tax = Number(t.tax_amount ?? 0);
  const rate = Number(t.tax_rate ?? (subtotal > 0 ? (tax / subtotal) * 100 : 0)) || 0;
  const email = async () => { setSending(true); try { toast.success((await adminService.emailReceipt(t.id)).detail); } catch (e) { toastError(e, tl('Could not email the receipt')); } finally { setSending(false); } };
  return (
    <Sheet visible title={tl('Invoice Details')} onClose={onClose}
      footer={<Row>
        <Button style={{ flex: 1 }} variant="secondary" icon="print" title={tl('Print / save as PDF')} onPress={() => (t.receipt_url ? Linking.openURL(t.receipt_url) : printReceipt(t).catch(() => {}))} />
        <Button style={{ flex: 1 }} icon="mail" loading={sending} title={sending ? tl('Sending…') : tl('Email receipt to member')} onPress={email} />
      </Row>}>
      <Txt v="titleMd">{t.transaction_id}</Txt>
      <Txt color={C.onSurfaceVariant} style={{ fontSize: 12, marginBottom: S.sm }}>{formatDateTime(t.created_at)}</Txt>
      <Card style={{ gap: 4, marginBottom: S.sm }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Badge status={t.status} label={tl(t.status === 'settled' ? 'SETTLED' : t.status === 'refunded' ? 'REFUNDED' : 'PENDING')} />
          <Txt v="headlineMd">{formatSAR(amount)}</Txt>
        </Row>
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{t.status === 'settled' ? tl('Payment processed successfully') : t.status === 'pending' ? tl('Awaiting payment confirmation') : tl('Refund issued')}</Txt>
      </Card>
      <Label>{tl('Customer')}</Label>
      <Txt v="titleMd">{t.member}</Txt>
      <Txt color={C.onSurfaceVariant} style={{ fontSize: 12, marginBottom: S.sm }}>{t.member_email} · #{t.member_id}</Txt>
      <Label>{tl('Line Items')}</Label>
      <Row style={{ justifyContent: 'space-between' }}><View style={{ flex: 1 }}><Txt>{t.description}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Type: {0}', { 0: t.type || tl('payment') })}</Txt></View><Txt>{formatSAR(subtotal)}</Txt></Row>
      <Divider />
      <InfoRow label={tl('Subtotal')} value={formatSAR(subtotal)} />
      <InfoRow label={tl('VAT ({0}%)', { 0: rate })} value={formatSAR(tax)} />
      <InfoRow label={tl('Total')} value={formatSAR(amount)} />
      <InfoRow label={tl('Payment Method')} value={t.method || '—'} last />
    </Sheet>
  );
}

export default function Finance() {
  const [range, setRange] = useState('30d');
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [txn, setTxn] = useState(null);
  const { data: ov, loading, pull, refreshing } = useApi(() => adminService.financeOverview(range), [range]);
  const { data: tx, loading: txLoading } = useApi(() => adminService.transactions({ page, q: q.trim(), type, filter_status: status || undefined, filter_after: from || undefined, filter_before: to || undefined }), [page, q, type, status, from, to]);
  const { data: monthly } = useApi(() => adminService.revenueMonthly(12), [], { showError: false });
  const { data: streams } = useApi(() => adminService.revenueStreams(range), [range], { showError: false });
  const { data: top } = useApi(() => adminService.topMembers(5), [], { showError: false });
  const rows = tx?.results || [];
  const months = Array.isArray(monthly) ? monthly : monthly?.months || monthly?.results || [];
  const reset = (fn) => (v) => { fn(v); setPage(1); };
  const open = async (t) => { try { setTxn(await adminService.transactionDetail(t.id)); } catch { toast.error(tl('Failed to load invoice')); } };

  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Money received by card, STC Pay, top-ups and desk payments. Spending locker credit isn’t counted again — it was counted when topped up.')}</Txt>
      <Chips value={range} onChange={setRange} options={RANGES.map(([value, label]) => ({ value, label }))} />
      <StatGrid>
        <Stat icon="payments" tone="brand" label={tl('Received')} value={loading ? '—' : formatSAR(ov?.received)} hint={`${ov?.range_label || ''} · ${tl('{0} payments', { 0: ov?.payment_count ?? 0 })}`} />
        <Stat icon="trending-up" label={tl('This month')} value={loading ? '—' : formatSAR(ov?.this_month)} hint={`${tl('Annual run rate')} ${formatSAR(ov?.run_rate)}`} />
        <Stat icon="schedule" tone={ov?.review_count ? 'warn' : undefined} label={tl('Payments to review')} value={loading ? '—' : formatSAR(ov?.review_amount)} hint={tl('{0} — refund or follow up in Shop Orders', { 0: ov?.review_count ?? 0 })} />
        <Stat icon="undo" label={tl('Refunds')} value={loading ? '—' : formatSAR(ov?.refunds)} hint={ov?.range_label || ''} />
      </StatGrid>

      <Section title={tl('Money received per month')}>
        <Card>{months.length ? <Bars data={months.map((m) => ({ label: m.short || String(m.month).slice(0, 3), value: Number(m.revenue) || 0 }))} height={130} /> : <Txt color={C.onSurfaceVariant}>{tl('No payments received in this period yet.')}</Txt>}</Card>
      </Section>

      <Section title={tl('Where the money comes from')}>
        <Card style={{ gap: S.sm }}>
          <Label>{tl('By type')} · {streams?.range_label || ''}</Label>
          {(streams?.streams || []).length ? <ShareBars rows={streams.streams.map((r) => ({ label: tl(r.label), value: r.value, percent: r.percent }))} format={formatSAR} /> : <Txt color={C.onSurfaceVariant}>{tl('No payments in this period')}</Txt>}
          {(streams?.payment_methods || []).length ? <><Label>{tl('By payment method')}</Label><ShareBars rows={streams.payment_methods.map((r) => ({ label: tl(r.label), value: r.value, percent: r.percent, color: C.info }))} format={formatSAR} /></> : null}
        </Card>
      </Section>

      <Section title={tl('Top Contributors')}>
        <Card style={{ gap: 6 }}>
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Top {0} paid in total', { 0: (top?.members || []).length })}: {formatSAR(top?.total_ltv)}</Txt>
          {(top?.members || []).length ? top.members.map((m) => (
            <Row key={m.id} style={{ justifyContent: 'space-between' }}>
              <Txt style={{ flex: 1 }}>#{m.rank} {m.name} <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{m.tier}</Txt></Txt>
              <Txt v="titleMd" color={C.primary}>{formatSAR(m.ltv)}</Txt>
            </Row>
          )) : <Txt color={C.onSurfaceVariant}>{tl('No member data yet')}</Txt>}
        </Card>
      </Section>

      <Section title={tl('All transactions')}>
        <SearchBar value={q} onChangeText={reset(setQ)} placeholder={tl('Search member, item, ID…')} />
        <Row center={false}>
          <Select style={{ flex: 1 }} value={type} onChange={reset(setType)} allowClear placeholder={tl('All types')} options={[
            { value: 'subscription', label: tl('Memberships & add-ons') }, { value: 'retail', label: tl('Shop') }, { value: 'coaching', label: tl('Trainers & courses') },
            { value: 'topup', label: tl('Top-ups') }, { value: 'refund', label: tl('Refunds') }]} />
          <Select style={{ flex: 1 }} value={status} onChange={reset(setStatus)} allowClear placeholder={tl('Any status')} options={[{ value: 'settled', label: tl('Settled') }, { value: 'pending', label: tl('Pending') }, { value: 'failed', label: tl('Failed') }]} />
        </Row>
        <Row center={false}>
          <DateField style={{ flex: 1 }} label={tl('From')} value={from} onChange={reset(setFrom)} />
          <DateField style={{ flex: 1 }} label={tl('To')} value={to} onChange={reset(setTo)} />
        </Row>
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 12, marginBottom: 6 }}>{tl('{0} transactions', { 0: tx?.total || 0 })}</Txt>
        {txLoading ? <Loading /> : !rows.length ? <Empty icon="receipt-long" title={tl('No transactions yet')} /> : (
          <View style={{ gap: 6 }}>
            {rows.map((t) => (
              <Card key={t.id} onPress={() => open(t)} style={{ padding: 12, gap: 3 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt v="titleMd" style={{ flex: 1 }} numberOfLines={1}>{t.member_name}</Txt>
                  <Txt v="titleMd" color={t.amount < 0 ? C.error : C.onSurface}>{formatSAR(t.amount)}</Txt>
                </Row>
                <Txt numberOfLines={2}>{t.description}</Txt>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt color={C.onSurfaceVariant} style={{ fontSize: 11, flex: 1 }}>{t.transaction_id} · {formatDateTime(t.created_at)} · {t.method || '—'}</Txt>
                  <Badge status={t.status} label={tl(t.status)} />
                </Row>
              </Card>
            ))}
            <Row style={{ justifyContent: 'space-between' }}>
              <Button small variant="ghost" title={tl('Prev')} disabled={page === 1} onPress={() => setPage(page - 1)} />
              <Txt color={C.onSurfaceVariant}>{tl('Page')} {page} / {tx?.pages || 1}</Txt>
              <Button small variant="ghost" title={tl('Next')} disabled={page >= (tx?.pages || 1)} onPress={() => setPage(page + 1)} />
            </Row>
          </View>
        )}
      </Section>
      {txn ? <Invoice t={txn} onClose={() => setTxn(null)} /> : null}
    </Screen>
  );
}
