// Coach → My hours: the weekly hours members can book 1-on-1 sessions in, and the booking switches.
import { useEffect, useState } from 'react';
import { coachService } from '../../services/coachService';
import HoursEditor from '../../components/HoursEditor';
import { formatSAR } from '../../utils/money';
import { errorMessage, fieldErrors } from '../../utils/apiError';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Button, Toggle, Loading, C, S } from '../../ui';
import { toast } from '../../ui/feedback';

export default function CoachHours() {
  const [f, setF] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  useEffect(() => { coachService.hours().then(setF).catch((e) => toast.error(errorMessage(e))); }, []);
  if (!f) return <Screen><Loading /></Screen>;
  const save = async () => {
    setSaving(true); setErrors({});
    try { setF(await coachService.saveHours({ is_accepting_clients: f.is_accepting_clients, offers_1on1: f.offers_1on1, windows: f.windows.map(({ day_of_week, start_time, end_time }) => ({ day_of_week, start_time, end_time })) })); toast.success(tl('Hours saved')); } catch (e) {
      setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Fix the highlighted hours')));
    } finally { setSaving(false); }
  };
  return (
    <Screen footer={<Button title={saving ? tl('Saving…') : tl('Save hours')} loading={saving} onPress={save} full style={{ margin: S.md }} />}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Members book 60-minute slots inside these hours (gym time). The price per session ({0}) is set by the gym.', { 0: formatSAR(f.hourly_rate) })}</Txt>
      <Card style={{ marginBottom: S.md }}>
        <Toggle label={tl('Taking new clients')} hint={tl('Off = members can’t book you for now.')} value={!!f.is_accepting_clients} onChange={(v) => setF((x) => ({ ...x, is_accepting_clients: v }))} />
        <Toggle label={tl('Offer 1-on-1 sessions')} hint={tl('Off = no session booking at all.')} value={!!f.offers_1on1} onChange={(v) => setF((x) => ({ ...x, offers_1on1: v }))} />
      </Card>
      <HoursEditor windows={f.windows} onChange={(w) => setF((x) => ({ ...x, windows: w }))} errors={errors} />
    </Screen>
  );
}
