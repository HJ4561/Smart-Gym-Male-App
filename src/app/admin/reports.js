// Admin → Reports: CSV reports from live data for a period (gym time); each kept for later download.
import { useState } from 'react';
import { View } from 'react-native';
import { useApi } from '../../hooks/useApi';
import { reportsService } from '../../services/reportsService';
import { errorMessage } from '../../utils/apiError';
import { formatDay, formatDateTime, todayISO } from '../../utils/format';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Chips, Section, Empty, Loading, Icon, C, S } from '../../ui';
import DateField from '../../ui/DateField';
import { toast, confirm } from '../../ui/feedback';

const TODAY = todayISO();
const shift = (s, d) => { const x = new Date(`${s}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };
const first = (s) => `${s.slice(0, 8)}01`;
const PRESETS = {
  this_month: [tl('This month'), () => [first(TODAY), TODAY]],
  last_month: [tl('Last month'), () => { const end = shift(first(TODAY), -1); return [first(end), end]; }],
  last_30: [tl('Last 30 days'), () => [shift(TODAY, -29), TODAY]],
  ytd: [tl('Year to date'), () => [`${TODAY.slice(0, 4)}-01-01`, TODAY]],
  custom: [tl('Custom'), null],
};

export default function AdminReports() {
  const [preset, setPreset] = useState('this_month');
  const [range, setRange] = useState(PRESETS.this_month[1]());
  const [busy, setBusy] = useState(null);
  const { data: templates, loading, refetch: refetchT, pull, refreshing } = useApi(() => reportsService.templates(), []);
  const { data: history, loading: hLoading, refetch: refetchH } = useApi(() => reportsService.history(), []);
  const list = Array.isArray(templates) ? templates : [];
  const past = Array.isArray(history) ? history : history?.results || [];
  const pick = (k) => { setPreset(k); if (PRESETS[k][1]) setRange(PRESETS[k][1]()); };
  const generate = async (t) => {
    setBusy(t.key);
    try { const r = await reportsService.generate({ template_key: t.key, start: range[0], end: range[1] }); toast.success(tl('{0} — {1} rows', { 0: r.name, 1: r.row_count })); await reportsService.download(r); refetchH(); refetchT(); } catch (e) { toast.error(errorMessage(e, tl('Could not generate the report'))); } finally { setBusy(null); }
  };
  const download = async (r) => { try { await reportsService.download(r); } catch (e) { toast.error(errorMessage(e, tl('Could not download the report'))); } };
  const remove = async (r) => {
    if (!(await confirm({ title: tl('Delete'), message: tl('Delete “{0}”?', { 0: r.name }), destructive: true }))) return;
    try { await reportsService.deleteReport(r.report_id); toast.success(tl('Report deleted')); refetchH(); } catch (e) { toast.error(errorMessage(e, tl('Could not delete the report'))); }
  };
  return (
    <Screen onRefresh={() => { pull(); refetchH(); }} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Download real data as CSV (opens in Excel or Google Sheets). Dates are in gym time.')}</Txt>
      <Chips value={preset} onChange={pick} options={Object.entries(PRESETS).map(([value, [label]]) => ({ value, label }))} />
      <Row center={false}>
        <DateField style={{ flex: 1 }} label={tl('From')} value={range[0]} clearable={false} onChange={(v) => { setPreset('custom'); setRange([v, range[1]]); }} />
        <DateField style={{ flex: 1 }} label={tl('To')} value={range[1]} clearable={false} maximumDate={new Date()} onChange={(v) => { setPreset('custom'); setRange([range[0], v]); }} />
      </Row>
      {loading ? <Loading /> : (
        <View style={{ gap: S.sm, marginBottom: S.md }}>
          {list.map((t) => (
            <Card key={t.key} style={{ gap: 4 }}>
              <Row><Icon name={t.icon || 'assessment'} color={C.primary} /><Txt v="titleMd" style={{ flex: 1 }}>{t.title}</Txt></Row>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{t.description}</Txt>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{t.last_generated_at ? tl('Last run {0}', { 0: formatDay(t.last_generated_at) }) : tl('Not run yet')}</Txt>
                <Button small icon="download" title={busy === t.key ? tl('Building…') : tl('Download CSV')} loading={busy === t.key} disabled={!range[0] || !range[1]} onPress={() => generate(t)} />
              </Row>
            </Card>
          ))}
        </View>
      )}
      <Section title={tl('Generated reports')}>
        {hLoading ? <Loading /> : !past.length ? <Empty icon="assessment" title={tl('Reports you generate are kept here.')} /> : (
          <View style={{ gap: 6 }}>
            {past.map((r) => (
              <Card key={r.report_id} style={{ padding: 12, gap: 3 }}>
                <Txt v="titleMd">{r.name}</Txt>
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{r.report_id} · {r.row_count} {tl('rows')} · {r.size_kb} {tl('KB')} · {formatDateTime(r.generated_at)} · {r.generated_by_name}</Txt>
                <Row><Button small variant="secondary" icon="download" title={tl('Download')} onPress={() => download(r)} /><Button small variant="ghost" title={tl('Delete')} onPress={() => remove(r)} /></Row>
              </Card>
            ))}
          </View>
        )}
      </Section>
    </Screen>
  );
}
