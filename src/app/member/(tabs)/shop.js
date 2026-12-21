// Member → Shop: supplements & gear. Browse by category or search, add to cart, promo code, pick up
// at the locker or front desk, place the order and pay; "My orders" shows status, details, pay/cancel.
import { useMemo, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useApi, useDebounced } from '../../../hooks/useApi';
import { shopService } from '../../../services/shopService';
import PaySheet from '../../../components/PaySheet';
import { formatSAR } from '../../../utils/money';
import { formatDateTime } from '../../../utils/format';
import { getLocalized, tl } from '../../../i18n';
import { LOCKER_CREDIT_ENABLED } from '../../../config/features';
import { Screen, Card, Txt, Label, Row, Button, Badge, Chips, SearchBar, Empty, Loading, Icon, Sheet, Field, InfoRow, IconBtn, Divider, ErrorBox, C, S, R } from '../../../ui';
import { toast, toastError, confirm } from '../../../ui/feedback';

const ORDER_STATUS = {
  pending: [tl('Awaiting payment'), 'warn'], paid: [tl('Paid — preparing'), 'good'], preparing: [tl('Preparing'), 'good'],
  ready: [tl('Ready for pickup'), 'good'], dispatched: [tl('In your locker'), 'good'], completed: [tl('Collected'), 'neutral'],
  cancelled: [tl('Cancelled'), 'neutral'], refunded: [tl('Refunded'), 'bad'],
};

function OrderDetail({ orderNumber }) {
  const { data: d, loading } = useApi(() => shopService.order(orderNumber), [orderNumber], { showError: false });
  if (loading && !d) return <Loading />;
  if (!d) return <Txt color={C.error}>{tl('Couldn’t load this order. Try again.')}</Txt>;
  return (
    <View style={{ gap: 6, marginTop: S.sm }}>
      {(d.items || []).map((it) => (
        <Row key={it.id} style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}><Txt v="titleMd">{it.product_name}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{it.product_sku} · {it.quantity} × {formatSAR(it.unit_price)}</Txt></View>
          <Txt v="titleMd">{formatSAR(it.line_total)}</Txt>
        </Row>
      ))}
      <Divider />
      <InfoRow label={tl('Subtotal')} value={formatSAR(d.subtotal)} />
      {Number(d.discount) > 0 ? <InfoRow label={d.promo_code ? tl('Discount ({0})', { 0: d.promo_code }) : tl('Discount')} value={`−${formatSAR(d.discount)}`} /> : null}
      <InfoRow label={tl('VAT')} value={formatSAR(d.tax)} />
      <InfoRow label={tl('Total')} value={formatSAR(d.total)} last />
      <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>
        {d.delivery_method === 'counter' ? tl('Pick up at the front desk') : d.locker_number ? tl('Delivered to locker {0}', { 0: d.locker_number }) : tl('Delivered to your locker')}
        {d.ready_at ? ` · ${tl('Ready: {0}', { 0: formatDateTime(d.ready_at) })}` : ''}
        {d.completed_at ? ` · ${tl('Collected: {0}', { 0: formatDateTime(d.completed_at) })}` : ''}
      </Txt>
      {d.notes ? <Txt color={C.onSurfaceVariant}>{d.notes}</Txt> : null}
    </View>
  );
}

