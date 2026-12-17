// Admin → search everything: members (Iqama, name, email, phone), signups, shop orders, machines.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import api from '../../services/api';
import { useDebounced } from '../../hooks/useApi';
import { appPath } from '../../utils/links';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Section, SearchBar, Empty, Loading, Icon, C, S } from '../../ui';

const GROUPS = [['members', tl('Members'), 'person'], ['registrations', tl('Registrations'), 'how_to_reg'], ['orders', tl('Shop orders'), 'shopping_bag'], ['machines', tl('Machines'), 'precision_manufacturing']];

export default function AdminSearch() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const term = useDebounced(q.trim(), 250);
  useEffect(() => {
    if (term.length < 2) { setResults(null); return undefined; }
    let alive = true;
    setBusy(true);
    api.get('/admin/search/', { params: { q: term } }).then(({ data }) => { if (alive) setResults(data); }).catch(() => { if (alive) setResults(null); }).finally(() => { if (alive) setBusy(false); });
    return () => { alive = false; };
  }, [term]);
  const any = results && GROUPS.some(([k]) => results[k]?.length);
  return (
    <Screen>
      <SearchBar value={q} onChangeText={setQ} placeholder={tl('Search members, Iqama, orders, machines…')} />
      {busy ? <Loading /> : !results ? <Txt color={C.onSurfaceVariant}>{tl('Type at least 2 letters.')}</Txt> : !any ? <Empty icon="search-off" title={tl('No matches for “{0}”.', { 0: q.trim() })} /> : (
        GROUPS.filter(([k]) => results[k]?.length).map(([k, label, icon]) => (
          <Section key={k} title={label}>
            <View style={{ gap: 6 }}>
              {results[k].map((r) => (
                <Card key={`${k}-${r.id}`} onPress={() => { const t = appPath(r.path); if (t) router.push(t); }} style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm, padding: 12 }}>
                  <Icon name={icon} color={C.primary} />
                  <View style={{ flex: 1 }}><Txt v="titleMd">{r.title}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{r.subtitle}</Txt></View>
                  <Icon name="chevron-right" />
                </Card>
              ))}
            </View>
          </Section>
        ))
      )}
    </Screen>
  );
}
