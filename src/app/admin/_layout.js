import { PortalStack } from '../../components/Portal';
import { AdminHeaderRight, SeenTracker } from '../../components/admin/AdminChrome';
import { tl } from '../../i18n';

export const ADMIN_TITLES = {
  notifications: tl('Notifications'), reviews: tl('Reviews'), 'staff-activity': tl('Staff activity'), analytics: tl('Insights'),
  trainers: tl('Trainers & Courses'), nutrition: tl('Nutrition'), staff: tl('Staff'), shop: tl('Shop Products'),
  'shop-orders': tl('Shop Orders'), 'trainer-hours': tl('Trainer Hours'), registrations: tl('Registrations'),
  'member-lookup': tl('Member Lookup'), 'walk-in': tl('Add a walk-in'), machines: tl('Machines & QR'), facilities: tl('Facilities'),
  classes: tl('Classes'), zatca: tl('ZATCA e-invoicing'), reports: tl('Reports'), 'site-content': tl('Site Content'),
  'site-lists': tl('Facilities & Articles'), 'site-plans': tl('Membership Plans'), 'site-inbox': tl('Website Inbox'),
  'missing-arabic': tl('Missing Arabic'), settings: tl('Settings'), security: tl('Security'), 'change-password': tl('Change password'),
};

export default function AdminLayout() {
  return (
    <>
      <PortalStack base="/admin" titles={{ ...ADMIN_TITLES, alerts: tl('Needs attention'), search: tl('Search') }} headerRight={() => <AdminHeaderRight />} />
      <SeenTracker />
    </>
  );
}
