// Admin → Facilities & Articles: lists on the public website (facilities, Insights articles…).
// The form is built from each list's schema served by the backend.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { siteContentService as api } from '../../services/siteContentService';
import { useApi, useDebounced } from '../../hooks/useApi';
import { errorMessage, fieldErrors } from '../../utils/apiError';
import { formatDateTime } from '../../utils/format';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Chips, Select, SearchBar, Sheet, Field, Empty, Loading, IconBtn, Label, Notice, C, S } from '../../ui';
import DateField from '../../ui/DateField';
import { ImageUpload } from '../../components/admin/FormKit';
import { toast, confirm } from '../../ui/feedback';

const emptyValue = (fd) => (fd.i18n ? { en: '', ar: '' } : '');
const singular = (label) => String(label).toLowerCase().replace(/ies$/, 'y').replace(/s$/, '');

function SchemaField({ fd, value, onChange, error }) {
  const label = `${fd.label}${fd.required ? ' *' : ''}`;
  if (fd.i18n) {
    const v = value || { en: '', ar: '' };
    const multi = fd.type === 'textarea';
    return (
      <View style={{ marginBottom: S.sm }}>
        <Label style={{ marginBottom: 6 }}>{label}</Label>
        <Field value={v.en} onChangeText={(t) => onChange({ ...v, en: t })} multiline={multi} placeholder={tl('English')} style={{ marginBottom: 6 }} inputStyle={fd.name === 'body' ? { minHeight: 220 } : undefined} />
        <Field value={v.ar} onChangeText={(t) => onChange({ ...v, ar: t })} multiline={multi} placeholder="العربية" error={error} inputStyle={{ textAlign: 'right', ...(fd.name === 'body' ? { minHeight: 220 } : {}) }} style={{ marginBottom: 0 }} />
      </View>
    );
  }
  if (fd.type === 'choice') return <Select label={label} value={value} onChange={onChange} allowClear={!fd.required} placeholder={tl('Choose…')} error={error} options={(fd.choices || []).map((c) => ({ value: c, label: c }))} />;
  if (fd.type === 'int') return <Field label={label} value={value === '' || value == null ? '' : String(value)} onChangeText={(t) => onChange(t === '' ? '' : Number(t.replace(/\D/g, '')))} keyboardType="number-pad" error={error} />;
  if (fd.type === 'date') return <DateField label={label} value={value} onChange={onChange} error={error} />;
  return <Field label={label} value={value ?? ''} onChangeText={onChange} multiline={fd.type === 'textarea'} error={error} />;
}

function ItemEditor({ schema, item, onClose, onSaved }) {
  const isNew = !item.id;
  const [data, setData] = useState(() => Object.fromEntries(schema.fields.map((fd) => [fd.name, item.data?.[fd.name] ?? emptyValue(fd)])));
  const [slug, setSlug] = useState(item.slug || '');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (name) => (v) => { setData((d) => ({ ...d, [name]: v })); setErrors((e) => ({ ...e, [name]: undefined })); };
  const save = async () => {
    setSaving(true); setErrors({});
    try {
      const payload = { data };
      if (!isNew && schema.has_slug && slug !== item.slug) payload.slug = slug;
      const saved = isNew ? await api.createItem(schema.name, payload) : await api.updateItem(schema.name, item.id, payload);
      onSaved(saved);
      toast.success(isNew ? tl('Added — you can upload an image now') : tl('Saved'));
    } catch (e) { setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Please fix the highlighted fields.'))); } finally { setSaving(false); }
  };
  const upload = async (file) => { try { onSaved(await api.uploadItemImage(schema.name, item.id, file)); toast.success(tl('Image updated')); } catch (e) { toast.error(errorMessage(e)); throw e; } };
  const resetImage = async () => { try { onSaved(await api.resetItemImage(schema.name, item.id)); toast.success(tl('Image reset')); } catch (e) { toast.error(errorMessage(e)); } };
  return (
    <Sheet visible full title={isNew ? tl('New {0}', { 0: singular(schema.label) }) : (item.data?.title?.en || tl('Edit'))} onClose={onClose}
      footer={<Button full title={saving ? tl('Saving…') : isNew ? tl('Create') : tl('Save changes')} loading={saving} onPress={save} />}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm, fontSize: 12 }}>{isNew ? tl('English is required for required fields; Arabic is shown to visitors who switch language.') : tl('Last changed {0}{1}', { 0: formatDateTime(item.updated_at), 1: item.updated_by_email ? ` · ${item.updated_by_email}` : '' })}</Txt>
      {schema.has_image ? (isNew ? <Notice>{tl('Create the item first, then upload its image here.')}</Notice> : <ImageUpload url={item.image_url} onUpload={upload} onReset={item.uploaded_image_url ? resetImage : undefined} />) : null}
      {schema.has_slug && !isNew ? <Field label={tl('Web address (slug)')} value={slug} onChangeText={setSlug} autoCapitalize="none" error={errors.slug} hint={tl('Changing it breaks links people already shared.')} /> : null}
      {schema.fields.map((fd) => <SchemaField key={fd.name} fd={fd} value={data[fd.name]} onChange={set(fd.name)} error={errors[fd.name]} />)}
    </Sheet>
  );
}

