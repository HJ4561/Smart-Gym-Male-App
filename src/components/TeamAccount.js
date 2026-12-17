// Profile & security for the front desk and shop portals: who you are (set by an admin) and 2-step sign-in.
import { useRouter } from 'expo-router';
import { useAuth } from '../context/auth';
import SecuritySettings from './SecuritySettings';
import { tl } from '../i18n';
import { Screen, Card, Txt, InfoRow, Section, C, S } from '../ui';

export default function TeamAccount({ base }) {
  const router = useRouter();
  const { user } = useAuth();
  return (
    <Screen>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Your name and role are set by an admin. Ask them to change anything here.')}</Txt>
      <Section title={tl('You')}>
        <Card style={{ paddingVertical: 4 }}>
          <InfoRow label={tl('Name')} value={user?.full_name} />
          <InfoRow label={tl('Email')} value={user?.email} />
          <InfoRow label={tl('Role')} value={tl(user?.role || '')} last />
        </Card>
      </Section>
      <Section title={tl('Security')}><SecuritySettings onChangePassword={() => router.push(`${base}/change-password`)} /></Section>
    </Screen>
  );
}
