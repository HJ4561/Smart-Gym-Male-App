// A link that doesn't exist in the app (an old notification, a website-only page).
import { useRouter } from 'expo-router';
import { useAuth } from '../context/auth';
import { homeFor } from '../utils/roleHome';
import { tl } from '../i18n';
import { Screen, Empty, Button } from '../ui';

export default function NotFound() {
  const router = useRouter();
  const { user } = useAuth();
  return (
    <Screen>
      <Empty icon="explore-off" title={tl('Page not found')} text={tl('This page isn’t in the app. Go back to your dashboard to continue.')}
        action={<Button title={tl('Return Dashboard')} onPress={() => router.replace(user ? homeFor(user) : '/login')} />} />
    </Screen>
  );
}