export default function SiteLists() {
  const params = useLocalSearchParams();
  const [schemas, setSchemas] = useState([]);
  const [active, setActive] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const [shownState, setShownState] = useState('');
  const [choice, setChoice] = useState('');
  const [deep, setDeep] = useState({ list: params.list, edit: Number(params.edit) || null, isNew: !!params.new });
  const [version, setVersion] = useState(0);
  const load = useCallback(() => setVersion((v) => v + 1), []);
  const schema = useMemo(() => schemas.find((s) => s.name === active), [schemas, active]);
  useEffect(() => {
    api.collections().then((d) => { setSchemas(d); setActive((a) => a || (d.some((s) => s.name === deep.list) ? deep.list : d[0]?.name) || null); }).catch((e) => toast.error(errorMessage(e)));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!active) return undefined;
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        const d = await api.items(active);
        if (!alive) return;
        setItems(d);
        if (deep.list === active && (deep.edit || deep.isNew)) {
          const t = deep.edit ? d.find((i) => i.id === deep.edit) : null;
          if (t) setEditing(t); else if (deep.isNew) setEditing({});
          setDeep({ list: null });
        }
      } catch (e) { toast.error(errorMessage(e)); } finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [active, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const replace = (saved) => setItems((all) => (all.some((i) => i.id === saved.id) ? all.map((i) => (i.id === saved.id ? saved : i)) : [...all, saved]));
  const toggle = async (item) => { try { replace(await api.updateItem(active, item.id, { is_active: !item.is_active })); toast.success(item.is_active ? tl('Hidden from the website') : tl('Shown on the website')); } catch (e) { toast.error(errorMessage(e)); } };
  const move = async (index, delta) => {
    const next = [...items]; const [m] = next.splice(index, 1); next.splice(index + delta, 0, m); setItems(next);
    setBusy(true);
    try { setItems(await api.reorder(active, next.map((i) => i.id))); } catch (e) { toast.error(errorMessage(e)); load(); } finally { setBusy(false); }
  };
  const remove = async (item) => {
    if (!(await confirm({ title: tl('Delete'), message: tl('Delete "{0}" permanently? To take it off the website temporarily, hide it instead.', { 0: item.data?.title?.en || `#${item.id}` }), destructive: true }))) return;
    try { await api.deleteItem(active, item.id); setItems((all) => all.filter((i) => i.id !== item.id)); toast.success(tl('Deleted')); } catch (e) { toast.error(errorMessage(e)); }
  };
  const choiceField = schema?.fields.find((fd) => fd.type === 'choice' && fd.required);
  const choices = choiceField ? [...new Set(items.map((i) => i.data?.[choiceField.name]).filter(Boolean))] : [];
  const search = useDebounced(q);
  const filtering = Boolean(q.trim() || shownState || choice);
  const { data: found } = useApi(() => (active && (search.trim() || shownState || choice) ? api.items(active, { q: search.trim() || undefined, active: shownState ? String(shownState === 'visible') : undefined, ...(choice && choiceField ? { [choiceField.name]: choice } : {}) }) : Promise.resolve(null)), [active, search, shownState, choice, items], { showError: false });
  const ids = found ? new Set(found.map((i) => i.id)) : null;
  const shown = filtering && ids ? items.filter((i) => ids.has(i.id)) : items;
  const pick = (n) => { setActive(n); setQ(''); setShownState(''); setChoice(''); };
  return (
    <Screen onRefresh={load} refreshing={false}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Facilities and Insights articles shown on the public website. Hidden items stay here but disappear from the site.')}</Txt>
      <Chips value={active} onChange={pick} options={schemas.map((s) => ({ value: s.name, label: s.label, count: s.name === active ? items.length : s.count }))} />
      {schema ? <Button small icon="add" title={tl('Add {0}', { 0: tl(singular(schema.label)) })} onPress={() => setEditing({})} style={{ alignSelf: 'flex-start', marginBottom: S.sm }} /> : null}
      {!loading && items.length ? (
        <>
          <SearchBar value={q} onChangeText={setQ} placeholder={tl('Search titles and text…')} />
          <Row center={false}>
            <Select style={{ flex: 1 }} value={shownState} onChange={setShownState} allowClear placeholder={tl('Visible and hidden')} options={[{ value: 'visible', label: tl('Visible') }, { value: 'hidden', label: tl('Hidden') }]} />
            {choiceField && choices.length > 1 ? <Select style={{ flex: 1 }} value={choice} onChange={setChoice} allowClear placeholder={tl('All: {0}', { 0: choiceField.label.replace(/ \(.*\)/, '') })} options={choices.map((c) => ({ value: c, label: c }))} /> : null}
          </Row>
          {filtering ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12, marginBottom: 6 }}>{tl('{0} of {1} shown — clear the search to change the order.', { 0: shown.length, 1: items.length })}</Txt> : null}
        </>
      ) : null}
      {loading ? <Loading /> : !items.length ? <Empty title={tl('Nothing here yet.')} /> : !shown.length ? <Empty title={tl('Nothing matches.')} /> : (
        <View style={{ gap: S.sm }}>
          {shown.map((item) => {
            const i = items.indexOf(item);
            return (
              <Card key={item.id} style={{ flexDirection: 'row', gap: S.sm, opacity: item.is_active ? 1 : 0.65 }}>
                <View>
                  <IconBtn icon="arrow-upward" size={18} onPress={busy || filtering || i === 0 ? undefined : () => move(i, -1)} color={busy || filtering || i === 0 ? C.outlineVariant : C.onSurfaceVariant} label={tl('Move up')} />
                  <IconBtn icon="arrow-downward" size={18} onPress={busy || filtering || i === items.length - 1 ? undefined : () => move(i, 1)} color={busy || filtering || i === items.length - 1 ? C.outlineVariant : C.onSurfaceVariant} label={tl('Move down')} />
                </View>
                {schema?.has_image ? (item.image_url ? <Image source={{ uri: item.image_url }} style={{ width: 60, height: 60, borderRadius: 8 }} /> : <View style={{ width: 60, height: 60, borderRadius: 8, backgroundColor: C.surfaceHigh }} />) : null}
                <View style={{ flex: 1, gap: 3 }}>
                  <Txt v="titleMd">{item.data?.title?.en || '—'}</Txt>
                  {item.data?.title?.ar ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{item.data.title.ar}</Txt> : null}
                  {choiceField && item.data?.[choiceField.name] ? <Badge label={item.data[choiceField.name]} tone="neutral" /> : null}
                  <Row wrap>
                    <Button small variant={item.is_active ? 'success' : 'secondary'} icon={item.is_active ? 'visibility' : 'visibility-off'} title={item.is_active ? tl('Visible') : tl('Hidden')} onPress={() => toggle(item)} />
                    <Button small variant="secondary" icon="edit" title={tl('Edit')} onPress={() => setEditing(item)} />
                    <IconBtn icon="delete" color={C.error} onPress={() => remove(item)} label={tl('Delete')} />
                  </Row>
                </View>
              </Card>
            );
          })}
        </View>
      )}
      {schema && editing ? <ItemEditor schema={schema} item={editing} onClose={() => setEditing(null)} onSaved={(s) => { replace(s); setEditing(s); }} /> : null}
    </Screen>
  );
}
