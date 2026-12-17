import { PortalTabs } from '../../../components/Portal';
import { tl } from '../../../i18n';

export default function NutritionTabs() {
  return (
    <PortalTabs base="/nutrition" title={tl('Nutrition Portal')} tabs={[
      { name: 'index', title: tl('Today'), icon: 'today' },
      { name: 'clients', title: tl('Clients'), icon: 'groups' },
      { name: 'notifications', title: tl('Notifications'), icon: 'notifications' },
      { name: 'profile', title: tl('Profile'), headerTitle: tl('Profile & security'), icon: 'manage_accounts' },
    ]} />
  );
}
