// Coach → Reviews: what members say after training with me.
import { useState } from 'react';
import { View } from 'react-native';
import { useApi, useDebounced } from '../../hooks/useApi';
import { coachService } from '../../services/coachService';
import { formatDay } from '../../utils/format';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Select, SearchBar, Empty, Loading, Stars, Stat, StatGrid, C, S } from '../../ui';

export default function CoachReviews() {
  const [stars, setStars] = useState('');
  const [q, setQ] = useState('');
  const search = useDebounced(q);
  const { data, loading, pull, refreshing } = useApi(() => coachService.reviews({ rating: stars || undefined, q: search || undefined }), [stars, search], { poll: 15000 });
  const { data: totals } = useApi(() => coachService.reviews(), [], { showError: false });
  const shown = data?.reviews || [];
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('What members say after training with you.')}</Txt>
      {loading && !data ? <Loading /> : (
        <>
          <StatGrid>
            <Stat icon="star" tone="warn" label={tl('Average')} value={data?.total ? Number(data.rating).toFixed(1) : '—'} />
            <Stat icon="reviews" label={tl('Reviews')} value={data?.total ?? 0} />
          </StatGrid>
          {totals?.reviews?.length ? (
            <>
              <Select value={stars} onChange={setStars} allowClear placeholder={tl('All ratings')} options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: tl('{0} stars', { 0: n }) }))} />
              <SearchBar value={q} onChangeText={setQ} placeholder={tl('Search reviews…')} />
            </>
          ) : null}
          {!totals?.reviews?.length ? <Empty icon="reviews" title={tl('No reviews yet.')} /> : !shown.length ? <Empty title={tl('No reviews match.')} /> : (
            <View style={{ gap: S.sm }}>
              {shown.map((r) => (
                <Card key={r.id} style={{ gap: 4 }}>
                  <Row style={{ justifyContent: 'space-between' }}><Stars value={r.rating} size={15} /><Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{r.member} · {formatDay(r.created_at)}</Txt></Row>
                  {r.comment ? <Txt>{r.comment}</Txt> : null}
                </Card>
              ))}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}
