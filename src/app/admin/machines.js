// Admin → Machines & QR: machines members scan (QR label to print / share, new code if a label is
// lost), the machine details, photo, and its coach videos.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Image, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useApi, useDebounced } from '../../hooks/useApi';
import { adminService } from '../../services/adminService';
import VideoEditor, { TIER_LABEL } from '../../components/VideoEditor';
import { BiField, ImageUpload } from '../../components/admin/FormKit';
import { errorMessage, fieldErrors } from '../../utils/apiError';
import { machineQrLink } from '../../utils/machineQr';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Chips, Select, SearchBar, Sheet, Field, Toggle, Empty, Loading, Stat, StatGrid, Label, Notice, C, S } from '../../ui';
import { toast, confirm } from '../../ui/feedback';
import { BRAND } from '../../variant';

const NEW = { name: '', name_ar: '', category: 'strength', primary_muscle: 'full_body', equipment_type: '', machine_id: '', description: '', description_ar: '', setup_instructions: '', setup_instructions_ar: '', technique_cues: [], video_url: '', image_url: '', default_rest_seconds: 90, recommended_weight_kg: '', target_intensity: '', cadence: '', is_compound: false, is_active: true };
const withCurrent = (choices = [], value) => (!value || choices.some((c) => c.value === value) ? choices : [{ value, label: tl('{0} (old — choose a new one)', { 0: value }) }, ...choices]);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function QrLabel({ machine, onClose, onRegenerate }) {
  const ref = useRef(null);
  const link = machineQrLink(machine.qr_tag_id);
  const html = (png) => `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:sans-serif;text-align:center;margin:24px}img{width:70mm;height:70mm}h1{font-size:20px;margin:12px 0 4px}p{margin:2px 0;color:#444;font-size:12px}</style></head>
    <body><img src="data:image/png;base64,${png}"/><h1>${esc(machine.name)}</h1><p>Scan with your phone or the ${BRAND} app</p><p><b>${esc(machine.qr_tag_id)}</b></p></body></html>`;
  const withPng = (fn) => ref.current?.toDataURL((png) => fn(png.replace(/(\r\n|\n|\r)/gm, '')));
  const print = () => withPng((png) => Print.printAsync({ html: html(png) }).catch(() => {}));
  const share = () => withPng(async (png) => {
    try { const { uri } = await Print.printToFileAsync({ html: html(png) }); await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: machine.qr_tag_id }); } catch { /* cancelled */ }
  });
  return (
    <Sheet visible title={tl('QR label')} onClose={onClose}>
      <View style={{ alignItems: 'center', gap: S.sm }}>
        <Txt v="titleLg">{machine.name}</Txt>
        <View style={{ backgroundColor: '#fff', padding: 14, borderRadius: 12 }}><QRCode value={link} size={220} getRef={(c) => { ref.current = c; }} /></View>
        <Txt v="headlineMd">{machine.qr_tag_id}</Txt>
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 11, textAlign: 'center' }} selectable>{link}</Txt>
        <Row><Button icon="print" title={tl('Print label')} onPress={print} /><Button variant="secondary" icon="share" title={tl('Share PDF')} onPress={share} /></Row>
        <Button variant="ghost" title={tl('Label lost or copied? Issue a new code')} onPress={onRegenerate} />
      </View>
    </Sheet>
  );
}

