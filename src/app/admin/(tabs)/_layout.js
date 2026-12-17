import { PortalTabs } from '../../../components/Portal';
import { AdminHeaderRight, useAdminCounts } from '../../../components/admin/AdminChrome';
import { tl } from '../../../i18n';

export default function AdminTabs() {
  const c = useAdminCounts();
  const rest = Object.entries(c).filter(([k]) => !['members', 'approvals', 'finance'].includes(k)).reduce((n, [, v]) => n + (v || 0), 0);
  return (
    <PortalTabs base="/admin" title={tl('Admin Console')} headerRight={() => <AdminHeaderRight />} tabs={[
      { name: 'index', title: tl('Dashboard'), icon: 'dashboard' },
      { name: 'members', title: tl('Members'), icon: 'groups', badge: c.members },
      { name: 'approvals', title: tl('Approvals'), icon: 'fact_check', badge: c.approvals },
      { name: 'finance', title: tl('Finance'), icon: 'payments', badge: c.finance },
      { name: 'more', title: tl('More'), icon: 'menu', badge: rest },
    ]} />
  );
}
