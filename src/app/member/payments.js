// Member → Payments: totals, renew / extend the membership, facility add-ons, locker credit
// (coming soon unless enabled), accepted methods, and the payment history with receipts.
import { useMemo, useState } from 'react';
import { Linking, View } from 'react-native';
import { useApi, useDebounced } from '../../hooks/useApi';
import { paymentsService } from '../../services/paymentsService';
import { membersService } from '../../services/membersService';
import PaySheet from '../../components/PaySheet';
import { formatSAR } from '../../utils/money';
import { formatDate, formatRemaining, formatDay } from '../../utils/format';
import { LOCKER_CREDIT_ENABLED } from '../../config/features';
import { tl, getLocalized } from '../../i18n';
import { Screen, Card, Txt, Label, Row, Button, Badge, Chips, Select, SearchBar, Section, Empty, Loading, Icon, IconBtn, Stat, StatGrid, Progress, C, S } from '../../ui';
import { toast } from '../../ui/feedback';

const RENEW_MONTHS = [1, 3, 6, 12];
const planPrice = (plan, months) => (months >= 12 ? (Number(plan.price_annual) * months) / 12 : Number(plan.price_monthly) * months);
const TYPE_ICON = { subscription: 'card_membership', retail: 'shopping_bag', coaching: 'sports', refund: 'undo', topup: 'account_balance_wallet' };

