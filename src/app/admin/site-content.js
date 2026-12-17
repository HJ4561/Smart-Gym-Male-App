// Admin → Site Content: every text (English + Arabic) and image of the public website, page by
// page; save changes (one or all), reset anything to the original, replace images.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { siteContentService as api } from '../../services/siteContentService';
import { errorMessage } from '../../utils/apiError';
import { describeKey, groupBySection } from '../../utils/siteTextLabels';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Chips, Select, SearchBar, Field, Empty, Loading, Icon, Toggle, Label, C, S } from '../../ui';
import { BiField, ImageUpload } from '../../components/admin/FormKit';
import { toast, confirm } from '../../ui/feedback';

const ORDER = ['home', 'fac', 'svc', 'mem', 'ins', 'art', 'ct', 'en', 'cam', 'pay', 'cta', 'site', 'meta', 'nav', 'foot', 'tab', 'boot', 'nf'];

function TextRow({ row, value, dirty, busy, onChange, onReset }) {
  const [orig, setOrig] = useState(false);
  const long = Math.max(row.default_en?.length || 0, row.en?.length || 0, value.en?.length || 0) > 70;
  return (
    <Card accent={dirty ? 'warn' : undefined} style={{ gap: 6, padding: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="titleMd" style={{ flex: 1 }}>{row._label || describeKey(row.key).label}</Txt>
        {dirty ? <Badge label={tl('Unsaved')} tone="warn" /> : row.is_customized ? <Badge label={tl('Edited')} tone="brand" /> : null}
      </Row>
      <Txt color={C.outline} style={{ fontSize: 10 }}>{row.key}</Txt>
      <Field value={value.en} onChangeText={(v) => onChange({ ...value, en: v })} multiline={long} placeholder={tl('English')} style={{ marginBottom: 0 }} />
      <Field value={value.ar} onChangeText={(v) => onChange({ ...value, ar: v })} multiline={long} placeholder="العربية" inputStyle={{ textAlign: 'right', writingDirection: 'rtl' }} style={{ marginBottom: 0 }} />
      {row.is_customized ? (
        <Row wrap>
          <Button small variant="ghost" icon="restart-alt" title={tl('Reset to original')} disabled={busy} onPress={onReset} />
          <Button small variant="ghost" title={orig ? tl('Hide') : tl('Show original text')} onPress={() => setOrig(!orig)} />
        </Row>
      ) : null}
      {orig ? <View style={{ gap: 2 }}><Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{row.default_en}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 12, textAlign: 'right' }}>{row.default_ar}</Txt></View> : null}
    </Card>
  );
}

