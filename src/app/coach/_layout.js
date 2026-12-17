import { PortalStack } from '../../components/Portal';
import { tl } from '../../i18n';

export default function CoachLayout() {
  return (
    <PortalStack base="/coach" titles={{
      notifications: tl('Notifications'), hours: tl('My hours'), 'courses/[courseId]': tl('My courses'), 'students/[memberId]': tl('Student'),
      classes: tl('My classes'), videos: tl('Machine videos'), reviews: tl('Reviews'), earnings: tl('Earnings'), profile: tl('Profile & security'),
      'change-password': tl('Change password'),
    }} />
  );
}
