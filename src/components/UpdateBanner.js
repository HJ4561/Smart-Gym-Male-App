// Updates without reinstalling (EAS Update): the app checks for a new version when it opens and when
// it comes back to the front, downloads it quietly, then offers a one-tap restart. Ignored, it's used on
// the next launch anyway. Native-only changes still need a new APK (runtimeVersion "fingerprint" keeps an
// update from ever reaching a build it doesn't fit).
import { useEffect } from 'react';
import { AppState, Pressable, Text, View } from 'react-native';
import * as Updates from 'expo-updates';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tl } from '../i18n';
import { C, F } from '../ui/theme';

async function fetchIfNew() {
  try {
    const { isAvailable } = await Updates.checkForUpdateAsync();
    if (isAvailable) await Updates.fetchUpdateAsync();
  } catch { /* offline: try next time */ }
}

function Banner() {
  const { isUpdatePending } = Updates.useUpdates();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') fetchIfNew(); });
    return () => sub.remove();
  }, []);
  if (!isUpdatePending) return null;
  return (
    <View style={{ position: 'absolute', left: 12, right: 12, bottom: insets.bottom + 70, backgroundColor: C.surfaceHigh, borderColor: C.primaryContainer, borderWidth: 1, borderRadius: 10, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10, elevation: 8 }}>
      <Text style={{ flex: 1, color: C.onSurface, fontFamily: F.bold }}>{tl('A new version of the app is ready.')}</Text>
      <Pressable onPress={() => Updates.reloadAsync().catch(() => {})} style={{ backgroundColor: C.primaryContainer, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 6 }}>
        <Text style={{ color: C.onPrimaryContainer, fontFamily: F.bold }}>{tl('Restart')}</Text>
      </Pressable>
    </View>
  );
}

export default Updates.isEnabled ? Banner : function NoUpdates() { return null; };
