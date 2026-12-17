// Coach → Machine videos: how-to videos for each machine. Basic = free; Advanced / Premium are in
// some plans or bought. New videos and changes wait for an admin; hiding is immediate.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useApi, useDebounced } from '../../hooks/useApi';
import { coachService } from '../../services/coachService';
import VideoEditor, { TIERS, TIER_LABEL, TIER_TONE } from '../../components/VideoEditor';
import VideoPlayer from '../../components/VideoPlayer';
import { formatSAR } from '../../utils/money';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Chips, Select, SearchBar, Empty, Loading, Stat, StatGrid, C, S } from '../../ui';

const NEW = { exercise_id: '', tier: 'basic', title: '', title_ar: '', video_url: '', duration_minutes: 5, price: '', description: '', description_ar: '', is_active: true };
const APPROVAL = { pending: [tl('Waiting for approval'), 'warn'], rejected: [tl('Not approved — edit to send again'), 'bad'] };

export default function CoachVideos() {
  const [tier, setTier] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null);
  const search = useDebounced(q);
  const { data: everything, refetch: refetchAll, pull, refreshing } = useApi(() => coachService.videos(), [], { poll: 15000 });
  const { data, loading, refetch: refetchList } = useApi(() => coachService.videos({ tier: tier || undefined, status: status || undefined, q: search || undefined }), [tier, status, search], { poll: 15000 });
  const { data: machines } = useApi(() => coachService.machines(), [], { showError: false });
  const refetch = () => { refetchAll(); refetchList(); };
  const all = useMemo(() => (Array.isArray(everything) ? everything : []), [everything]);
  const list = Array.isArray(data) ? data : [];
  const sold = all.reduce((a, v) => a + (v.purchases || 0), 0);
  const revenue = all.reduce((a, v) => a + Number(v.revenue || 0), 0);
  const machineList = Array.isArray(machines) ? machines : machines?.results || [];
  return (
    <Screen onRefresh={() => { pull(); refetchList(); }} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Teach members how to use each machine. Basic videos are free; Advanced and Premium videos are included with some plans or bought by members.')}</Txt>
      <Button small icon="add" title={tl('+ Add video')} disabled={!machineList.length} onPress={() => setEditing(NEW)} style={{ alignSelf: 'flex-start', marginBottom: S.sm }} />
      <StatGrid>
        <Stat icon="smart-display" label={tl('Videos')} value={all.length} />
        <Stat icon="lock-open" tone="good" label={tl('Free (basic)')} value={all.filter((v) => v.tier === 'basic').length} />
        <Stat icon="shopping-cart" label={tl('Bought by members')} value={sold} />
        <Stat icon="payments" tone="good" label={tl('Video sales')} value={formatSAR(revenue)} />
      </StatGrid>
      <Chips value={tier} onChange={setTier} options={[{ value: '', label: tl('All') }, ...TIERS.map(([k, l]) => ({ value: k, label: l }))]} />
      <Select value={status} onChange={setStatus} allowClear placeholder={tl('Any approval state')} options={[{ value: 'approved', label: tl('Live') }, { value: 'pending', label: tl('Waiting for approval') }, { value: 'rejected', label: tl('Not approved') }]} />
      <SearchBar value={q} onChangeText={setQ} placeholder={tl('Search title or machine…')} />
      {loading && !data ? <Loading /> : !list.length ? <Empty icon="smart-display" title={tier || status || q ? tl('No videos match.') : tl('No videos yet — pick a machine and add your first how-to.')} /> : (
        <View style={{ gap: S.sm }}>
          {list.map((v) => (
            <Card key={v.id} style={{ gap: 6 }}>
              <VideoPlayer url={v.video_url} thumbnail={v.thumbnail_url} />
              <Row wrap gap={4}>
                {APPROVAL[v.approval_status] ? <Badge label={APPROVAL[v.approval_status][0]} tone={APPROVAL[v.approval_status][1]} /> : null}
                {v.pending_change ? <Badge label={tl('Change waiting')} tone="warn" /> : null}
                <Badge label={TIER_LABEL[v.tier]} tone={TIER_TONE[v.tier]} />
                {!v.is_active ? <Badge label={tl('Hidden')} tone="bad" /> : null}
              </Row>
              <Txt v="titleMd">{v.title}</Txt>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{v.exercise}{v.machine_id ? ` · ${v.machine_id}` : ''} · {tl('{0} min', { 0: v.duration_minutes })} · {v.tier === 'basic' ? tl('Free') : `${formatSAR(v.price)} · ${tl('{0} sold', { 0: v.purchases })}`}</Txt>
              <Button small variant="secondary" icon="edit" title={tl('Edit')} onPress={() => setEditing({ ...v, price: v.tier === 'basic' ? '' : v.price })} style={{ alignSelf: 'flex-start' }} />
            </Card>
          ))}
        </View>
      )}
      {editing ? <VideoEditor video={editing} machines={machineList} onClose={() => setEditing(null)} onSaved={refetch}
        api={{ add: coachService.addVideo, update: coachService.updateVideo, remove: coachService.deleteVideo, thumbnail: coachService.uploadVideoThumbnail }} /> : null}
    </Screen>
  );
}
