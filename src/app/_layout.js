// Root: fonts, splash, sign-in state, toasts/dialogs, and the guard that sends each account to
// its own portal (member, admin, coach, desk, shop, nutrition).
import '../lib/storage';
import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { BebasNeue_400Regular } from '@expo-google-fonts/bebas-neue';
import { Montserrat_400Regular, Montserrat_400Regular_Italic, Montserrat_700Bold, Montserrat_800ExtraBold } from '@expo-google-fonts/montserrat';
import { Tajawal_400Regular, Tajawal_700Bold, Tajawal_800ExtraBold } from '@expo-google-fonts/tajawal';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../context/auth';
import { FeedbackHost } from '../ui/feedback';
import { C } from '../ui/theme';
import { homeFor, isStaff, isCoach, isDesk, isShop, isNutritionist } from '../utils/roleHome';

SplashScreen.preventAutoHideAsync().catch(() => {});

const PORTAL_OK = {
  member: (u) => u?.role === 'member',
  admin: isStaff,
  coach: isCoach,
  desk: isDesk,
  shop: isShop,
  nutrition: isNutritionist,
};
const PUBLIC = new Set(['login', 'forgot-password']);

function Guard() {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const top = segments[0];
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
  });
  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: C.surface }} />;
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.surface }, animation: 'fade' }} />
        <Guard />
        <FeedbackHost />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