export default function Payments() {
  const [search, setSearch] = useState('');
  const [pay, setPay] = useState(null);
  const [renewPlan, setRenewPlan] = useState(null);
  const [months, setMonths] = useState(3);
  const q = useDebounced(search);
  const { data: summary, refetch: refetchSummary, pull, refreshing } = useApi(() => paymentsService.summary(), []);
  const { data: tx, loading, refetch: refetchTx } = useApi(() => paymentsService.transactions({ q: q.trim() || undefined }), [q]);
  const { data: methods } = useApi(() => paymentsService.paymentMethods(), [], { showError: false });
  const { data: membership, refetch: refetchMembership } = useApi(() => membersService.myMembership(), [], { showError: false });
  const { data: plans } = useApi(() => membersService.plans(), [], { showError: false });
  const { data: facilities, refetch: refetchFacilities } = useApi(() => membersService.facilities(), [], { showError: false });
  const list = Array.isArray(tx) ? tx : tx?.results || [];
  const credit = summary?.locker_credit;
  const balance = Number(credit?.balance ?? 0);
  const room = Math.max(0, Number(credit?.max_cap ?? 0) - balance);
  const active = useMemo(() => (Array.isArray(plans) ? plans : plans?.results || []).filter((p) => p.is_active !== false), [plans]);
  const selected = renewPlan ?? membership?.plan?.id ?? active[0]?.id;
  const plan = active.find((p) => p.id === selected);
  const refreshAll = () => { refetchSummary(); refetchTx(); refetchMembership(); refetchFacilities(); };

  const topup = (amount) => {
    if (amount > room) { toast.error(tl('Your locker credit is capped — you can add up to {0}.', { 0: formatSAR(room) })); return; }
    setPay({ request: { purpose: 'locker_topup', amount }, title: tl('Top up {0}', { 0: formatSAR(amount) }), allowCredit: false });
  };

  return (
    <Screen onRefresh={() => { pull(); refreshAll(); }} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.md }}>
        {LOCKER_CREDIT_ENABLED ? tl('Renew your membership, top up locker credit and see every payment you’ve made.') : tl('Renew your membership and see every payment you’ve made.')}
      </Txt>
      <StatGrid>
        <Stat icon="payments" tone="brand" label={tl('Total paid')} value={formatSAR(summary?.total_spent)} />
        <Stat icon="account_balance_wallet" tone="brand" label={tl('Locker credit')} value={LOCKER_CREDIT_ENABLED ? formatSAR(balance) : tl('Coming soon')} />
        <Stat icon="hourglass-bottom" label={tl('Membership left')} value={formatRemaining(membership?.time_remaining)} />
        <Stat icon="undo" label={tl('Refunded')} value={formatSAR(summary?.refunded_amount)} />
      </StatGrid>

      <Card style={{ gap: S.sm, marginBottom: S.md }}>
        <Label>{tl('Membership')}</Label>
        {membership ? (
          <>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="titleLg">{membership.plan?.display_name}</Txt>
              <Badge status={membership.time_remaining?.expired ? 'expired' : membership.status} label={membership.time_remaining?.expired ? tl('Expired') : tl(membership.status)} />
            </Row>
            <Txt color={C.onSurfaceVariant}>{tl('Valid until')} {formatDate(membership.expiry_date)} · {formatRemaining(membership.time_remaining)}</Txt>
          </>
        ) : <Txt color={C.onSurfaceVariant}>{tl('No membership found.')}</Txt>}
        {membership && active.length ? (
          <>
            <Select label={tl('Renew / extend')} value={selected} onChange={(v) => setRenewPlan(Number(v))} options={active.map((p) => ({ value: p.id, label: getLocalized(p, 'display_name') || p.display_name }))} />
            <Chips value={months} onChange={setMonths} options={RENEW_MONTHS.map((m) => ({ value: m, label: tl('{0} mo', { 0: m }) }))} />
            {plan ? <Button icon="credit_card" title={`${tl('Pay')} ${formatSAR(planPrice(plan, months))}`} full
              onPress={() => setPay({ request: { purpose: 'renewal', plan_id: plan.id, months }, title: tl('Renew {0} · {1} mo', { 0: plan.display_name, 1: months }), allowCredit: true })} /> : null}
            <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Time is added after your current expiry date (or from today if it has expired).')}</Txt>
          </>
        ) : null}
      </Card>

      {Array.isArray(facilities) && facilities.length ? (
        <Card style={{ gap: S.sm, marginBottom: S.md }}>
          <Label>{tl('Facility add-ons')}</Label>
          {facilities.map((f) => (
            <Row key={f.id} style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Txt v="titleMd">{getLocalized(f, 'name')}</Txt>
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{f.owned ? tl('Included until {0}', { 0: formatDate(f.expires_on) }) : `${formatSAR(f.monthly_price)} / ${tl('month')}`}</Txt>
              </View>
              {f.owned ? <Badge label={tl('Active')} tone="good" /> : f.addon_price ? (
                <Button small title={`${tl('Add ·')} ${formatSAR(f.addon_price)}`} onPress={() => setPay({ request: { purpose: 'facility_addon', facility_id: f.id }, title: tl('{0} · {1} mo', { 0: f.name, 1: f.months_remaining }), allowCredit: true })} />
              ) : <Txt v="labelMd" color={C.onSurfaceVariant}>{tl('Renew first')}</Txt>}
            </Row>
          ))}
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Added facilities cost the monthly price × months left on your membership (a started month counts), and end when your membership does.')}</Txt>
        </Card>
      ) : null}

      <Card style={{ gap: S.sm, marginBottom: S.md }}>
        <Label>{tl('Locker credit')}</Label>
        {!LOCKER_CREDIT_ENABLED ? (
          <Row style={{ alignItems: 'flex-start' }}>
            <Icon name="schedule" color={C.primary} />
            <View style={{ flex: 1 }}>
              <Txt v="titleMd">{tl('Coming soon')}</Txt>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Topping up and paying with locker credit will be available soon.')}{balance > 0 ? ` ${tl('Your balance of {0} is saved.', { 0: formatSAR(balance) })}` : ''}</Txt>
            </View>
          </Row>
        ) : (
          <>
            <Txt v="headlineLg">{formatSAR(balance)}</Txt>
            <Progress value={credit?.max_cap ? balance / Number(credit.max_cap) : 0} />
            <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Cap')} {formatSAR(credit?.max_cap)} {tl('· use it in the shop and for sessions, courses and renewals.')}</Txt>
            <Row>{[25, 50, 100].map((a) => <Button key={a} small variant="secondary" title={`+${a}`} disabled={a > room} onPress={() => topup(a)} />)}</Row>
          </>
        )}
      </Card>

      <Card style={{ gap: S.sm, marginBottom: S.md }}>
        <Label>{tl('Payment methods')}</Label>
        <Row wrap gap={6}>{(methods?.accepted || ['mada', 'Visa', 'Mastercard', 'STC Pay', ...(LOCKER_CREDIT_ENABLED ? ['Locker credit'] : [])]).map((m) => <Badge key={m} label={m} tone="neutral" />)}</Row>
        {methods?.recent?.length ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Recently used:')} {methods.recent.join(' · ')}</Txt> : null}
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Cards are entered on Moyasar’s secure form at checkout and never stored by Smart Gym.')}</Txt>
      </Card>

      <Section title={tl('Payment history')}>
        <SearchBar value={search} onChangeText={setSearch} placeholder={tl('Search...')} />
        {loading ? <Loading /> : !list.length ? <Empty icon="receipt-long" title={tl('No payments yet')} /> : (
          <View style={{ gap: 6 }}>
            {list.map((t) => (
              <Card key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm, padding: 12 }}>
                <Icon name={TYPE_ICON[t.transaction_type] || 'payments'} color={C.primary} />
                <View style={{ flex: 1 }}>
                  <Txt v="titleMd" numberOfLines={2}>{t.description}</Txt>
                  <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{t.transaction_id} · {formatDay(t.created_at)}{t.payment_method_label ? ` · ${t.payment_method_label}` : ''}</Txt>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Txt v="titleMd" color={Number(t.amount) < 0 || t.transaction_type === 'refund' ? C.error : C.onSurface}>{formatSAR(t.amount)}</Txt>
                  <Badge status={t.status === 'settled' ? 'paid' : t.status} label={tl(t.status === 'settled' ? 'paid' : t.status)} />
                </View>
                {t.receipt_url ? <IconBtn icon="receipt-long" color={C.primary} label={tl('Receipt · إيصال')} onPress={() => Linking.openURL(t.receipt_url)} /> : null}
              </Card>
            ))}
          </View>
        )}
      </Section>

      <PaySheet request={pay?.request || null} title={pay?.title || ''} allowCredit={pay?.allowCredit}
        onPaid={() => { toast.success(tl('Payment complete')); refreshAll(); }} onClose={() => { setPay(null); refreshAll(); }} />
    </Screen>
  );
}
