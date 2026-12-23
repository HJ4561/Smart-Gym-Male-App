import { useRouter } from 'expo-router';
import { Screen } from '../../ui';
import SecuritySettings from '../../components/SecuritySettings';

export default function OwnerSecurity() {
  const router = useRouter();
  return <Screen><SecuritySettings onChangePassword={() => router.push('/owner/change-password')} /></Screen>;
}
