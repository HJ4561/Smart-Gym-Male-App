// src/components/admin/FormKit.js — form pieces the admin, coach, shop and nutrition screens share:
// an English + Arabic pair of fields, a photo uploader (camera or gallery), and a phone field.
import { useState } from 'react';
import { Image, View } from 'react-native';
import { pickImage } from '../../lib/files';
import { tl } from '../../i18n';
import { Field, Label, Row, Button, Txt, Icon, C, S, R } from '../../ui';
import { toast } from '../../ui/feedback';

/** form[field] (English) and form[`${field}_ar`] (Arabic). onChange(key, value). */
export function BiField({ label, form, field, onChange, errors = {}, multiline, required, maxLength, placeholder, hint, readOnly }) {
  return (
    <View style={{ marginBottom: S.sm }}>
      <Label style={{ marginBottom: 6 }}>{label}{required ? ' *' : ''}</Label>
      <Field value={form?.[field] ?? ''} onChangeText={(v) => onChange(field, v)} placeholder={placeholder || tl('English')} multiline={multiline}
        maxLength={maxLength} error={errors[field]} editable={!readOnly} style={{ marginBottom: 6 }} />
      <Field value={form?.[`${field}_ar`] ?? ''} onChangeText={(v) => onChange(`${field}_ar`, v)} placeholder="أدخل النص العربي" multiline={multiline}
        maxLength={maxLength} error={errors[`${field}_ar`]} editable={!readOnly} inputStyle={{ textAlign: 'right', writingDirection: 'rtl' }} style={{ marginBottom: 0 }} />
      {hint ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 11, marginTop: 4 }}>{hint}</Txt> : null}
    </View>
  );
}

/** Shows the current image; "Camera" / "Gallery" pick a new one and call onUpload(file). */
export function ImageUpload({ label = tl('Image'), url, onUpload, onReset, square, height = 160 }) {
  const [busy, setBusy] = useState(false);
  const pick = async (camera) => {
    let file;
    try { file = await pickImage({ camera, aspect: square ? [1, 1] : undefined, allowsEditing: !!square }); } catch { toast.error(tl('Camera permission was denied.')); return; }
    if (!file) return;
    if (file.size && file.size > 4 * 1024 * 1024) { toast.error(tl('Image must be under 4 MB.')); return; }
    setBusy(true);
    try { await onUpload(file); } catch { /* the caller shows the error */ } finally { setBusy(false); }
  };
  return (
    <View style={{ marginBottom: S.md, gap: 6 }}>
      <Label>{label}</Label>
      <View style={{ height: square ? 140 : height, width: square ? 140 : '100%', borderRadius: R.xl, backgroundColor: C.surfaceHigh, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        {url ? <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : <Icon name="image" size={36} color={C.outline} />}
      </View>
      <Row wrap>
        <Button small variant="secondary" icon="photo-camera" title={tl('Camera')} loading={busy} onPress={() => pick(true)} />
        <Button small variant="secondary" icon="photo-library" title={url ? tl('Replace') : tl('Upload')} disabled={busy} onPress={() => pick(false)} />
        {onReset && url ? <Button small variant="ghost" title={tl('Reset')} disabled={busy} onPress={async () => { setBusy(true); try { await onReset(); } finally { setBusy(false); } }} /> : null}
      </Row>
    </View>
  );
}

/** Saudi mobile with a fixed +966: staff type 5XXXXXXXX; onChange gets "+9665…" or ''. */
const localPhone = (v) => {
  let d = String(v || '').replace(/\D/g, '');
  if (d.startsWith('00966')) d = d.slice(5); else if (d.startsWith('966')) d = d.slice(3);
  return d.replace(/^0+/, '').slice(0, 9);
};
export function PhoneField({ label = tl('Phone'), value, onChange, error }) {
  return (
    <Field label={label} value={localPhone(value)} onChangeText={(v) => { const d = localPhone(v); onChange(d ? `+966${d}` : ''); }}
      keyboardType="phone-pad" placeholder="5X XXX XXXX" error={error}
      right={null} inputStyle={{ textAlign: 'left' }} icon="phone" hint="+966" />
  );
}

/** Turns a value from a text input into a number for the API, keeping '' as ''. */
export const num = (v) => (v === '' || v == null ? v : Number(String(v).replace(',', '.')));
