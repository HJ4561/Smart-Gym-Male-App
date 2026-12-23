// Root: fonts, splash, sign-in state, toasts/dialogs, and the guard that sends each account to
// its own portal (member, admin, coach, desk, shop, nutrition).
import '../lib/storage';
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { usePush } from '../lib/push';
import { tl } from '../i18n';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { BebasNeue_400Regular } from '@expo-google-fonts/bebas-neue';
import { Montserrat_400Regular, Montserrat_400Regular_Italic, Montserrat_700Bold, Montserrat_800ExtraBold } from '@expo-google-fonts/montserrat';
import { Tajawal_400Regular, Tajawal_700Bold, Tajawal_800ExtraBold } from '@expo-google-fonts/tajawal';
import { Tinos_400Regular, Tinos_400Regular_Italic, Tinos_700Bold } from '@expo-google-fonts/tinos';
import { FEMALE } from '../variant';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../context/auth';
import { FeedbackHost } from '../ui/feedback';
import UpdateBanner from '../components/UpdateBanner';
import { C } from '../ui/theme';
import { homeFor, isStaff, isCoach, isDesk, isShop, isNutritionist, isOwner } from '../utils/roleHome';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** Shown instead of a blank screen if a page crashes. */
export function ErrorBoundary({ error, retry }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
      <Text style={{ color: C.onSurface, fontSize: 20, fontWeight: '700', textAlign: 'center' }}>{tl('Something went wrong. Please try again.')}</Text>
      <Text style={{ color: C.onSurfaceVariant, textAlign: 'center' }}>{tl('An unexpected error occurred.')}</Text>
      {__DEV__ ? <Text style={{ color: C.error, fontSize: 12 }}>{String(error?.message || error)}</Text> : null}
      <Pressable onPress={retry} style={{ backgroundColor: C.primaryContainer, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 8 }}>
        <Text style={{ color: C.onPrimaryContainer, fontWeight: '700' }}>{tl('Try again')}</Text>
      </Pressable>
    </View>
  );
}

const PORTAL_OK = {
  member: (u) => u?.role === 'member',
  admin: isStaff,
  coach: isCoach,
  desk: isDesk,
  shop: isShop,
  nutrition: isNutritionist,
  owner: isOwner,
};
const PUBLIC = new Set(['login', 'forgot-password']);

function Guard() {
  const { user, loading } = useAuth();
  usePush(loading ? null : user);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const top = segments[0];
    if (top === 'reset-password') return;   // the emailed link works signed in or out
    if (!user) {
      if (!PUBLIC.has(top)) router.replace('/login');
      return;
    }
    if (user.must_change_password) {
      if (top !== 'change-password') router.replace('/change-password');
      return;
    }
    if (!top || PUBLIC.has(top) || (PORTAL_OK[top] && !PORTAL_OK[top](user))) {
      router.replace(homeFor(user));
    }
  }, [user, loading, segments]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (!loading) SplashScreen.hideAsync().catch(() => {}); }, [loading]);
  return null;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    BebasNeue_400Regular, Montserrat_400Regular, Montserrat_400Regular_Italic, Montserrat_700Bold, Montserrat_800ExtraBold,
    Tajawal_400Regular, Tajawal_700Bold, Tajawal_800ExtraBold,
    Tinos_400Regular, Tinos_400Regular_Italic, Tinos_700Bold,
  });
  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: C.surface }} />;
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style={FEMALE ? 'dark' : 'light'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.surface }, animation: 'fade' }} />
        <Guard />
        <UpdateBanner />
        <FeedbackHost />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
