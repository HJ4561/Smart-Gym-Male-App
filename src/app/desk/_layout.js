import { PortalStack } from '../../components/Portal';
import { tl } from '../../i18n';

export default function DeskLayout() {
  return <PortalStack base="/desk" titles={{ registrations: tl('Website signups'), classes: tl('Classes'), inbox: tl('Website messages'), notifications: tl('Notifications'), account: tl('Profile & security'), 'change-password': tl('Change password') }} />;
}
