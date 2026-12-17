// Admin → Facilities: the facilities on the public website that members add to their plan:
// monthly add-on price, bookable, capacity, open / busy / closed, and website visibility.
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { useRouter } from 'expo-router';
import { opsService as api } from '../../services/opsService';
import { useDebounced } from '../../hooks/useApi';
import { errorMessage, fieldErrors } from '../../utils/apiError';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Chips, Select, SearchBar, Field, Toggle, Empty, Loading, Stat, StatGrid, LinkText, C, S } from '../../ui';
import { toast } from '../../ui/feedback';

const TONES = [{ value: 'ok', label: tl('Open') }, { value: 'busy', label: tl('Busy') }, { value: 'closed', label: tl('Closed') }];

export default function AdminFacilities() {
  const router = useRouter();
  const [data, setData] = useState({ summary: null, results: [] });
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(null);
  const [q, setQ] = useState('');
  const [show, setShow] = useState('');
  const [tick, setTick] = useState(0);
  const search = useDebounced(q);
  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        const res = await api.facilityPricing({ q: search || undefined, show: show || undefined });
        if (!alive) return;
        setData(res);
        setDrafts(Object.fromEntries(res.results.map((r) => [r.id, { monthly_price: String(r.monthly_price ?? ''), capacity: String(r.capacity ?? '') }])));
      } catch (e) { toast.error(errorMessage(e)); } finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [search, show, tick]);
  const save = async (row, patch, message = tl('Saved')) => {
    setSaving(row.id);
    try {
      const u = await api.updateFacilityPricing(row.id, patch);
      setData((d) => ({ ...d, results: d.results.map((r) => (r.id === row.id ? u : r)) }));
      setDrafts((dr) => ({ ...dr, [row.id]: { monthly_price: String(u.monthly_price ?? ''), capacity: String(u.capacity ?? '') } }));
      toast.success(`${u.name}: ${message}`);
    } catch (e) { const f = fieldErrors(e); toast.error(f.monthly_price || f.capacity || errorMessage(e)); } finally { setSaving(null); }
  };
  const s = data.summary;
  return (
    <Screen onRefresh={() => setTick((t) => t + 1)} refreshing={false}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('The facilities on the public website, which members can add to their membership. Set each one\'s monthly add-on price, whether it can be booked, its capacity (used for live gym load), and whether it\'s open, busy or closed right now.')}</Txt>
      <Button small icon="add" title={tl('+ Add facility')} onPress={() => router.push('/admin/site-lists?list=facilities&new=1')} style={{ alignSelf: 'flex-start', marginBottom: S.sm }} />
      <StatGrid>
        <Stat label={tl('Facilities')} value={s?.total ?? '—'} />
        <Stat label={tl('On the website')} value={s?.on_website ?? '—'} />
        <Stat label={tl('Bookable add-ons')} value={s?.bookable ?? '—'} />
        <Stat label={tl('Members with add-ons')} value={s?.members_with_addons ?? '—'} />
        <Stat label={tl('Add-on revenue (30 days)')} value={s ? `SAR ${Number(s.addon_revenue_30d).toFixed(2)}` : '—'} />
      </StatGrid>
      <SearchBar value={q} onChangeText={setQ} placeholder={tl('Search facilities…')} />
      <Select value={show} onChange={setShow} allowClear placeholder={tl('All facilities')} options={[{ value: 'bookable', label: tl('Bookable add-ons') }, { value: 'not_bookable', label: tl('Not bookable') }, { value: 'hidden', label: tl('Hidden') }]} />
      {loading ? <Loading /> : !data.results.length ? <Empty title={tl('No facilities yet — add your first one with “+ Add facility”.')} /> : (
        <View style={{ gap: S.sm }}>
          {data.results.map((r) => {
            const d = drafts[r.id] || {};
            const dirty = d.monthly_price !== String(r.monthly_price ?? '') || d.capacity !== String(r.capacity ?? '');
            const busy = saving === r.id;
            return (
              <Card key={r.id} style={{ gap: 6 }}>
                <Row style={{ alignItems: 'flex-start' }}>
                  {r.image_url ? <Image source={{ uri: r.image_url }} style={{ width: 64, height: 64, borderRadius: 8 }} /> : null}
                  <View style={{ flex: 1 }}>
                    <Txt v="titleMd">{r.name}</Txt>
                    <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{[r.category, r.location].filter(Boolean).join(' · ')} · {r.active_members} {tl('with access')}</Txt>
                  </View>
                </Row>
                <Toggle label={r.is_active ? tl('On website') : tl('Hidden')} value={r.is_active} disabled={busy} onChange={() => save(r, { is_active: !r.is_active }, r.is_active ? tl('hidden from the website') : tl('shown on the website'))} />
                <Chips value={r.status_tone} onChange={(v) => v !== r.status_tone && save(r, { status_tone: v }, tl('marked {0}', { 0: TONES.find((t) => t.value === v)?.label.toLowerCase() }))} options={TONES} />
                <Row center={false}>
                  <Field style={{ flex: 1 }} label={tl('Add-on price / month (SAR)')} value={d.monthly_price} keyboardType="decimal-pad" onChangeText={(v) => setDrafts((x) => ({ ...x, [r.id]: { ...d, monthly_price: v } }))} />
                  <Field style={{ flex: 1 }} label={tl('Capacity (people)')} value={d.capacity} keyboardType="number-pad" onChangeText={(v) => setDrafts((x) => ({ ...x, [r.id]: { ...d, capacity: v.replace(/\D/g, '') } }))} />
                </Row>
                <Toggle label={r.is_bookable ? tl('Bookable add-on') : tl('Not bookable')} value={r.is_bookable} disabled={busy} onChange={() => save(r, { is_bookable: !r.is_bookable, monthly_price: d.monthly_price }, r.is_bookable ? tl('no longer bookable') : tl('bookable as an add-on'))} />
                <Row style={{ justifyContent: 'space-between' }}>
                  <LinkText onPress={() => router.push(`/admin/site-lists?list=facilities&edit=${r.id}`)}>{tl('Edit details & photo')}</LinkText>
                  <Button small title={busy ? tl('Saving…') : tl('Save')} loading={busy} disabled={!dirty} onPress={() => save(r, { monthly_price: d.monthly_price, capacity: d.capacity || 0 })} />
                </Row>
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
