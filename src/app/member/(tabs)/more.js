import { MoreMenu } from '../../../components/Portal';
import { tl } from '../../../i18n';

export default function MemberMore() {
  return (
    <MoreMenu portalName={tl('Member')} groups={[
      { label: tl('Training'), items: [
        { label: tl('Machine Guide'), icon: 'precision_manufacturing', path: '/member/machine-guide' },
        { label: tl('Player'), icon: 'play_circle', path: '/member/player' },
        { label: tl('Trainers'), icon: 'group', path: '/member/trainers' },
        { label: tl('My Sessions'), icon: 'event_available', path: '/member/my-sessions' },
        { label: tl('Attendance'), icon: 'how_to_reg', path: '/member/attendance' },
      ] },
      { label: tl('Nutrition'), items: [
        { label: tl('My Nutrition'), icon: 'nutrition', path: '/member/nutrition-plan' },
        { label: tl('Nutritionists'), icon: 'restaurant', path: '/member/nutritionists' },
      ] },
      { label: tl('Account'), items: [
        { label: tl('Profile'), icon: 'account_circle', path: '/member/profile' },
        { label: tl('Payments'), icon: 'credit_card', path: '/member/payments' },
        { label: tl('Notifications'), icon: 'notifications', path: '/member/notifications' },
        { label: tl('Change password'), icon: 'lock_reset', path: '/member/change-password' },
      ] },
    ]} />
  );
}
