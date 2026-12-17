import { MoreMenu } from '../../../components/Portal';
import { useAdminCounts } from '../../../components/admin/AdminChrome';
import { PUBLIC_SITE } from '../../../config';
import { tl } from '../../../i18n';

export default function AdminMore() {
  const counts = useAdminCounts();
  return (
    <MoreMenu portalName={tl('Admin Console')} badges={counts} groups={[
      { label: tl('Overview'), items: [
        { label: tl('Notifications'), icon: 'notifications', path: '/admin/notifications' },
        { label: tl('Reviews'), icon: 'reviews', path: '/admin/reviews' },
        { label: tl('Staff activity'), icon: 'manage_history', path: '/admin/staff-activity' },
        { label: tl('Insights'), icon: 'insights', path: '/admin/analytics' },
      ] },
      { label: tl('Operations'), items: [
        { label: tl('Trainers & Courses'), icon: 'school', path: '/admin/trainers' },
        { label: tl('Nutrition'), icon: 'restaurant', path: '/admin/nutrition' },
        { label: tl('Staff'), icon: 'badge', path: '/admin/staff' },
        { label: tl('Shop Products'), icon: 'storefront', path: '/admin/shop' },
        { label: tl('Shop Orders'), icon: 'shopping_bag', path: '/admin/shop-orders' },
        { label: tl('Trainer Hours'), icon: 'schedule', path: '/admin/trainer-hours' },
      ] },
      { label: tl('Registrations'), items: [
        { label: tl('Registrations'), icon: 'how_to_reg', path: '/admin/registrations' },
        { label: tl('Member Lookup'), icon: 'person_search', path: '/admin/member-lookup' },
        { label: tl('Add a walk-in'), icon: 'person_add', path: '/admin/walk-in' },
      ] },
      { label: tl('Facility'), items: [
        { label: tl('Machines & QR'), icon: 'precision_manufacturing', path: '/admin/machines' },
        { label: tl('Facilities'), icon: 'meeting_room', path: '/admin/facilities' },
        { label: tl('Classes'), icon: 'event', path: '/admin/classes' },
      ] },
      { label: tl('Finance'), items: [
        { label: tl('ZATCA e-invoicing'), icon: 'receipt_long', path: '/admin/zatca' },
        { label: tl('Reports'), icon: 'assessment', path: '/admin/reports' },
      ] },
      { label: tl('Public Website'), items: [
        { label: tl('Site Content'), icon: 'web', path: '/admin/site-content' },
        { label: tl('Facilities & Articles'), icon: 'view_list', path: '/admin/site-lists' },
        { label: tl('Membership Plans'), icon: 'sell', path: '/admin/site-plans' },
        { label: tl('Website Inbox'), icon: 'inbox', path: '/admin/site-inbox' },
        { label: tl('Missing Arabic'), icon: 'translate', path: '/admin/missing-arabic' },
      ] },
      { label: tl('System'), items: [
        { label: tl('Settings'), icon: 'settings', path: '/admin/settings' },
        { label: tl('Security'), icon: 'security', path: '/admin/security' },
        { label: tl('Change password'), icon: 'lock_reset', path: '/admin/change-password' },
        { label: tl('Open public website'), icon: 'public', path: '/admin/website', url: PUBLIC_SITE },
      ] },
    ]} />
  );
}
