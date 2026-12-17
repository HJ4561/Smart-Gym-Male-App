import { View, ActivityIndicator } from 'react-native';
import { C } from '../ui/theme';

// The guard in _layout sends people to sign-in or their portal.
export default function Index() {
  return <View style={{ flex: 1, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={C.primaryContainer} /></View>;
}