function ProductCard({ p, onAdd }) {
  const telemetry = getLocalized(p, 'telemetry');
  return (
    <Card style={{ padding: 0, overflow: 'hidden', flex: 1 }}>
      <View style={{ height: 140, backgroundColor: C.surfaceHigh }}>
        {p.image_url ? <Image source={{ uri: p.image_url }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : <Icon name="shopping_bag" size={40} style={{ alignSelf: 'center', marginTop: 48 }} />}
        <View style={{ position: 'absolute', top: 8, left: 8, gap: 4 }}>
          {getLocalized(p, 'badge_top') ? <Badge label={getLocalized(p, 'badge_top')} tone="brand" /> : null}
          {getLocalized(p, 'badge_secondary') ? <Badge label={getLocalized(p, 'badge_secondary')} tone="neutral" solid /> : null}
        </View>
        {Number(p.total_reviews) > 0 && Number(p.rating) > 0 ? <Badge icon="star" label={`${Number(p.rating).toFixed(1)} (${p.total_reviews})`} tone="neutral" solid style={{ position: 'absolute', top: 8, right: 8 }} /> : null}
      </View>
      <View style={{ padding: 10, gap: 4, flex: 1 }}>
        <Label>{getLocalized(p.category, 'name')}</Label>
        <Txt v="titleMd" numberOfLines={2}>{getLocalized(p, 'name')}</Txt>
        <Txt color={p.is_out_of_stock ? C.error : C.success} style={{ fontSize: 11 }}>{p.is_out_of_stock ? tl('Out of Stock') : getLocalized(p, 'stock_label') || tl('In Stock ({0})', { 0: p.stock_quantity })}</Txt>
        {Array.isArray(telemetry) && telemetry.length ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }} numberOfLines={2}>{telemetry.join(' · ')}</Txt> : null}
        <View style={{ flex: 1 }} />
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <Txt v="titleMd" color={C.primary}>{formatSAR(p.price)}</Txt>
            {p.original_price ? <Txt color={C.outline} style={{ fontSize: 11, textDecorationLine: 'line-through' }}>{formatSAR(p.original_price)}</Txt> : null}
          </View>
          <IconBtn icon="add-shopping-cart" color={p.is_out_of_stock ? C.outline : C.onPrimaryContainer} style={{ backgroundColor: p.is_out_of_stock ? C.surfaceHigh : C.primaryContainer, borderRadius: R.lg }}
            onPress={p.is_out_of_stock ? undefined : () => onAdd(p)} label={tl('Add')} />
        </Row>
      </View>
    </Card>
  );
}

