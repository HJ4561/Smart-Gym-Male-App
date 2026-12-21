// The sign-in pages' frame: logo with the red glow, language switch, centred card.
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Txt, Icon, C, S, R, brand } from '../ui';
import LangToggle from './LangToggle';
import { tl } from '../i18n';
import { BRAND, TAGLINE } from '../variant';

export default function AuthShell({ children }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.surfaceLowest }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View pointerEvents="none" style={{ position: 'absolute', right: -120, top: -120, width: 320, height: 320, borderRadius: 160, backgroundColor: brand(0.10) }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: -120, bottom: -120, width: 320, height: 320, borderRadius: 160, backgroundColor: brand(0.08) }} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: S.lg, paddingTop: insets.top + S.lg, paddingBottom: insets.bottom + S.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm, marginBottom: S.xl }}>
          <View style={{ width: 44, height: 44, borderRadius: R.lg, backgroundColor: C.primaryContainer, alignItems: 'center', justifyContent: 'center', elevation: 6, shadowColor: C.primaryContainer, shadowOpacity: 0.5, shadowRadius: 12 }}>
            <Icon name="fitness_center" size={26} color={C.onPrimaryContainer} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt v="headlineMd" upper style={{ lineHeight: 26 }}>{tl(BRAND)}</Txt>
            <Txt v="labelMd" color={C.primary} upper>{tl(TAGLINE)}</Txt>
          </View>
          <LangToggle />
        </View>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
