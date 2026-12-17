// Website Inbox (admin console and front desk): messages from the public website's contact form —
// open (marks read), reply by email / call, mark new, archive, delete (admins).
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { siteContentService as api } from '../../services/siteContentService';
import { useAuth } from '../../context/auth';
import { canEdit } from '../../utils/roleHome';
import { useDebounced } from '../../hooks/useApi';
import { errorMessage } from '../../utils/apiError';
import { timeAgo, formatDateTime } from '../../utils/format';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Chips, SearchBar, Empty, Loading, Avatar, C, S } from '../../ui';
import DateField from '../../ui/DateField';
import { toast, confirm } from '../../ui/feedback';

const FILTERS = [
  ['', tl('All'), tl('No messages yet. They appear here when someone uses the contact form.')],
  ['new', tl('New'), tl('You\'re all caught up — no new messages.')],
  ['read', tl('Read'), tl('No read messages.')],
  ['archived', tl('Archived'), tl('Nothing archived.')],
];

export default function SiteInboxScreen() {
  const edit = canEdit(useAuth().user);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState({ counts: {}, results: [] });
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(null);
  const [version, setVersion] = useState(0);
  const search = useDebounced(q);
  const quiet = useRef(false);
  const load = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => { const id = setInterval(() => { quiet.current = true; load(); }, 15000); return () => clearInterval(id); }, [load]);
  useEffect(() => {
    let alive = true;
    const bg = quiet.current; quiet.current = false;
    (async () => {
      if (!bg) setLoading(true);
      try { const res = await api.messages({ status: status || undefined, q: search || undefined, from: from || undefined, to: to || undefined }); if (alive) setData(res); } catch (e) { if (!bg) toast.error(errorMessage(e)); } finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [status, search, from, to, version]);
  const setMsg = async (m, next) => {
    try { await api.updateMessage(m.id, { status: next }); toast.success(next === 'archived' ? tl('Archived') : next === 'read' ? tl('Marked as read') : tl('Marked as new')); load(); } catch (e) { toast.error(errorMessage(e)); }
  };
  const openMsg = async (m) => {
    setOpen(open === m.id ? null : m.id);
    if (m.status !== 'new') return;
    try {
      await api.updateMessage(m.id, { status: 'read' });
      setData((d) => ({ counts: { ...d.counts, new: Math.max(0, (d.counts.new || 0) - 1), read: (d.counts.read || 0) + 1 }, results: d.results.map((x) => (x.id === m.id ? { ...x, status: 'read' } : x)) }));
    } catch (e) { toast.error(errorMessage(e)); }
  };
  const remove = async (m) => {
    if (!(await confirm({ title: tl('Delete'), message: tl('Delete the message from {0} permanently?', { 0: m.name }), destructive: true }))) return;
    try { await api.deleteMessage(m.id); toast.success(tl('Deleted')); load(); } catch (e) { toast.error(errorMessage(e)); }
  };
  const total = Object.values(data.counts || {}).reduce((a, b) => a + b, 0);
  const current = FILTERS.find(([id]) => id === status) || FILTERS[0];
  return (
    <Screen onRefresh={load} refreshing={false}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Messages from the public website\'s contact form. Opening a message marks it as read.')}</Txt>
      <SearchBar value={q} onChangeText={setQ} placeholder={tl('Search name, email, topic or message…')} />
      <Row center={false}>
        <DateField style={{ flex: 1 }} label={tl('From')} value={from} onChange={setFrom} />
        <DateField style={{ flex: 1 }} label={tl('To')} value={to} onChange={setTo} />
      </Row>
      <Chips value={status} onChange={(v) => { setStatus(v); setOpen(null); }} options={FILTERS.map(([id, label]) => ({ value: id, label, count: id ? data.counts?.[id] || 0 : total }))} />
      {loading ? <Loading /> : !data.results.length ? <Empty icon="inbox" title={current[2]} /> : (
        <View style={{ gap: S.sm }}>
          {data.results.map((m) => (
            <Card key={m.id} accent={m.status === 'new' ? 'brand' : undefined} style={{ gap: 6 }}>
              <Pressable onPress={() => openMsg(m)}>
                <Row style={{ alignItems: 'flex-start' }}>
                  <Avatar name={m.name} size={38} />
                  <View style={{ flex: 1 }}>
                    <Row style={{ justifyContent: 'space-between' }}><Txt v="titleMd" style={{ flex: 1 }} numberOfLines={1}>{m.name}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{timeAgo(m.created_at)}</Txt></Row>
                    <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{m.email} · {[m.topic, m.subtopic].filter(Boolean).join(' / ') || tl('General')}</Txt>
                    {open !== m.id ? <Txt numberOfLines={2} style={{ marginTop: 2 }}>{m.message}</Txt> : null}
                  </View>
                </Row>
              </Pressable>
              {open === m.id ? (
                <View style={{ gap: 6 }}>
                  <Txt selectable>{m.message}</Txt>
                  <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{formatDateTime(m.created_at)}{m.lang ? ` · ${tl('Site language:')} ${m.lang.toUpperCase()}` : ''}</Txt>
                  <Row wrap>
                    <Button small icon="reply" title={tl('Reply by email')} onPress={() => Linking.openURL(`mailto:${m.email}?subject=${encodeURIComponent('Re: your message to Smart Gym')}`)} />
                    {m.phone ? <Button small variant="secondary" icon="call" title={m.phone} onPress={() => Linking.openURL(`tel:${m.phone}`)} /> : null}
                    {m.status !== 'new' ? <Button small variant="secondary" title={tl('Mark as new')} onPress={() => setMsg(m, 'new')} /> : null}
                    {m.status !== 'archived' ? <Button small variant="secondary" title={tl('Archive')} onPress={() => setMsg(m, 'archived')} /> : null}
                    {edit ? <Button small variant="danger" icon="delete" title={tl('Delete')} onPress={() => remove(m)} /> : null}
                  </Row>
                </View>
              ) : null}
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}
