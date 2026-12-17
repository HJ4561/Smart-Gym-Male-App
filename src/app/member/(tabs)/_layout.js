import { PortalTabs } from '../../../components/Portal';
import { tl } from '../../../i18n';

export default function MemberTabs() {
  return (
    <PortalTabs base="/member" title={tl('Smart Gym')} tabs={[
      { name: 'index', title: tl('Home'), icon: 'grid_view' },
      { name: 'classes', title: tl('Classes'), icon: 'event' },
      { name: 'courses', title: tl('Courses'), icon: 'sports_gymnastics' },
      { name: 'shop', title: tl('Shop'), icon: 'shopping_bag' },
      { name: 'more', title: tl('More'), icon: 'menu' },
    ]} />
  );
}
