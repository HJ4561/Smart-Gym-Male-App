import { PortalStack } from '../../components/Portal';
import { tl } from '../../i18n';

export default function MemberLayout() {
  return (
    <PortalStack base="/member" titles={{
      notifications: tl('Notifications'), 'machine-guide': tl('Machine Guide'),
      'player/index': tl('Player'), 'player/[courseId]': tl('Player'), 'courses/[id]': tl('Course'),
      'trainers/index': tl('Trainers'), 'trainers/[id]': tl('Trainer'),
      'nutritionists/index': tl('Nutritionists'), 'nutritionists/[id]': tl('Nutritionist'),
      'nutrition-plan': tl('My Nutrition'), 'my-sessions': tl('My Sessions'), attendance: tl('Attendance'),
      profile: tl('Profile'), payments: tl('Payments'), 'change-password': tl('Change password'),
    }} />
  );
}
