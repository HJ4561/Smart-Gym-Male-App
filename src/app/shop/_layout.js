import { PortalStack } from '../../components/Portal';
import { tl } from '../../i18n';

export default function ShopLayout() {
  return <PortalStack base="/shop" titles={{ categories: tl('Categories'), promos: tl('Promo codes'), notifications: tl('Notifications'), account: tl('Profile & security'), 'change-password': tl('Change password') }} />;
}
