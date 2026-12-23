import { PortalTabs } from '../../../components/Portal';
import { tl } from '../../../i18n';

export default function OwnerTabs() {
  return (
    <PortalTabs base="/owner" title={tl('Owner dashboard')} tabs={[
      { name: 'index', title: tl('Overview'), icon: 'insights' },
      { name: 'members', title: tl('Members'), headerTitle: tl('Members & visits'), icon: 'groups' },
      { name: 'revenue', title: tl('Revenue'), icon: 'payments' },
      { name: 'staff', title: tl('Staff'), icon: 'badge' },
      { name: 'more', title: tl('More'), icon: 'menu' },
    ]} />
  );
}