export default function MemberShop() {
  const params = useLocalSearchParams();
  const [tab, setTab] = useState(params.tab === 'orders' ? 'orders' : 'products');
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [openOrder, setOpenOrder] = useState(null);
  const [delivery, setDelivery] = useState('locker');
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState(null);
  const [payOrder, setPayOrder] = useState(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const q = useDebounced(search);

  const { data: categories } = useApi(() => shopService.categories(), []);
  const { data: products, loading, error, refetch: refetchProducts, refreshing, pull } = useApi(() => shopService.products(), []);
  const { data: found } = useApi(() => shopService.products({ search: q.trim() || undefined, category: category !== 'all' ? category : undefined }), [q, category], { showError: false });
  const { data: cart, refetch: refetchCart } = useApi(() => shopService.cart(), [], { showError: false });
  const { data: orders, loading: ordersLoading, refetch: refetchOrders } = useApi(() => shopService.myOrders(), [], { showError: false });

  const list = Array.isArray(products) ? products : [];
  const filtered = Array.isArray(found) ? found : list;
  const cats = Array.isArray(categories) ? categories : [];
  const items = cart?.items || [];
  const subtotal = Number(cart?.subtotal || 0);
  const count = cart?.item_count || 0;
  const discount = promo ? (subtotal * Number(promo.discount_percent)) / 100 : 0;
  const pairs = useMemo(() => { const out = []; for (let i = 0; i < filtered.length; i += 2) out.push(filtered.slice(i, i + 2)); return out; }, [filtered]);

  const add = async (p) => { try { await shopService.addToCart(p.id, 1); toast.success(tl('Added {0}', { 0: getLocalized(p, 'name') })); refetchCart(); } catch (e) { toastError(e, tl('Failed to add')); } };
  const qty = async (id, n) => { try { await shopService.updateCartItem(id, n); refetchCart(); } catch (e) { toastError(e); } };
  const remove = async (id) => { try { await shopService.removeCartItem(id); toast.success(tl('Removed')); refetchCart(); } catch (e) { toastError(e); } };
  const applyPromo = async () => {
    if (!promoInput.trim()) return;
    try { const res = await shopService.applyPromo(promoInput.trim()); setPromo(res); toast.success(tl('{0}: {1}% off', { 0: res.code, 1: res.discount_percent })); } catch (e) { setPromo(null); toastError(e, tl('Invalid promo code')); }
  };
  const checkout = async () => {
    setCheckingOut(true);
    try {
      const order = await shopService.checkout({ delivery_method: delivery, promo_code: promo?.code || '' });
      setCartOpen(false); setPromo(null); setPromoInput('');
      refetchCart(); refetchProducts(); refetchOrders();
      setPayOrder(order);
    } catch (e) { toastError(e, tl('Checkout failed')); } finally { setCheckingOut(false); }
  };
  const cancelOrder = async (o) => {
    if (!(await confirm({ title: tl('Cancel'), message: tl('Cancel order {0}?', { 0: o.order_number }), destructive: true }))) return;
    try { await shopService.cancelOrder(o.order_number); toast.success(tl('Order cancelled')); refetchOrders(); refetchProducts(); } catch (e) { toastError(e, tl('Could not cancel')); }
  };

  return (
    <Screen onRefresh={() => { pull(); refetchCart(); refetchOrders(); }} refreshing={refreshing}>
      <Txt v="headlineLg" upper>{tl('Supplements & Gear')}</Txt>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.md }}>
        {LOCKER_CREDIT_ENABLED ? tl('Order here, pay by card, STC Pay or locker credit, and collect from your locker or the front desk.') : tl('Order here, pay by card or STC Pay, and collect from your locker or the front desk.')}
      </Txt>
      <Card onPress={() => setCartOpen(true)} accent="brand" style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm, marginBottom: S.md }}>
        <View><Icon name="shopping_bag" size={28} color={C.primary} />{count ? <View style={{ position: 'absolute', top: -6, right: -8, backgroundColor: C.primaryContainer, borderRadius: 9, minWidth: 18, alignItems: 'center' }}><Txt v="labelMd" color={C.onPrimaryContainer}>{count}</Txt></View> : null}</View>
        <View style={{ flex: 1 }}><Txt v="titleMd">{tl('Your cart')}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{count} {tl('items ·')} {formatSAR(subtotal)}</Txt></View>
        <Icon name="arrow-forward" color={C.primary} />
      </Card>

      <Chips value={tab} onChange={setTab} options={[{ value: 'products', label: tl('Products') }, { value: 'orders', label: tl('My orders'), count: orders?.length || undefined }]} />

      {tab === 'orders' ? (
        ordersLoading ? <Loading /> : !orders?.length ? <Empty icon="receipt-long" title={tl('No orders yet')} /> : (
          <View style={{ gap: S.sm }}>
            {orders.map((o) => {
              const [label, tone] = ORDER_STATUS[o.status] || [o.status, 'neutral'];
              const open = openOrder === o.order_number;
              return (
                <Card key={o.id}>
                  <Pressable onPress={() => setOpenOrder(open ? null : o.order_number)}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <Txt v="titleMd">{o.order_number}</Txt>
                      <Txt v="titleMd" color={C.primary}>{formatSAR(o.total)}</Txt>
                    </Row>
                    <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>
                      {formatDateTime(o.created_at)} · {o.item_count} {tl(o.item_count === 1 ? 'item' : 'items')} · {o.delivery_method === 'counter' ? tl('Front desk pickup') : tl('Locker {0}', { 0: o.locker_number || '' })}
                    </Txt>
                    <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
                      <Badge label={label} tone={tone} />
                      <Row gap={4}><Txt v="labelMd" color={C.primary}>{open ? tl('Hide details') : tl('Details')}</Txt><Icon name={open ? 'expand-less' : 'expand-more'} color={C.primary} size={18} /></Row>
                    </Row>
                  </Pressable>
                  {o.status === 'pending' ? (
                    <Row style={{ marginTop: S.sm }}>
                      <Button small icon="credit_card" title={tl('Pay')} onPress={() => setPayOrder(o)} />
                      <Button small variant="ghost" title={tl('Cancel')} onPress={() => cancelOrder(o)} />
                    </Row>
                  ) : null}
                  {open ? <OrderDetail orderNumber={o.order_number} /> : null}
                </Card>
              );
            })}
          </View>
        )
      ) : (
        <>
          <Chips value={category} onChange={setCategory} options={[{ value: 'all', label: tl('All Products') }, ...cats.map((c) => ({ value: c.key, label: getLocalized(c, 'name') }))]} />
          <SearchBar value={search} onChangeText={setSearch} placeholder={tl('Search products...')} />
          {error ? <ErrorBox message={tl('Failed to load products.')} onRetry={refetchProducts} /> : null}
          {loading ? <Loading /> : filtered.length === 0 ? (
            <Empty icon="shopping_bag" title={tl('No products')} text={list.length === 0 ? tl('The shop has no products yet — check back soon.') : tl('Try a different filter or search.')} />
          ) : (
            <View style={{ gap: S.sm }}>
              {pairs.map((pair) => (
                <Row key={pair.map((p) => p.id).join('-')} gap={S.sm} center={false}>
                  {pair.map((p) => <ProductCard key={p.id} p={p} onAdd={add} />)}
                  {pair.length === 1 ? <View style={{ flex: 1 }} /> : null}
                </Row>
              ))}
            </View>
          )}
        </>
      )}

      <Sheet visible={cartOpen} onClose={() => setCartOpen(false)} title={tl('Your cart')}
        footer={items.length ? (
          <>
            <Row style={{ justifyContent: 'space-between' }}><Txt color={C.onSurfaceVariant}>{tl('Subtotal')}</Txt><Txt v="titleMd">{formatSAR(subtotal)}</Txt></Row>
            {promo ? <Row style={{ justifyContent: 'space-between' }}><Txt color={C.onSurfaceVariant}>{promo.code}</Txt><Txt v="titleMd" color={C.success}>-{formatSAR(discount)}</Txt></Row> : null}
            <Row style={{ justifyContent: 'space-between' }}><Txt color={C.onSurfaceVariant}>{tl('VAT')}</Txt><Txt color={C.onSurfaceVariant}>{tl('added at checkout')}</Txt></Row>
            <Button title={checkingOut ? tl('Placing order…') : tl('Place order & pay')} loading={checkingOut} onPress={checkout} full />
          </>
        ) : null}>
        {!items.length ? <Empty icon="shopping-cart" title={tl('Cart is empty')} /> : (
          <View style={{ gap: S.sm }}>
            {items.map((it) => (
              <Card key={it.id} style={{ gap: 6 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt v="titleMd" style={{ flex: 1 }}>{getLocalized(it.product, 'name')}</Txt>
                  <Txt v="titleMd">{formatSAR(it.line_total)}</Txt>
                </Row>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{formatSAR(it.product.price)} {tl('each')}</Txt>
                  <Row gap={4}>
                    <IconBtn icon="remove" onPress={() => qty(it.id, Math.max(1, it.quantity - 1))} label="−" />
                    <Txt v="titleMd">{it.quantity}</Txt>
                    <IconBtn icon="add" onPress={() => qty(it.id, it.quantity + 1)} label="+" />
                    <IconBtn icon="delete" color={C.error} onPress={() => remove(it.id)} label={tl('Remove')} />
                  </Row>
                </Row>
              </Card>
            ))}
            <Field label={tl('Promo code')} value={promoInput} onChangeText={(v) => setPromoInput(v.toUpperCase())} autoCapitalize="characters"
              right={<Button title={tl('Apply')} small variant="secondary" onPress={applyPromo} style={{ marginEnd: 6 }} />} />
            <Label>{tl('Pickup')}</Label>
            <Chips value={delivery} onChange={setDelivery} options={[{ value: 'locker', label: tl('Locker pickup'), icon: 'lock' }, { value: 'counter', label: tl('Front desk'), icon: 'storefront' }]} />
          </View>
        )}
      </Sheet>

      <PaySheet request={payOrder ? { purpose: 'shop_order', order_number: payOrder.order_number } : null}
        title={payOrder ? tl('Order {0}', { 0: payOrder.order_number }) : ''} allowCredit
        onPaid={() => { toast.success(tl('Order paid — we’re preparing it')); refetchOrders(); }}
        onClose={() => { setPayOrder(null); refetchOrders(); setTab('orders'); }} />
    </Screen>
  );
}
