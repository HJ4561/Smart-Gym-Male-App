// Admin → Staff: where the gym is, so staff can only clock in and out there. "Use my location" while
// standing in the gym is the easy way to set it.
import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { clockService } from '../../services/ownerService';
import { currentPosition } from '../ClockCard';
import { tl } from '../../i18n';
import { errorMessage } from '../../utils/apiError';
import { toast, confirm } from '../../ui/feedback';
import { Card, Txt, Row, Button, Field, LinkText, C, S } from '../../ui';

export default function ClockLocationCard() {
  const [loc, setLoc] = useState(null);
  const [radius, setRadius] = useState('150');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    clockService.location().then((l) => { setLoc(l); setRadius(String(l.radius_m || l.default_radius_m || 150)); }).catch((e) => setErr(errorMessage(e)));
  }, []);

  const save = async (body) => {
    setBusy(true); setErr('');
    try { const l = await clockService.setLocation(body); setLoc(l); toast.success(tl('Saved')); } catch (e) {
      setErr(e?.response ? errorMessage(e) : (e?.message || errorMessage(e)));
    } finally { setBusy(false); }
  };
  const useHere = async () => {
    setBusy(true);
    try { const p = await currentPosition(); await save({ lat: p.lat, lng: p.lng, radius_m: Number(radius) || 150 }); } catch (e) {
      setErr(e?.message || errorMessage(e)); setBusy(false);
    }
  };
  const clear = async () => {
    if (await confirm({ title: tl('Remove the gym location?'), message: tl('Staff will be able to clock in from anywhere.'), confirmText: tl('Remove'), destructive: true })) save({ clear: true });
  };

  if (!loc) return err ? <Card><Txt color={C.error}>{err}</Txt></Card> : null;
  return (
    <Card style={{ gap: S.sm, marginBottom: S.md }}>
      <Txt v="titleMd">{tl('Clock-in location')}</Txt>
      <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>
        {loc.set ? tl('Staff can clock in and out only within {0} m of the gym.', { 0: loc.radius_m }) : tl('Not set: staff can clock in from anywhere. Stand in the gym and tap “Use my location”.')}
      </Txt>
      {loc.set ? <LinkText onPress={() => Linking.openURL(`https://maps.google.com/?q=${loc.lat},${loc.lng}`)}>{tl('See it on the map')} ({loc.lat}, {loc.lng})</LinkText> : null}
      <Field label={tl('Allowed distance (metres)')} value={radius} onChangeText={setRadius} keyboardType="number-pad" />
      {err ? <Txt color={C.error} style={{ fontSize: 12 }}>{err}</Txt> : null}
      <Row wrap>
        <Button small icon="my-location" title={tl('Use my location')} loading={busy} onPress={useHere} />
        {loc.set ? <Button small variant="secondary" title={tl('Save distance')} onPress={() => save({ lat: loc.lat, lng: loc.lng, radius_m: Number(radius) || 150 })} /> : null}
        {loc.set ? <Button small variant="danger" title={tl('Remove')} onPress={clear} /> : null}
      </Row>
      <View />
    </Card>
  );
}
