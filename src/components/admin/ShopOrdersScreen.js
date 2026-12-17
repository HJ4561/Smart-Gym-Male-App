// Shop orders (admin console and the shop portal): paid → preparing → ready / in locker → collected,
// cancel, refund (admins), and payments taken but not delivered ("review") for admins to settle.
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { opsService as api } from '../../services/opsService';
import { useAuth } from '../../context/auth';
import { canEdit } from '../../utils/roleHome';
import { useDebounced } from '../../hooks/useApi';
import { errorMessage } from '../../utils/apiError';
import { formatDateTime } from '../../utils/format';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Chips, Select, SearchBar, Sheet, Empty, Loading, InfoRow, Divider, C, S } from '../../ui';
import DateField from '../../ui/DateField';
import { toast, confirm, ask } from '../../ui/feedback';

const TABS = [['', tl('All')], ['open', tl('To fulfil')], ['pending', tl('Awaiting payment')], ['completed', tl('Collected')], ['refunded', tl('Refunded')], ['cancelled', tl('Cancelled')], ['review', tl('Payments to review')]];
const STATUS = { pending: [tl('Awaiting payment'), 'warn'], paid: [tl('Paid'), 'info'], preparing: [tl('Preparing'), 'info'], ready: [tl('Ready at desk'), 'good'], dispatched: [tl('In locker'), 'good'], completed: [tl('Collected'), 'neutral'], cancelled: [tl('Cancelled'), 'neutral'], refunded: [tl('Refunded'), 'bad'] };
const NEXT = { preparing: tl('Start preparing'), ready: tl('Ready at desk'), dispatched: tl('Put in locker'), completed: tl('Mark collected'), cancelled: tl('Cancel order') };
const OPEN = ['paid', 'preparing', 'ready', 'dispatched'];
const sar = (v) => `SAR ${Number(v || 0).toFixed(2)}`;

