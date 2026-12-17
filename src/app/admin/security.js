import { useRouter } from 'expo-router';
import { Screen, Notice } from '../../ui';
import { tl } from '../../i18n';
import SecuritySettings from '../../components/SecuritySettings';

export default function AdminSecurity() {
  const router = useRouter();
  return (
    <Screen>
      <Notice>{tl('Admin accounts always use 2-step verification. Switch how you get codes or make new backup codes here.')}</Notice>
      <SecuritySettings onChangePassword={() => router.push('/admin/change-password')} />
    </Screen>
  );
}
