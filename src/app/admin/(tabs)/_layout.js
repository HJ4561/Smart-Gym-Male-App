import { PortalTabs } from '../../../components/Portal';
import { tl } from '../../../i18n';

export default function AdminTabs() {
  return (
    <PortalTabs base="/admin" title={tl('Admin Console')} tabs={[
      { name: 'index', title: tl('Dashboard'), icon: 'dashboard' },
      { name: 'members', title: tl('Members'), icon: 'groups' },
      { name: 'approvals', title: tl('Approvals'), icon: 'fact_check' },
      { name: 'finance', title: tl('Finance'), icon: 'payments' },
      { name: 'more', title: tl('More'), icon: 'menu' },
    ]} />
  );
}