function TextsPanel({ page, onChanged }) {
  const [rows, setRows] = useState([]);
  const [edits, setEdits] = useState({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const [onlyEdited, setOnlyEdited] = useState(false);
  const [busy, setBusy] = useState(null);
  const [openSec, setOpenSec] = useState({});
  const dirty = Object.keys(edits);
  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try { const params = { customized: onlyEdited ? 'true' : undefined }; if (!all) params.page = page; const d = await api.texts(params); if (alive) setRows(Array.isArray(d) ? d : d?.results || []); } catch (e) { toast.error(errorMessage(e)); } finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [page, all, onlyEdited]);
  const valueOf = (r) => edits[r.key] || { en: r.en, ar: r.ar };
  const change = (r, v) => setEdits((x) => { const n = { ...x }; if (v.en === r.en && v.ar === r.ar) delete n[r.key]; else n[r.key] = v; return n; });
  const apply = (saved) => { setRows((x) => x.map((r) => (r.key === saved.key ? saved : r))); setEdits((x) => { const n = { ...x }; delete n[saved.key]; return n; }); };
  const saveAll = async () => {
    setBusy('*'); let ok = 0;
    for (const key of dirty) { try { apply(await api.updateText(key, edits[key])); ok += 1; } catch (e) { toast.error(`${describeKey(key).label}: ${errorMessage(e)}`); } }
    setBusy(null); onChanged();
    if (ok) toast.success(tl('Saved {0} text{1}', { 0: ok, 1: ok === 1 ? '' : 's' }));
  };
  const reset = async (r) => {
    if (!(await confirm({ title: tl('Reset to original'), message: tl('Reset "{0}" to the original English and Arabic text?', { 0: describeKey(r.key).label }) }))) return;
    setBusy(r.key);
    try { apply(await api.resetText(r.key)); onChanged(); toast.success(tl('Reset to original')); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(null); }
  };
  const matched = useMemo(() => {
    const n = q.trim().toLowerCase();
    if (!n) return rows;
    return rows.filter((r) => { const d = describeKey(r.key); return `${r.key} ${r.en} ${r.ar} ${d.section} ${d.label}`.toLowerCase().includes(n); });
  }, [rows, q]);
  const shown = all ? matched.slice(0, 150) : matched;
  const groups = useMemo(() => groupBySection(shown, all), [shown, all]);
  const searching = !!q.trim();
  return (
    <View>
      <SearchBar value={q} onChangeText={setQ} placeholder={tl('Search by section, label or text (English or Arabic)')} />
      <Row wrap>
        <Toggle label={tl('All pages')} value={all} onChange={setAll} />
        <Toggle label={tl('Edited only')} value={onlyEdited} onChange={setOnlyEdited} />
      </Row>
      {dirty.length ? (
        <Card accent="warn" style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm, marginBottom: S.sm }}>
          <Txt style={{ flex: 1 }}>{tl('{0} unsaved change(s)', { 0: dirty.length })}</Txt>
          <Button small variant="ghost" title={tl('Discard')} disabled={busy === '*'} onPress={async () => { if (await confirm({ title: tl('Discard'), message: tl('Throw away {0} unsaved change(s)?', { 0: dirty.length }), destructive: true })) setEdits({}); }} />
          <Button small title={busy === '*' ? tl('Saving…') : tl('Save all')} loading={busy === '*'} onPress={saveAll} />
        </Card>
      ) : null}
      {loading ? <Loading /> : !matched.length ? <Empty title={onlyEdited ? tl('Nothing on this page has been edited yet.') : tl('No texts match.')} /> : (
        <View style={{ gap: S.sm }}>
          {all && matched.length > 150 ? <Txt color={C.warning} style={{ fontSize: 12 }}>{tl('Showing the first {0} of {1} — narrow the search to see the rest.', { 0: 150, 1: matched.length })}</Txt> : null}
          {groups.map(([name, list]) => {
            const open = searching || openSec[name] !== false;
            const unsaved = list.filter((r) => edits[r.key]).length;
            return (
              <View key={name} style={{ gap: 6 }}>
                <Pressable onPress={() => setOpenSec((c) => ({ ...c, [name]: !open }))}>
                  <Row>
                    <Icon name={open ? 'expand-more' : 'chevron-right'} />
                    <Txt v="titleLg" style={{ flex: 1 }}>{tl(name)}</Txt>
                    {unsaved ? <Badge label={tl('{0} unsaved', { 0: unsaved })} tone="warn" /> : null}
                    <Badge label={String(list.length)} tone="neutral" />
                  </Row>
                </Pressable>
                {open ? list.map((r) => <TextRow key={r.key} row={r} value={valueOf(r)} dirty={!!edits[r.key]} busy={busy === r.key} onChange={(v) => change(r, v)} onReset={() => reset(r)} />) : null}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

function ImageSlot({ img, onSaved }) {
  const [alt, setAlt] = useState({ alt: img.alt_en, alt_ar: img.alt_ar });
  const [saving, setSaving] = useState(false);
  const dirty = alt.alt !== img.alt_en || alt.alt_ar !== img.alt_ar;
  const upload = async (file) => { try { onSaved(await api.uploadImage(img.key, file)); toast.success(tl('Image updated')); } catch (e) { toast.error(errorMessage(e)); throw e; } };
  const reset = async () => {
    if (!(await confirm({ title: tl('Reset'), message: tl('Remove the uploaded image and go back to the original?') }))) return;
    try { onSaved(await api.resetImage(img.key)); toast.success(tl('Back to the original image')); } catch (e) { toast.error(errorMessage(e)); }
  };
  const saveAlt = async () => { setSaving(true); try { onSaved(await api.updateImageAlt(img.key, { alt_en: alt.alt, alt_ar: alt.alt_ar })); toast.success(tl('Description saved')); } catch (e) { toast.error(errorMessage(e)); } finally { setSaving(false); } };
  return (
    <Card style={{ gap: 4 }}>
      <Txt v="titleMd">{img.label}</Txt>
      <Txt color={C.outline} style={{ fontSize: 10 }}>{img.key}</Txt>
      <ImageUpload label={tl('Image')} url={img.url} onUpload={upload} onReset={img.is_customized ? reset : undefined} />
      <BiField label={tl('Description for screen readers')} form={alt} field="alt" onChange={(k, v) => setAlt((a) => ({ ...a, [k]: v }))} />
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt color={C.onSurfaceVariant} style={{ fontSize: 11, flex: 1 }}>{img.updated_by_email ? tl('Last changed by {0}', { 0: img.updated_by_email }) : tl('Never changed')}</Txt>
        <Button small title={saving ? tl('Saving…') : tl('Save description')} disabled={!dirty} loading={saving} onPress={saveAlt} />
      </Row>
    </Card>
  );
}

function ImagesPanel({ page, onChanged }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    (async () => { setLoading(true); try { const d = await api.images({ page }); if (alive) setRows(Array.isArray(d) ? d : d?.results || []); } catch (e) { toast.error(errorMessage(e)); } finally { if (alive) setLoading(false); } })();
    return () => { alive = false; };
  }, [page]);
  if (loading) return <Loading />;
  if (!rows.length) return <Empty icon="image" title={tl('This page has no images of its own. Facility and article images are edited under Lists.')} />;
  return <View style={{ gap: S.sm }}>{rows.map((img) => <ImageSlot key={img.key} img={img} onSaved={(s) => { setRows((all) => all.map((r) => (r.key === s.key ? s : r))); onChanged(); }} />)}</View>;
}

export default function SiteContent() {
  const [pages, setPages] = useState([]);
  const [page, setPage] = useState('home');
  const [tab, setTab] = useState('texts');
  const [v, setV] = useState(0);
  useEffect(() => { api.pages().then((d) => setPages(Array.isArray(d) ? d : [])).catch((e) => toast.error(errorMessage(e))); }, [v]);
  const sorted = [...pages].sort((a, b) => (ORDER.indexOf(a.page) + 1 || 99) - (ORDER.indexOf(b.page) + 1 || 99));
  const current = pages.find((p) => p.page === page);
  return (
    <Screen>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Every text and image on the public website. Changes go live within about a minute; anything can be reset to the original.')}</Txt>
      <Select label={tl('Website pages')} value={page} onChange={setPage}
        options={sorted.map((p) => ({ value: p.page, label: p.label, hint: `${p.texts + p.images}${p.texts_customized + p.images_customized ? ` · ${tl('{0} edited', { 0: p.texts_customized + p.images_customized })}` : ''}` }))} />
      {current ? <Label style={{ marginBottom: S.sm }}>{tl('{0} texts · {1} images', { 0: current.texts, 1: current.images })}{current.texts_customized + current.images_customized ? ` · ${tl('{0} edited', { 0: current.texts_customized + current.images_customized })}` : ''}</Label> : null}
      <Chips value={tab} onChange={setTab} options={[{ value: 'texts', label: tl('Texts'), icon: 'notes' }, { value: 'images', label: tl('Images'), icon: 'image' }]} />
      {tab === 'texts' ? <TextsPanel page={page} onChanged={() => setV((x) => x + 1)} /> : <ImagesPanel page={page} onChanged={() => setV((x) => x + 1)} />}
    </Screen>
  );
}
