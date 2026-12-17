import { MoreMenu } from '../../../components/Portal';
import { tl } from '../../../i18n';

export default function CoachMore() {
  return (
    <MoreMenu portalName={tl('Coach Portal')} groups={[
      { label: tl('Coaching'), items: [
        { label: tl('My hours'), icon: 'schedule', path: '/coach/hours' },
        { label: tl('My classes'), icon: 'event', path: '/coach/classes' },
        { label: tl('Machine videos'), icon: 'smart_display', path: '/coach/videos' },
        { label: tl('Reviews'), icon: 'reviews', path: '/coach/reviews' },
        { label: tl('Earnings'), icon: 'payments', path: '/coach/earnings' },
      ] },
      { label: tl('Account'), items: [
        { label: tl('Notifications'), icon: 'notifications', path: '/coach/notifications' },
        { label: tl('Profile & security'), icon: 'manage_accounts', path: '/coach/profile' },
        { label: tl('Change password'), icon: 'lock_reset', path: '/coach/change-password' },
      ] },
    ]} />
  );
}
