import { PortalTabs } from '../../../components/Portal';
import { tl } from '../../../i18n';

export default function CoachTabs() {
  return (
    <PortalTabs base="/coach" title={tl('Coach Portal')} tabs={[
      { name: 'index', title: tl('Dashboard'), icon: 'dashboard' },
      { name: 'sessions', title: tl('Sessions'), headerTitle: tl('1-on-1 sessions'), icon: 'event_available' },
      { name: 'students', title: tl('Students'), icon: 'groups' },
      { name: 'courses', title: tl('Courses'), headerTitle: tl('My courses'), icon: 'school' },
      { name: 'more', title: tl('More'), icon: 'menu' },
    ]} />
  );
}
