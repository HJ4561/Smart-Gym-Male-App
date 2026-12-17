// Member → Trainers: coaches you can book (taking clients, verified, specialty, sort, search).
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApi, useDebounced } from '../../../hooks/useApi';
import { catalogService } from '../../../services/catalogService';
import { formatSAR } from '../../../utils/money';
import { getLocalized, isAr, tl } from '../../../i18n';
import { Screen, Card, Txt, Row, Badge, Chips, SearchBar, Select, Empty, Loading, Icon, Avatar, Stat, StatGrid, C, S } from '../../../ui';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAYS_AR = ['الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'];
export function workingDays(availability = []) {
  const days = [...new Set(availability.filter((a) => a.is_active !== false).map((a) => a.day_of_week))].sort();
  if (!days.length) return '';
  const names = isAr ? DAYS_AR : DAYS;
  const runs = [];
  days.forEach((d) => { const last = runs[runs.length - 1]; if (last && d === last[1] + 1) last[1] = d; else runs.push([d, d]); });
  return runs.map(([a, b]) => (a === b ? names[a] : `${names[a]}–${names[b]}`)).join(isAr ? '، ' : ', ');
}

export default function Trainers() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [show, setShow] = useState('all');
  const [specialty, setSpecialty] = useState('');
  const [sort, setSort] = useState('rating');
  const q = useDebounced(search);
  const { data, loading, refreshing, pull } = useApi(() => catalogService.trainers(), []);
  const { data: found, loading: finding } = useApi(() => catalogService.trainers({
    q: q.trim() || undefined, verified: show === 'verified' ? 'true' : undefined, open: show === 'open' ? 'true' : undefined, specialty: specialty || undefined, sort,
  }), [q, show, specialty, sort]);
  const list = useMemo(() => (Array.isArray(data) ? data : data?.results || []), [data]);
  const specialties = useMemo(() => {
    const count = {};
    list.forEach((t) => (getLocalized(t, 'specialties') || []).forEach((s) => { count[s] = (count[s] || 0) + 1; }));
    return Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([s]) => s);
  }, [list]);
  const shown = Array.isArray(found) ? found : found?.results || [];
  const open = list.filter((t) => t.is_accepting_clients && t.offers_1on1);
  const prices = open.map((t) => Number(t.hourly_rate)).filter((n) => n > 0);

  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.md }}>{tl('Book a 1-on-1 session with a coach. Pick someone below to see their hours and choose a time.')}</Txt>
      <StatGrid>
        <Stat label={tl('Coaches')} value={list.length} />
        <Stat label={tl('Taking new clients')} value={open.length} />
        <Stat label={tl('Verified')} value={list.filter((t) => t.is_verified).length} />
        <Stat label={tl('Sessions from')} value={prices.length ? formatSAR(Math.min(...prices)) : '—'} />
      </StatGrid>
      <Chips value={show} onChange={setShow} options={[{ value: 'all', label: tl('All') }, { value: 'open', label: tl('Taking clients') }, { value: 'verified', label: tl('Verified') }]} />
      <SearchBar value={search} onChangeText={setSearch} placeholder={tl('Search by name, title or specialty…')} />
      <Select label={tl('Sort')} value={sort} onChange={setSort} options={[{ value: 'rating', label: tl('Top rated') }, { value: 'price', label: tl('Lowest price') }, { value: 'experience', label: tl('Most experienced') }]} />
      {specialties.length ? <Chips value={specialty} onChange={setSpecialty} options={[{ value: '', label: tl('Any specialty') }, ...specialties.map((s) => ({ value: s, label: s }))]} /> : null}
      {loading || (finding && !found) ? <Loading /> : !shown.length ? <Empty icon="person-search" title={tl('No trainers found')} text={tl('Try a different search or filter.')} /> : (
        <View style={{ gap: S.sm }}>
          {shown.map((t) => {
            const name = t.user?.full_name || tl('Coach');
            const bookable = t.is_accepting_clients && t.offers_1on1;
            return (
              <Card key={t.id} onPress={() => router.push(`/member/trainers/${t.id}`)} style={{ gap: 8 }}>
                <Row>
                  <View><Avatar uri={t.photo_url} name={name} size={56} /><View style={{ position: 'absolute', bottom: 2, right: 2, width: 12, height: 12, borderRadius: 6, backgroundColor: bookable ? C.success : C.outline, borderWidth: 2, borderColor: C.surfaceLow }} /></View>
                  <View style={{ flex: 1 }}>
                    <Row gap={4}><Txt v="titleLg" numberOfLines={1}>{name}</Txt>{t.is_verified ? <Icon name="verified" size={16} color={C.info} /> : null}</Row>
                    <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }} numberOfLines={1}>{getLocalized(t, 'title')}{getLocalized(t, 'credentials') ? ` · ${getLocalized(t, 'credentials')}` : ''}</Txt>
                    <Row gap={8}>
                      {t.total_reviews > 0 ? <Row gap={2}><Icon name="star" size={14} color="#fbbf24" /><Txt v="labelMd">{Number(t.rating).toFixed(1)} ({t.total_reviews})</Txt></Row> : <Txt v="labelMd" color={C.primary}>{tl('New coach')}</Txt>}
                      {t.years_experience > 0 ? <Txt v="labelMd" color={C.onSurfaceVariant}>{tl('{n} yrs experience', { n: t.years_experience })}</Txt> : null}
                    </Row>
                  </View>
                </Row>
                {(getLocalized(t, 'specialties') || []).length ? <Row wrap gap={4}>{getLocalized(t, 'specialties').slice(0, 4).map((s) => <Badge key={s} label={s} tone="neutral" />)}</Row> : null}
                <Row style={{ justifyContent: 'space-between' }}>
                  <Row gap={4} style={{ flex: 1 }}><Icon name="calendar_month" size={15} /><Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }} numberOfLines={1}>{bookable ? (workingDays(t.availability) || tl('Hours coming soon')) : tl('Not taking new clients')}</Txt></Row>
                  <Txt v="titleMd" color={C.primary}>{t.offers_1on1 && Number(t.hourly_rate) > 0 ? formatSAR(t.hourly_rate) : '—'}<Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}> / {tl('session')}</Txt></Txt>
                </Row>
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
