// Building blocks of the owner screens: the gym switch, trend arrows, forecast cards and month labels.
import { View } from 'react-native';
import { tl, isAr } from '../../i18n';
import { formatSAR } from '../../utils/money';
import { Card, Txt, Label, Row, Chips, Icon, Notice, C, S } from '../../ui';
import { setOwnerSide } from './useOwner';

const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const DAYS = () => [tl('Sun'), tl('Mon'), tl('Tue'), tl('Wed'), tl('Thu'), tl('Fri'), tl('Sat')];

/** '2027-03' → 'Mar' / 'مارس' (short) or 'Mar 2027'. */
export function monthName(key, withYear = false) {
  const [y, m] = String(key).split('-').map(Number);
  const name = (isAr ? MONTHS_AR : MONTHS_EN)[(m || 1) - 1];
  return withYear ? `${name} ${y}` : name;
}

export const money = (v) => formatSAR(v ?? 0);
export const num = (v) => (v == null ? '—' : Number(v).toLocaleString('en-US'));
export const mins = (v) => (v == null ? '—' : `${v} ${tl('min')}`);
export const pct = (v) => (v == null ? '—' : `${v}%`);

// Until the first load says which branches exist (the server's list grows as branches are added).
export const DEFAULT_BRANCHES = [{ id: 'male', name: 'Male gym', name_ar: 'نادي الرجال' }, { id: 'female', name: 'Female gym', name_ar: 'نادي السيدات' }];
export const branchName = (b) => (b ? (isAr ? b.name_ar || b.name : b.name) : '');
export const branchById = (branches, id) => branchName((branches || DEFAULT_BRANCHES).find((b) => b.id === id)) || id;

/** All branches together, or one at a time. */
export function SideSwitch({ side, branches }) {
  const list = branches || DEFAULT_BRANCHES;
  return (
    <Chips value={side} onChange={setOwnerSide} style={{ marginBottom: S.md }}
      options={[{ value: 'all', label: list.length > 2 ? tl('All branches') : tl('Both gyms') }, ...list.map((b) => ({ value: b.id, label: branchName(b) }))]} />
  );
}

/** ▲ 12% / ▼ 8% compared with something, coloured by whether up is good. */
export function Change({ value, goodWhenUp = true, label }) {
  if (value == null) return <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{label ? `${label} —` : '—'}</Txt>;
  const up = value > 0;
  const flat = value === 0;
  const good = flat ? null : up === goodWhenUp;
  return (
    <Row gap={3}>
      <Icon name={flat ? 'trending-flat' : up ? 'trending-up' : 'trending-down'} size={14} color={good == null ? C.onSurfaceVariant : good ? C.success : C.error} />
      <Txt style={{ fontSize: 11 }} color={good == null ? C.onSurfaceVariant : good ? C.success : C.error}>
        {`${up ? '+' : ''}${value}%`}{label ? ` ${label}` : ''}
      </Txt>
    </Row>
  );
}

/** A headline number with a comparison underneath. */
export function Kpi({ label, value, icon, children }) {
  return (
    <Card style={{ flexGrow: 1, flexBasis: '46%', gap: 4, padding: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}><Label style={{ flex: 1 }}>{label}</Label>{icon ? <Icon name={icon} size={16} color={C.primary} /> : null}</Row>
      <Txt v="headlineMd">{value}</Txt>
      {children}
    </Card>
  );
}

const METHOD = {
  seasonal: 'Based on the same months last year, adjusted for this year’s growth.',
  trend: 'Based on the trend of recent months. Once there are two full years of history, it also follows the seasons (the same months last year).',
  too_little: 'There is very little history yet, so this is the average so far with a wide range.',
};
export function MethodNote({ method }) {
  return <Notice icon="insights">{tl(METHOD[method] || METHOD.trend)}</Notice>;
}

/** Next-12-months forecast for one measure: value, likely range and the change from the last 12 months. */
export function ForecastCard({ title, icon, f, format = num, goodWhenUp = true }) {
  if (!f) return null;
  return (
    <Card style={{ flexGrow: 1, flexBasis: '46%', gap: 4, padding: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}><Label style={{ flex: 1 }}>{title}</Label>{icon ? <Icon name={icon} size={16} color={C.primary} /> : null}</Row>
      <Txt v="headlineMd">{format(f.value)}</Txt>
      {f.low != null ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Likely {0} – {1}', { 0: format(f.low), 1: format(f.high) })}</Txt> : null}
      {f.last_12 != null ? (
        <View style={{ gap: 2 }}>
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{tl('Last 12 months: {0}', { 0: format(f.last_12) })}</Txt>
          <Change value={f.change_pct} goodWhenUp={goodWhenUp} />
        </View>
      ) : null}
    </Card>
  );
}

/** Past months (actual) followed by forecast months, ready for <TrendBars>. */
export function trendData(monthly, forecastMonths, key, pastCount = 12, aheadCount = 6) {
  const past = (monthly || []).slice(-pastCount).map((m) => ({
    label: monthName(m.month, true), short: monthName(m.month), value: m[key], partial: m.partial,
  }));
  const ahead = (forecastMonths || []).slice(0, aheadCount).map((m) => ({
    label: monthName(m.month, true), short: monthName(m.month), value: m[key]?.value, low: m[key]?.low, high: m[key]?.high, forecast: true,
  }));
  return [...past, ...ahead];
}
