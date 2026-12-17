// Weekly booking hours (coach "My hours" and admin "Trainer Hours"): per day, any number of
// start–end windows; errors come back as windows.N / day.N.
import { View } from 'react-native';
import { tl } from '../i18n';
import { Card, Txt, Row, Button, IconBtn, C, S } from '../ui';
import DateField from '../ui/DateField';

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function HoursEditor({ windows, onChange, errors = {} }) {
  const setW = (i, patch) => onChange(windows.map((w, j) => (j === i ? { ...w, ...patch } : w)));
  const addW = (day) => onChange([...windows, { day_of_week: day, start_time: '09:00', end_time: '12:00' }]);
  const delW = (i) => onChange(windows.filter((_, j) => j !== i));
  return (
    <View style={{ gap: S.sm }}>
      {DAYS.map((day, d) => {
        const rows = windows.map((w, i) => [w, i]).filter(([w]) => w.day_of_week === d);
        return (
          <Card key={day} style={{ gap: 6, padding: 12 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="titleMd">{tl(day)}</Txt>
              <Button small variant="outline" icon="add" title={tl('+ Add hours')} onPress={() => addW(d)} />
            </Row>
            {!rows.length ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Not bookable')}</Txt> : null}
            {rows.map(([w, i]) => (
              <View key={i}>
                <Row center={false}>
                  <DateField style={{ flex: 1, marginBottom: 0 }} mode="time" value={String(w.start_time).slice(0, 5)} onChange={(v) => setW(i, { start_time: v })} clearable={false} />
                  <Txt color={C.onSurfaceVariant} style={{ marginTop: 14 }}>{tl('to')}</Txt>
                  <DateField style={{ flex: 1, marginBottom: 0 }} mode="time" value={String(w.end_time).slice(0, 5)} onChange={(v) => setW(i, { end_time: v })} clearable={false} />
                  <IconBtn icon="close" color={C.error} onPress={() => delW(i)} label={tl('Remove')} style={{ marginTop: 4 }} />
                </Row>
                {errors[`windows.${i}`] ? <Txt color={C.error} style={{ fontSize: 12 }}>{errors[`windows.${i}`]}</Txt> : null}
              </View>
            ))}
            {errors[`day.${d}`] ? <Txt color={C.error} style={{ fontSize: 12 }}>{errors[`day.${d}`]}</Txt> : null}
          </Card>
        );
      })}
      <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Changing hours never cancels sessions that are already booked.')}</Txt>
    </View>
  );
}

export const hoursSummary = (windows = []) => {
  if (!windows.length) return tl('No booking hours');
  return DAYS.map((d, i) => [tl(d).slice(0, 3), windows.filter((w) => w.day_of_week === i)]).filter(([, w]) => w.length)
    .map(([d, w]) => `${d} ${w.map((x) => `${String(x.start_time).slice(0, 5)}–${String(x.end_time).slice(0, 5)}`).join(', ')}`).join(' · ');
};
