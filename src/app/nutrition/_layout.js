import { PortalStack } from '../../components/Portal';
import { tl } from '../../i18n';

export default function NutritionLayout() {
  return <PortalStack base="/nutrition" titles={{ 'clients/[memberId]': tl('Client'), 'change-password': tl('Change password') }} />;
}
