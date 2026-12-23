// Forced password change (must_change_password): nothing else opens until it's done.
import { useRouter } from 'expo-router';
import AuthShell from '../components/AuthShell';
import ChangePasswordForm from '../components/ChangePasswordForm';
import { useAuth } from '../context/auth';
import { Txt, LinkText, S } from '../ui';
import { tl } from '../i18n';
import { homeFor } from '../utils/roleHome';
import { confirm } from '../ui/feedback';

export default function ChangePasswordScreen() {
  const router = useRouter();
  const { logout, user } = useAuth();
  return (
    <AuthShell>
      <Txt v="headlineLg" upper style={{ marginBottom: S.xs }}>{tl('Change password')}</Txt>
      <ChangePasswordForm forced onDone={(me) => router.replace(homeFor(me || { ...user, must_change_password: false }))} />
      <LinkText style={{ marginTop: S.lg }} onPress={async () => { if (!(await confirm({ title: tl('Sign out'), message: tl('Do you want to sign out?'), confirmText: tl('Sign out') }))) return; await logout(); router.replace('/login'); }}>{tl('Sign out')}</LinkText>
    </AuthShell>
  );
}
