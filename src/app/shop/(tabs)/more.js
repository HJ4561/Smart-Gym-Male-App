import { MoreMenu } from '../../../components/Portal';
import { tl } from '../../../i18n';

export default function ShopMore() {
  return (
    <MoreMenu portalName={tl('Shop Portal')} groups={[
      { label: tl('Shop'), items: [
        { label: tl('Categories'), icon: 'category', path: '/shop/categories' },
        { label: tl('Promo codes'), icon: 'sell', path: '/shop/promos' },
      ] },
      { label: tl('Account'), items: [
        { label: tl('Notifications'), icon: 'notifications', path: '/shop/notifications' },
        { label: tl('Profile & security'), icon: 'manage_accounts', path: '/shop/account' },
        { label: tl('Change password'), icon: 'lock_reset', path: '/shop/change-password' },
      ] },
    ]} />
  );
}
