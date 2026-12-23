import { MoreMenu } from '../../../components/Portal';
import { tl } from '../../../i18n';

export default function OwnerMore() {
  return (
    <MoreMenu portalName={tl('Owner dashboard')} groups={[
      { title: tl('Account'), items: [
        { label: tl('Notifications'), icon: 'notifications', path: '/owner/notifications' },
        { label: tl('Security'), icon: 'security', path: '/owner/security' },
        { label: tl('Change password'), icon: 'lock_reset', path: '/owner/change-password' },
      ] },
    ]} />
  );
}
