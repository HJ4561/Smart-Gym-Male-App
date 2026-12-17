// Admin → Missing Arabic: everything with English but no Arabic yet, grouped, with where to fix it.
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApi } from '../../hooks/useApi';
import { adminService } from '../../services/adminService';
import { appPath } from '../../utils/links';
import { isAr, tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Chips, Empty, Loading, LinkText, C, S } from '../../ui';

const FIELD_LABELS = { name: 'Name', title: 'Title', subtitle: 'Subtitle', description: 'Description', bio: 'Bio', credentials: 'Credentials', specialties: 'Specialties', location: 'Room', price_note: 'Price note', badge_top: 'Badge', badge_secondary: 'Second badge', telemetry: 'Key facts', stock_label: 'Stock note', display_name: 'Name', features: 'Features', tier: 'Tier', reward_value: 'Reward', excerpt: 'Summary', content: 'Content', text: 'Text' };

export default function MissingArabic() {
  const router = useRouter();
  const { data, loading, refetch, pull, refreshing } = useApi(() => adminService.missingArabic(), []);
  const [open, setOpen] = useState('');
  const groups = (data?.groups || []).filter((g) => g.count > 0);
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Everything with English text but no Arabic yet. Arabic readers see the English until it is filled in. Open each one and add the Arabic next to the English.')}</Txt>
      <Button small variant="secondary" icon="refresh" title={tl('Refresh')} onPress={refetch} style={{ alignSelf: 'flex-start', marginBottom: S.sm }} />
      {loading && !data ? <Loading /> : !groups.length ? <Empty icon="task-alt" title={tl('Everything has Arabic.')} /> : (
        <>
          <Txt v="titleMd" style={{ marginBottom: 6 }}>{tl('{0} records still need Arabic.', { 0: data.total })}</Txt>
          <Chips value={open} onChange={setOpen} options={[{ value: '', label: tl('All') }, ...groups.map((g) => ({ value: g.key, label: isAr ? g.label_ar : tl(g.label), count: g.count }))]} />
          {groups.filter((g) => !open || g.key === open).map((g) => (
            <View key={g.key} style={{ marginBottom: S.md }}>
              <Txt v="headlineMd" upper style={{ marginBottom: 6 }}>{isAr ? g.label_ar : tl(g.label)} · {g.count}</Txt>
              <View style={{ gap: 6 }}>
                {g.items.map((item) => {
                  const inApp = appPath(item.link);
                  return (
                    <Card key={item.id} style={{ padding: 12, gap: 2 }}>
                      <Txt v="titleMd">{item.name}</Txt>
                      <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Missing:')} {item.fields.map((f) => tl(FIELD_LABELS[f] || f)).join(', ')}</Txt>
                      {inApp ? <LinkText onPress={() => router.push(inApp)}>{tl('Open')}</LinkText> : item.edit_url ? <LinkText onPress={() => Linking.openURL(item.edit_url)}>{tl('Open')} ↗</LinkText> : null}
                    </Card>
                  );
                })}
              </View>
            </View>
          ))}
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Items marked ↗ open in the Django admin (the backend’s own admin pages), where the Arabic fields sit next to the English ones.')}</Txt>
        </>
      )}
    </Screen>
  );
}
