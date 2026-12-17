// Admin → Staff activity: every change the team made — who, what, where, when.
import { useState } from 'react';
import { View } from 'react-native';
import { approvalsService as api } from '../../services/approvalsService';
import { useApi, useDebounced } from '../../hooks/useApi';
import { formatDateTime } from '../../utils/format';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Select, SearchBar, Empty, Loading, C, S } from '../../ui';
import DateField from '../../ui/DateField';

const ROLES = [['admin', tl('Admin')], ['manager', tl('Manager')], ['receptionist', tl('Receptionist')], ['shop_manager', tl('Shop manager')], ['trainer', tl('Coach')], ['nutritionist', tl('Nutritionist')]].map(([value, label]) => ({ value, label }));
const METHOD = { POST: C.success, PATCH: C.warning, PUT: C.warning, DELETE: C.error };

export default function StaffActivity() {
  const [q, setQ] = useState('');
  const [actor, setActor] = useState('');
  const [role, setRole] = useState('');
  const [area, setArea] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const search = useDebounced(q);
  const { data: raw, loading, pull, refreshing } = useApi(() => api.activity({ q: search || undefined, actor: actor || undefined, role: role || undefined, area: area || undefined, from: from || undefined, to: to || undefined, page }), [search, actor, role, area, from, to, page], { poll: 30000 });
  const data = raw || { results: [], people: [], areas: [], count: 0, pages: 1 };
  const r1 = (fn) => (v) => { fn(v); setPage(1); };
  return (
    <Screen onRefresh={pull} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Every change your team makes, newest first: approvals at the desk, check-ins, order updates, uploads and edits.')}</Txt>
      <SearchBar value={q} onChangeText={r1(setQ)} placeholder={tl('Search action, page or person…')} />
      <Select value={actor} onChange={r1(setActor)} allowClear placeholder={tl('All: {0}', { 0: tl('Person') })} options={(data.people || []).map((p) => ({ value: String(p.id), label: `${p.name} · ${p.actions}` }))} />
      <Row center={false}>
        <Select style={{ flex: 1 }} value={role} onChange={r1(setRole)} allowClear placeholder={tl('All: {0}', { 0: tl('Role') })} options={ROLES} />
        <Select style={{ flex: 1 }} value={area} onChange={r1(setArea)} allowClear placeholder={tl('All: {0}', { 0: tl('Area') })} options={(data.areas || []).map((a) => ({ value: a, label: tl(a) }))} />
      </Row>
      <Row center={false}>
        <DateField style={{ flex: 1 }} label={tl('From')} value={from} onChange={r1(setFrom)} />
        <DateField style={{ flex: 1 }} label={tl('To')} value={to} onChange={r1(setTo)} />
      </Row>
      {loading ? <Loading /> : !data.results.length ? <Empty icon="manage-history" title={tl('No activity matches.')} /> : (
        <View style={{ gap: 6 }}>
          {data.results.map((a) => (
            <Card key={a.id} style={{ padding: 12, gap: 2 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt v="titleMd" style={{ flex: 1 }}>{a.actor?.name || '—'} <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>· {tl(a.role)}</Txt></Txt>
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{formatDateTime(a.created_at)}</Txt>
              </Row>
              <Txt>{tl(a.action)}</Txt>
              <Txt style={{ fontSize: 11 }} color={C.onSurfaceVariant}><Txt style={{ fontSize: 11 }} color={METHOD[a.method] || C.onSurfaceVariant}>{a.method}</Txt> {String(a.path || '').replace(/^\/api/, '')} · {tl(a.area)}</Txt>
            </Card>
          ))}
          <Row style={{ justifyContent: 'space-between' }}>
            <Button small variant="ghost" title={tl('Previous')} disabled={page <= 1} onPress={() => setPage(page - 1)} />
            <Txt color={C.onSurfaceVariant}>{tl('Page')} {data.page || page} / {data.pages || 1}</Txt>
            <Button small variant="ghost" title={tl('Next')} disabled={page >= (data.pages || 1)} onPress={() => setPage(page + 1)} />
          </Row>
        </View>
      )}
    </Screen>
  );
}
