import { Pressable, Text } from 'react-native';
import { lang, setLang } from '../i18n';
import { C, F, R } from '../ui/theme';

/** EN | ع — restarts the app in the other language. */
export default function LangToggle({ style }) {
  const other = lang === 'ar' ? 'en' : 'ar';
  return (
    <Pressable onPress={() => setLang(other)} accessibilityLabel={other === 'ar' ? 'العربية' : 'English'}
      style={[{ flexDirection: 'row', borderWidth: 1, borderColor: C.surfaceHighest, borderRadius: R.lg, overflow: 'hidden', alignSelf: 'flex-start' }, style]}>
      {['en', 'ar'].map((l) => (
        <Text key={l} style={{ paddingHorizontal: 12, paddingVertical: 6, fontFamily: F.bold, fontSize: 12, color: lang === l ? C.onPrimaryContainer : C.onSurfaceVariant, backgroundColor: lang === l ? C.primaryContainer : 'transparent' }}>
          {l === 'en' ? 'EN' : 'عربي'}
        </Text>
      ))}
    </Pressable>
  );
}