function MachineVideos({ machine }) {
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null);
  const load = useCallback(() => { adminService.machineVideos(machine.id).then((d) => setList(Array.isArray(d) ? d : d?.results || [])).catch(() => setList([])); }, [machine.id]);
  useEffect(() => { load(); }, [load]);
  const api = { add: (b) => adminService.addMachineVideo(machine.id, b), update: (id, b) => adminService.updateMachineVideo(id, b), remove: (id) => adminService.deleteMachineVideo(id) };
  return (
    <View style={{ marginTop: S.md, gap: 6 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="titleLg">{tl('Videos ({0})', { 0: list?.length ?? 0 })}</Txt>
        <Button small icon="add" title={tl('+ Add video')} onPress={() => setEditing({ tier: 'basic', title: '', video_url: '', duration_minutes: 5, price: '', description: '', is_active: true })} />
      </Row>
      <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Coaches add these from the coach portal. Basic is free; Advanced and Premium are in some plans or bought by members.')}</Txt>
      {list === null ? <Loading /> : !list.length ? <Txt color={C.onSurfaceVariant}>{tl('No videos yet.')}</Txt> : list.map((v) => (
        <Card key={v.id} onPress={() => setEditing({ ...v, price: v.tier === 'basic' ? '' : v.price })} style={{ padding: 10, gap: 2 }}>
          <Txt v="titleMd">{v.title}</Txt>
          <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{v.coach} · {tl(v.tier_label || TIER_LABEL[v.tier])} · {v.tier === 'basic' ? tl('Free') : `SAR ${v.price} · ${tl('{0} sold', { 0: v.purchases })}`}</Txt>
          {!v.is_active ? <Badge label={tl('Hidden')} tone="bad" /> : null}
        </Card>
      ))}
      {editing ? <VideoEditor video={editing} fixedMachine={machine.id} api={api} onClose={() => setEditing(null)} onSaved={load} /> : null}
    </View>
  );
}

function MachineEditor({ machine, options, onClose, onSaved }) {
  const isNew = !machine.id;
  const [f, setF] = useState(() => ({ ...machine, technique_cues: (machine.technique_cues || []).join('\n'), recommended_weight_kg: machine.recommended_weight_kg ?? '', default_rest_seconds: String(machine.default_rest_seconds ?? 90) }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const save = async () => {
    setBusy(true); setErrors({});
    const body = { ...f, default_rest_seconds: Number(f.default_rest_seconds) };
    ['id', 'qr_tag_id', 'total_workout_entries', 'entries_30d', 'category_label', 'muscle_label'].forEach((k) => delete body[k]);
    try {
      const row = isNew ? await adminService.createMachine(body) : await adminService.updateMachine(machine.id, body);
      toast.success(isNew ? tl('{0} added — print its QR label', { 0: row.name }) : tl('Machine saved'));
      onSaved(row, isNew); onClose();
    } catch (e) { setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Could not save the machine'))); } finally { setBusy(false); }
  };
  const upload = async (file) => {
    try { const row = await adminService.uploadMachineImage(machine.id, file); setF((p) => ({ ...p, image_url: row.image_url })); onSaved(row, false); toast.success(tl('Photo saved')); } catch (e) {
      setErrors((x) => ({ ...x, image_url: fieldErrors(e).image || errorMessage(e, tl('Could not upload the photo')) })); toast.error(errorMessage(e, tl('Could not upload the photo'))); throw e;
    }
  };
  const remove = async () => {
    if (!(await confirm({ title: tl('Delete'), message: tl('Delete {0}? Its printed QR label will stop working.', { 0: machine.name }), destructive: true }))) return;
    setBusy(true);
    try { await adminService.deleteMachine(machine.id); toast.success(tl('Machine deleted')); onSaved(null, false); onClose(); } catch (e) { toast.error(errorMessage(e, tl('Could not delete the machine')), { duration: 7000 }); } finally { setBusy(false); }
  };
  return (
    <Sheet visible full title={isNew ? tl('Add machine') : machine.name} onClose={onClose}
      footer={<Row>{!isNew ? <Button variant="danger" title={tl('Delete')} disabled={busy} onPress={remove} /> : null}<Button style={{ flex: 1 }} title={busy ? tl('Saving…') : tl('Save')} loading={busy} onPress={save} /></Row>}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{isNew ? tl('It gets a QR code as soon as it’s saved.') : tl('QR {0}', { 0: machine.qr_tag_id || tl('not created yet') })}</Txt>
      <BiField label={tl('Name')} form={f} field="name" errors={errors} required maxLength={60} placeholder={tl('Leg Press')} onChange={(k, v) => set(k)(v)} />
      <Select label={tl('Category')} value={f.category} onChange={set('category')} error={errors.category} options={withCurrent(options?.categories, f.category)} />
      <Select label={tl('Main muscle group')} value={f.primary_muscle} onChange={set('primary_muscle')} error={errors.primary_muscle} options={withCurrent(options?.muscles, f.primary_muscle)} />
      <Field label={tl('Equipment')} value={f.equipment_type} onChangeText={set('equipment_type')} placeholder={tl('Plate-loaded, 45° sled')} error={errors.equipment_type} />
      <Field label={tl('Floor number / asset ID')} value={f.machine_id} onChangeText={set('machine_id')} placeholder={tl('ST-07')} error={errors.machine_id} />
      <BiField label={tl('What it’s for')} form={f} field="description" errors={errors} multiline maxLength={4000} onChange={(k, v) => set(k)(v)} />
      <BiField label={tl('Setup')} form={f} field="setup_instructions" errors={errors} multiline maxLength={4000} placeholder={tl('Seat height so knees are at 90°…')} onChange={(k, v) => set(k)(v)} />
      <Field label={tl('Technique cues (one per line)')} value={f.technique_cues} onChangeText={set('technique_cues')} multiline error={errors.technique_cues} />
      <Row center={false}>
        <Field style={{ flex: 1 }} label={tl('Rest between sets (seconds)')} value={f.default_rest_seconds} onChangeText={set('default_rest_seconds')} keyboardType="number-pad" error={errors.default_rest_seconds} />
        <Field style={{ flex: 1 }} label={tl('Starting weight (kg, optional)')} value={String(f.recommended_weight_kg ?? '')} onChangeText={set('recommended_weight_kg')} keyboardType="decimal-pad" error={errors.recommended_weight_kg} />
      </Row>
      <Row center={false}>
        <Field style={{ flex: 1 }} label={tl('Target intensity')} value={f.target_intensity} onChangeText={set('target_intensity')} placeholder={tl('RPE 8')} error={errors.target_intensity} />
        <Field style={{ flex: 1 }} label={tl('Tempo')} value={f.cadence} onChangeText={set('cadence')} placeholder="3-0-1-0" error={errors.cadence} />
      </Row>
      <Field label={tl('Walkthrough video link (free)')} value={f.video_url} onChangeText={set('video_url')} placeholder="https://…" autoCapitalize="none" error={errors.video_url} />
      {isNew ? <Notice>{tl('You can add a photo after the first save.')}</Notice> : <ImageUpload label={tl('Machine photo')} url={f.image_url} onUpload={upload} />}
      {errors.image_url ? <Txt color={C.error}>{errors.image_url}</Txt> : null}
      <Toggle label={tl('Compound movement')} value={!!f.is_compound} onChange={set('is_compound')} />
      <Toggle label={tl('In service')} hint={tl('When off, scanning its QR says the machine is unavailable.')} value={!!f.is_active} onChange={set('is_active')} />
      {!isNew ? <MachineVideos machine={machine} /> : null}
    </Sheet>
  );
}

export default function AdminMachines() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState(null);
  const [qrFor, setQrFor] = useState(null);
  const q = useDebounced(search);
  const { data, loading, refetch, pull, refreshing } = useApi(() => adminService.machines({ q: q || undefined, category: category || undefined, status: status || undefined }), [q, category, status]);
  const { data: stats, refetch: refetchStats } = useApi(() => adminService.machineStats(), [], { showError: false });
  const { data: options } = useApi(() => adminService.machineCategories(), [], { showError: false });
  const list = Array.isArray(data) ? data : data?.results || [];
  const saved = () => { refetch(); refetchStats(); };
  const regenerate = async (m) => {
    if (!(await confirm({ title: tl('New QR code'), message: tl('Give {0} a new QR code? The printed label stops working — you’ll need to print the new one.', { 0: m.name }), destructive: true }))) return;
    try { const row = await adminService.regenerateQR(m.id); toast.success(tl('New code {0}', { 0: row.qr_tag_id })); saved(); setQrFor(row); } catch (e) { toast.error(errorMessage(e, tl('Could not change the code'))); }
  };
  return (
    <Screen onRefresh={() => { pull(); refetchStats(); }} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Members scan a machine’s QR to open its guide and log their sets.')}</Txt>
      <Button small icon="add" title={tl('+ Add machine')} onPress={() => setEditing(NEW)} style={{ alignSelf: 'flex-start', marginBottom: S.sm }} />
      <StatGrid>
        <Stat label={tl('Machines')} value={stats?.total ?? '—'} />
        <Stat label={tl('With QR')} value={stats?.with_qr ?? '—'} />
        <Stat label={tl('Need a QR')} value={stats?.without_qr ?? '—'} tone={stats?.without_qr ? 'warn' : undefined} />
        <Stat label={tl('Offline')} value={stats?.offline ?? '—'} />
        <Stat label={tl('Most used (30 days)')} value={stats?.top_machine ? `${stats.top_machine} · ${stats.top_machine_count}` : tl('No logs yet')} />
      </StatGrid>
      <Chips value={status} onChange={setStatus} options={[['', tl('All')], ['active', tl('Active')], ['offline', tl('Offline')], ['untagged', tl('No QR')]].map(([value, label]) => ({ value, label }))} />
      <Select value={category} onChange={setCategory} allowClear placeholder={tl('All categories')} options={options?.categories || []} />
      <SearchBar value={search} onChangeText={setSearch} placeholder={tl('Search name, QR code, equipment…')} />
      {loading ? <Loading /> : !list.length ? <Empty title={search || category || status ? tl('No machines match.') : tl('No machines yet — add your first one.')} /> : (
        <View style={{ gap: S.sm }}>
          {list.map((m) => (
            <Card key={m.id} style={{ gap: 6 }}>
              <Row style={{ alignItems: 'flex-start' }}>
                {m.image_url ? <Image source={{ uri: m.image_url }} style={{ width: 56, height: 56, borderRadius: 8 }} /> : null}
                <View style={{ flex: 1 }}>
                  <Label>{tl(m.category_label)} · {m.muscle_label}</Label>
                  <Txt v="titleMd">{m.name}</Txt>
                  {m.equipment_type ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{m.equipment_type}</Txt> : null}
                </View>
                <Badge label={m.is_active ? tl('Active') : tl('Offline')} tone={m.is_active ? 'good' : 'bad'} />
              </Row>
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('QR code')}: {m.qr_tag_id || tl('None')} · {tl('Sets, 30 days')}: {m.entries_30d ?? 0} · {tl('All time')}: {m.total_workout_entries}</Txt>
              <Row>
                <Button small variant="secondary" icon="edit" title={tl('Edit')} onPress={() => setEditing(m)} />
                {m.qr_tag_id ? <Button small icon="qr-code-2" title={tl('QR label')} onPress={() => setQrFor(m)} /> : <Button small icon="qr-code-2" title={tl('Create QR')} onPress={() => regenerate(m)} />}
              </Row>
            </Card>
          ))}
        </View>
      )}
      {editing ? <MachineEditor machine={editing} options={options} onClose={() => setEditing(null)} onSaved={(row, isNew) => { saved(); if (isNew && row) setQrFor(row); }} /> : null}
      {qrFor ? <QrLabel machine={qrFor} onClose={() => setQrFor(null)} onRegenerate={() => regenerate(qrFor)} /> : null}
    </Screen>
  );
}
