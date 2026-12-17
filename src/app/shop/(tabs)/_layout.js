import { PortalTabs } from '../../../components/Portal';
import { tl } from '../../../i18n';

export default function ShopTabs() {
  return (
    <PortalTabs base="/shop" title={tl('Shop Portal')} tabs={[
      { name: 'index', title: tl('Today'), headerTitle: tl('Shop'), icon: 'today' },
      { name: 'orders', title: tl('Orders'), icon: 'receipt_long' },
      { name: 'products', title: tl('Products'), headerTitle: tl('Catalogue'), icon: 'inventory_2' },
      { name: 'more', title: tl('More'), icon: 'menu' },
    ]} />
  );
}
