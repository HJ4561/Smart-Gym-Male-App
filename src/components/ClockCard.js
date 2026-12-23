// Clock in / clock out for every staff member (admin, coach, front desk, shop, nutritionist). Once the
// admin has set the gym's location, the phone's location is sent so the server can check they're at
// the gym. Hours this month and today are shown; the owner sees everyone's on the owner dashboard.
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import { clockService } from '../services/ownerService';
import { tl } from '../i18n';
import { formatDateTime } from '../utils/format';
import { errorMessage } from '../utils/apiError';
import { toast, confirm } from '../ui/feedback';
import { Card, Txt, Row, Button, Badge, Icon, C, S } from '../ui';

const hm = (m) => (m >= 60 ? tl('{0} h {1} min', { 0: Math.floor(m / 60), 1: m % 60 }) : tl('{0} min', { 0: m || 0 }));

/** The phone's position, or throws a message the person can act on. */
export async function currentPosition() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') throw new Error(tl('Allow location for this app so it can check that you are at the gym.'));
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  return { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: Math.round(pos.coords.accuracy || 0) };
}

export default function ClockCard({ style }) {
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(() => { clockService.status().then(setS).catch((e) => setErr(errorMessage(e))); }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const press = async () => {
    const action = s?.on_shift ? 'out' : 'in';
    if (action === 'out' && !(await confirm({ title: tl('Clock out'), confirmText: tl('Clock out'), message: tl('Clock out and end your shift?') }))) return;
    setBusy(true); setErr('');
    try {
      const where = s?.location_required ? await currentPosition() : {};
      const next = await clockService.clock(action, where);
      setS(next);
      toast.success(action === 'in' ? tl('Clocked in. Have a good shift!') : tl('Clocked out. See you next time.'));
    } catch (e) {
      setErr(e?.response ? errorMessage(e) : (e?.message || errorMessage(e)));
    } finally { setBusy(false); }
  };

  if (!s) return null;   // not loaded (or the server can't say yet): stay out of the way
  return (
    <Card accent={s.on_shift ? 'good' : undefined} style={[{ gap: S.sm }, style]}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={8} style={{ flex: 1 }}>
          <Icon name={s.on_shift ? 'timer' : 'schedule'} color={s.on_shift ? C.success : C.primary} />
          <View style={{ flex: 1 }}>
            <Txt v="titleMd">{s.on_shift ? tl('On shift') : tl('Not clocked in')}</Txt>
            <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>
              {s.on_shift ? tl('Since {0}', { 0: formatDateTime(s.since) }) : s.shift_start ? tl('Your shift: {0}–{1}', { 0: s.shift_start, 1: s.shift_end || '—' }) : tl('Tap to start your shift.')}
            </Txt>
          </View>
        </Row>
        {s.location_required ? <Badge icon="location-on" label={tl('At the gym')} /> : null}
      </Row>
      <Row gap={S.md}>
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Today')}: <Txt v="titleMd">{hm(s.today_minutes)}</Txt></Txt>
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('This month')}: <Txt v="titleMd">{hm(s.month_minutes)}</Txt></Txt>
      </Row>
      {err ? <Txt color={C.error} style={{ fontSize: 12 }}>{err}</Txt> : null}
      <Button full icon={s.on_shift ? 'logout' : 'login'} variant={s.on_shift ? 'secondary' : 'primary'} loading={busy}
        title={s.on_shift ? tl('Clock out') : tl('Clock in')} onPress={press} />
    </Card>
  );
}