export default function ShopOrdersScreen() {
  const admin = canEdit(useAuth().user);
  const params = useLocalSearchParams();
  const [tab, setTab] = useState(TABS.some(([id]) => id && id === params.tab) ? params.tab : '');
  const [search, setSearch] = useState(params.q || '');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [delivery, setDelivery] = useState('');
  const [data, setData] = useState({ counts: {}, results: [] });
  const [review, setReview] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const q = useDebounced(search);
  const quiet = useRef(false);
  const load = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => { const id = setInterval(() => { quiet.current = true; load(); }, 20000); return () => clearInterval(id); }, [load]);
  useEffect(() => {
    let alive = true;
    const bg = quiet.current; quiet.current = false;
    (async () => {
      if (!bg) setLoading(true);
      try {
        const [orders, rv] = await Promise.all([
          tab === 'review' ? Promise.resolve(null) : api.orders({ status: tab, q, filter_placed_after: from || undefined, filter_placed_before: to || undefined, filter_delivery: delivery || undefined }),
          admin ? api.paymentsReview() : Promise.resolve([]),
        ]);
        if (!alive) return;
        if (orders) setData(orders);
        setReview(Array.isArray(rv) ? rv : rv?.results || []);
      } catch (e) { if (!bg) toast.error(errorMessage(e)); } finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [tab, q, version, admin, from, to, delivery]);
  const counts = data.counts || {};
  const tabCount = (id) => (id === 'review' ? review.length : id === 'open' ? OPEN.reduce((n, s) => n + (counts[s] || 0), 0) : id === '' ? Object.values(counts).reduce((a, b) => a + b, 0) : counts[id] || 0);
  const openOrder = async (row) => { try { setOpen(await api.order(row.order_number)); } catch (e) { toast.error(errorMessage(e)); } };
  const move = async (row, status) => {
    if (status === 'cancelled' && !(await confirm({ title: tl('Cancel order'), message: tl('Cancel {0}? Stock is put back.', { 0: row.order_number }), destructive: true }))) return;
    setBusy(true);
    try { await api.setOrderStatus(row.order_number, status); toast.success(`${row.order_number}: ${NEXT[status] || status}`); if (open?.order_number === row.order_number) setOpen(await api.order(row.order_number)); load(); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  const refund = async (row) => {
    const reason = await ask({ title: tl('Refund'), message: `${tl('Refund {0} for {1}?', { 0: sar(row.total), 1: row.order_number })}\n${row.paid_with === 'locker_credit' ? tl('It goes back to the member’s locker credit.') : tl('It is refunded to the card through Moyasar.')}`, placeholder: tl('Reason (optional):'), confirmText: tl('Refund'), destructive: true });
    if (reason === null) return;
    setBusy(true);
    try { await api.refundOrder(row.order_number, { reason }); toast.success(tl('Refunded')); setOpen(null); load(); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  const refundIntent = async (i) => {
    const reason = await ask({ title: tl('Refund'), message: tl('Refund {0} to {1}?\n{2}\n\nReason (optional):', { 0: sar(i.amount), 1: i.member?.name, 2: i.description }), placeholder: tl('Reason (optional):'), confirmText: tl('Refund'), destructive: true });
    if (reason === null) return;
    setBusy(true);
    try { await api.refundPayment(i.id, { reason }); toast.success(tl('Refunded')); load(); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <Screen onRefresh={load} refreshing={false}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Prepare and hand over paid orders. Members are notified at each step. Refunds go back to the card (Moyasar) or to locker credit, whichever was used.')}</Txt>
      <Chips value={tab} onChange={setTab} options={TABS.filter(([id]) => admin || id !== 'review').map(([value, label]) => ({ value, label, count: tabCount(value) }))} />
      {tab !== 'review' ? (
        <>
          <SearchBar value={search} onChangeText={setSearch} placeholder={tl('Search order number or member…')} />
          <Select value={delivery} onChange={setDelivery} allowClear placeholder={tl('Any delivery')} options={[{ value: 'locker', label: tl('Locker') }, { value: 'counter', label: tl('Counter pickup') }, { value: 'delivery', label: tl('Home delivery') }]} />
          <Row center={false}>
            <DateField style={{ flex: 1 }} label={tl('From')} value={from} onChange={setFrom} />
            <DateField style={{ flex: 1 }} label={tl('To')} value={to} onChange={setTo} />
          </Row>
        </>
      ) : null}
      {loading ? <Loading /> : tab === 'review' ? (!review.length ? <Empty title={tl('Nothing to review — every payment was delivered.')} /> : (
        <View style={{ gap: S.sm }}>
          {review.map((i) => (
            <Card key={i.id} accent="warn" style={{ gap: 3 }}>
              <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd" style={{ flex: 1 }}>{i.description}</Txt><Txt v="titleMd">{sar(i.amount)}</Txt></Row>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{i.member?.name} · {i.member?.email} · {formatDateTime(i.created_at)}</Txt>
              <Txt color={C.warning} style={{ fontSize: 12 }}>{i.failure_reason}</Txt>
              {i.moyasar_payment_id ? <Txt selectable style={{ fontSize: 11, fontFamily: 'monospace' }}>{i.moyasar_payment_id}</Txt> : null}
              {admin ? <Button small variant="danger" title={tl('Refund')} disabled={busy} onPress={() => refundIntent(i)} style={{ alignSelf: 'flex-start' }} /> : null}
            </Card>
          ))}
        </View>
      )) : !data.results.length ? <Empty icon="receipt-long" title={tl('No orders here.')} /> : (
        <View style={{ gap: S.sm }}>
          {data.results.map((o) => {
            const [label, tone] = STATUS[o.status] || [o.status, 'neutral'];
            return (
              <Card key={o.order_number} onPress={() => openOrder(o)} style={{ gap: 4 }}>
                <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd">{o.order_number}</Txt><Badge label={label} tone={tone} /></Row>
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{formatDateTime(o.created_at)} · {o.item_count} {tl(o.item_count === 1 ? 'item' : 'items')}</Txt>
                <Txt>{o.member?.name} <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>· {o.member?.email}</Txt></Txt>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{o.delivery_method === 'counter' ? tl('Front desk') : tl('Locker {0}', { 0: o.locker_number })} · {o.paid_with === 'locker_credit' ? tl('Locker credit') : o.paid_with ? tl('Card / STC Pay') : ''}</Txt>
                  <Txt v="titleMd" color={C.primary}>{sar(o.total)}</Txt>
                </Row>
                {(o.next || []).filter((s) => s !== 'cancelled').length ? (
                  <Row wrap>{o.next.filter((s) => s !== 'cancelled').map((s) => <Button key={s} small title={NEXT[s]} disabled={busy} onPress={() => move(o, s)} />)}</Row>
                ) : null}
              </Card>
            );
          })}
        </View>
      )}
      <Sheet visible={!!open} title={open?.order_number} onClose={() => setOpen(null)}
        footer={open ? <Row wrap>
          {(open.next || []).map((s) => <Button key={s} small variant={s === 'cancelled' ? 'danger' : 'primary'} title={NEXT[s]} disabled={busy} onPress={() => move(open, s)} />)}
          {admin && open.refundable ? <Button small variant="danger" title={tl('Refund')} disabled={busy} onPress={() => refund(open)} /> : null}
        </Row> : null}>
        {open ? (
          <View style={{ gap: 6 }}>
            <Txt color={C.onSurfaceVariant}>{open.member?.name} · {open.member?.email}</Txt>
            <Row wrap><Badge label={(STATUS[open.status] || [open.status])[0]} tone={(STATUS[open.status] || [0, 'neutral'])[1]} /><Badge label={open.delivery_method === 'counter' ? tl('Front desk pickup') : tl('Locker {0}', { 0: open.locker_number })} tone="neutral" /></Row>
            {(open.detail?.items || []).map((it) => <Row key={it.id} style={{ justifyContent: 'space-between' }}><Txt style={{ flex: 1 }}>{it.product_name} × {it.quantity}</Txt><Txt>{sar(it.line_total)}</Txt></Row>)}
            <Divider />
            <InfoRow label={tl('Subtotal')} value={sar(open.detail?.subtotal)} />
            {Number(open.detail?.discount) > 0 ? <InfoRow label={tl('Promo {0}', { 0: open.detail.promo_code })} value={`-${sar(open.detail.discount)}`} /> : null}
            <InfoRow label={tl('VAT')} value={sar(open.detail?.tax)} />
            <InfoRow label={tl('Total')} value={sar(open.detail?.total)} last />
            {open.detail?.notes ? <Txt color={C.onSurfaceVariant}>{tl('Note:')} {open.detail.notes}</Txt> : null}
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}
