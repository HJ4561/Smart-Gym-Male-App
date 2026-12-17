import { MoreMenu } from '../../../components/Portal';
import { useAuth } from '../../../context/auth';
import { tl } from '../../../i18n';

export default function DeskMore() {
  const mods = new Set(useAuth().user?.modules || []);
  const work = [
    mods.has('registrations') && { label: tl('Website signups'), icon: 'how_to_reg', path: '/desk/registrations' },
    mods.has('classes') && { label: tl('Classes'), icon: 'event', path: '/desk/classes' },
    mods.has('inbox') && { label: tl('Website messages'), icon: 'mail', path: '/desk/inbox' },
  ].filter(Boolean);
  return (
    <MoreMenu portalName={tl('Front Desk')} groups={[
      ...(work.length ? [{ label: tl('Front desk'), items: work }] : []),
      { label: tl('Account'), items: [
        { label: tl('Notifications'), icon: 'notifications', path: '/desk/notifications' },
        { label: tl('Profile & security'), icon: 'manage_accounts', path: '/desk/account' },
        { label: tl('Change password'), icon: 'lock_reset', path: '/desk/change-password' },
      ] },
    ]} />
  );
}
