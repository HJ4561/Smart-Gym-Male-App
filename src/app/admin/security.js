import { useRouter } from 'expo-router';
import { Screen } from '../../ui';
import SecuritySettings from '../../components/SecuritySettings';

export default function AdminSecurity() {
  const router = useRouter();
  return <Screen><SecuritySettings onChangePassword={() => router.push('/admin/change-password')} /></Screen>;
}
