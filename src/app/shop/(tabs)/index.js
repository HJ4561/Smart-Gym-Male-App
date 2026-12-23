// Shop portal → Today: orders to prepare, stock, approvals, sales.
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApi } from '../../../hooks/useApi';
import { adminService } from '../../../services/adminService';
import { formatSAR } from '../../../utils/money';
import { tl } from '../../../i18n';
import { Screen, Card, Txt, Loading, Stat, StatGrid, Icon, C, S } from '../../../ui';
import ClockCard from '../../../components/ClockCard';

export default function ShopHome() {
  const router = useRouter();
  const { data, loading, pull, refreshing } = useApi(() => adminService.shopStats(), [], { poll: 30000 });
  const tiles = [
    [tl('Orders to prepare'), data?.orders_to_prepare, 'inventory_2', 'warn', '/shop/orders?tab=open'],
    [tl('Waiting for approval'), data?.waiting_approval, 'hourglass-top', 'warn', '/shop/products'],
    [tl('Low stock'), data?.low_stock, 'trending-down', 'warn', '/shop/products'],
    [tl('Out of stock'), data?.out_of_stock, 'remove-shopping-cart', 'bad', '/shop/products'],
    [tl('Products on sale'), data?.products, 'storefront', undefined, '/shop/products'],
    [tl('Orders, 30 days'), data?.orders_30d, 'receipt_long', undefined, '/shop/orders'],
    [tl('Sales, 30 days'), data ? formatSAR(data.sales_30d) : undefined, 'payments', 'good', '/shop/orders'],
  ];
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <ClockCard style={{ marginBottom: S.md }} />
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.md }}>{tl('Prepare and hand over orders, keep stock right, and add products. New products and price changes go live once an admin approves them.')}</Txt>
      {loading && !data ? <Loading /> : <StatGrid>{tiles.map(([label, value, icon, tone, to]) => <Stat key={label} label={label} value={value ?? 0} icon={icon} tone={tone} onPress={() => router.push(to)} />)}</StatGrid>}
      <View style={{ gap: S.sm }}>
        {[['/shop/orders', 'receipt_long', tl('Orders')], ['/shop/products', 'inventory_2', tl('Products')], ['/shop/promos', 'sell', tl('Promo codes')]].map(([to, icon, label]) => (
          <Card key={to} onPress={() => router.push(to)} style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
            <Icon name={icon} color={C.primary} size={26} /><Txt v="titleMd" style={{ flex: 1 }}>{label}</Txt><Icon name="chevron-right" />
          </Card>
        ))}
      </View>
    </Screen>
  );
}
