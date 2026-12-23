import { PortalStack } from '../../components/Portal';
import { tl } from '../../i18n';

export default function OwnerLayout() {
  return (
    <PortalStack base="/owner" titles={{
      notifications: tl('Notifications'), security: tl('Security'), 'change-password': tl('Change password'),
    }} />
  );
}
