import { PortalTabs } from '../../../components/Portal';
import { useAuth } from '../../../context/auth';
import { tl } from '../../../i18n';

// Each receptionist sees only the modules an admin ticked for them.
export default function DeskTabs() {
  const mods = new Set(useAuth().user?.modules || []);
  return (
    <PortalTabs base="/desk" title={tl('Front Desk')} tabs={[
      { name: 'index', title: tl('Today'), headerTitle: tl('Today at the desk'), icon: 'today' },
      { name: 'gate', title: tl('Entrance'), icon: 'qr_code_scanner', hidden: !mods.has('gate') },
      { name: 'walk-in', title: tl('Walk-in'), headerTitle: tl('Add a walk-in'), icon: 'person_add', hidden: !mods.has('walk_in') },
      { name: 'members', title: tl('Members'), icon: 'groups', hidden: !mods.has('members') },
      { name: 'more', title: tl('More'), icon: 'menu' },
    ]} />
  );
}
