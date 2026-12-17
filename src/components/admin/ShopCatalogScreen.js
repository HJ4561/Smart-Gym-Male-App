// The shop catalogue (admin console, and the shop manager's portal where new items and changes wait
// for an admin): products (price, stock, photo, on sale / hidden), categories, promo codes.
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApi, useDebounced } from '../../hooks/useApi';
import { adminService } from '../../services/adminService';
import { useAuth } from '../../context/auth';
import { canEdit } from '../../utils/roleHome';
import { formatSAR } from '../../utils/money';
import { formatDay } from '../../utils/format';
import { errorMessage, fieldErrors } from '../../utils/apiError';
import { tl } from '../../i18n';
import { Screen, Card, Txt, Row, Button, Badge, Chips, Select, SearchBar, Sheet, Field, Toggle, Empty, Loading, Stat, StatGrid, Notice, IconBtn, LinkText, C, S } from '../../ui';
import DateField from '../../ui/DateField';
import { BiField, ImageUpload } from './FormKit';
import { toast, confirm } from '../../ui/feedback';

const said = (res, fallback) => (res?.detail ? tl(res.detail) : fallback);
function ApprovalBadge({ row }) {
  const p = row.pending || [];
  if (row.approval_status === 'pending') return <Badge label={tl('Waiting for approval')} tone="warn" />;
  if (row.approval_status === 'rejected') return <Badge label={tl('Not approved — edit to send again')} tone="bad" />;
  if (p.some((x) => x.kind === 'delete')) return <Badge label={tl('Removal waiting')} tone="bad" />;
  if (p.some((x) => x.kind === 'update')) return <Badge label={tl('Change waiting')} tone="warn" />;
  return null;
}

function ProductEditor({ product, categories, onClose, onSaved }) {
  const admin = canEdit(useAuth().user);
  const [f, setF] = useState(() => ({ ...product, telemetry: (product.telemetry || []).join('\n'), telemetry_ar: (product.telemetry_ar || []).join('\n'), original_price: product.original_price ?? '', price: String(product.price ?? ''), stock_quantity: String(product.stock_quantity ?? 0), low_stock_threshold: String(product.low_stock_threshold ?? 5) }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [skuNum, setSkuNum] = useState(() => (/^[A-Z]{3}-(\d{4})$/.exec(product.sku || '') || [])[1] || '');
  const [skuHint, setSkuHint] = useState({ prefix: (product.sku || '').slice(0, 3), sku: '' });
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const setKV = (k, v) => set(k)(v);
  useEffect(() => { if (f.category_id) adminService.nextSku(f.category_id, f.id).then(setSkuHint).catch(() => {}); }, [f.category_id, f.id]);
  const save = async () => {
    setBusy(true); setErrors({});
    const body = { name: f.name, name_ar: f.name_ar || '', description: f.description, description_ar: f.description_ar || '', category_id: f.category_id, price: f.price,
      original_price: f.original_price === '' ? null : f.original_price, price_note: f.price_note, badge_top: f.badge_top, badge_secondary: f.badge_secondary, telemetry: f.telemetry,
      stock_quantity: Number(f.stock_quantity), stock_label: f.stock_label, low_stock_threshold: Number(f.low_stock_threshold), price_note_ar: f.price_note_ar || '', badge_top_ar: f.badge_top_ar || '',
      badge_secondary_ar: f.badge_secondary_ar || '', stock_label_ar: f.stock_label_ar || '', telemetry_ar: f.telemetry_ar || '', is_active: f.is_active, is_featured: f.is_featured, sku: skuNum };
    try {
      const row = await adminService.saveProduct(f.id, body);
      toast.success(said(row, f.id ? tl('Product saved') : tl('{0} added — add a photo now', { 0: row.name })), { duration: row.detail ? 6000 : 3000 });
      onSaved();
      if (f.id) onClose(); else { setF({ ...row, telemetry: (row.telemetry || []).join('\n'), telemetry_ar: (row.telemetry_ar || []).join('\n'), original_price: row.original_price ?? '', price: String(row.price), stock_quantity: String(row.stock_quantity), low_stock_threshold: String(row.low_stock_threshold) }); setSkuNum(String(row.sku || '').slice(4)); }
    } catch (e) { setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Could not save the product'))); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!(await confirm({ title: tl('Delete'), message: tl('Delete {0}?', { 0: f.name }), destructive: true }))) return;
    try { toast.success(said(await adminService.deleteProduct(f.id), tl('Product deleted'))); onSaved(); onClose(); } catch (e) { toast.error(errorMessage(e, tl('Could not delete'))); }
  };
  const upload = async (file) => {
    try { const row = await adminService.uploadProductImage(f.id, file); setF((p) => ({ ...p, image_url: row.image_url })); toast.success(said(row, tl('Photo updated'))); onSaved(); } catch (e) { toast.error(errorMessage(e, tl('Upload failed'))); throw e; }
  };
  return (
    <Sheet visible full title={f.id ? f.name : tl('Add product')} onClose={onClose}
      footer={<Row>{f.id ? <Button variant="danger" title={tl('Delete')} onPress={remove} /> : null}<Button style={{ flex: 1 }} title={busy ? tl('Saving…') : tl('Save')} loading={busy} onPress={save} /></Row>}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{f.id ? tl('SKU {0}', { 0: f.sku }) : admin ? tl('Shown to members as soon as it’s saved and on sale.') : tl('Shown to members once an admin approves it.')}</Txt>
      {(f.pending || []).some((p) => p.kind === 'update') ? <Notice tone="warn">{tl('A change is waiting for an admin. Members see the current version until then; saving again adds to it.')}</Notice> : null}
      {f.id ? <ImageUpload label={tl('Photo')} square url={f.image_url} onUpload={upload} /> : <Notice>{tl('You can add a photo after the first save.')}</Notice>}
      <BiField label={tl('Name')} form={f} field="name" errors={errors} required maxLength={200} onChange={setKV} />
      <Select label={tl('Category')} value={f.category_id} error={errors.category_id} onChange={(v) => { set('category_id')(v); if (String(v) !== String(product.category_id)) setSkuNum(''); }}
        options={categories.map((c) => ({ value: c.id, label: `${c.name}${c.is_active ? '' : tl(' (hidden)')}` }))} />
      <Field label={`${tl('SKU')} · ${skuHint.prefix || '???'}-`} value={skuNum} onChangeText={(v) => setSkuNum(v.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" maxLength={4} error={errors.sku}
        hint={tl('Fixed format: category letters + 4 digits. Leave the number empty to use the next free one ({0}).', { 0: skuHint.sku || '…' })} />
      <Row center={false}>
        <Field style={{ flex: 1 }} label={tl('Price (SAR, VAT included)')} value={f.price} onChangeText={set('price')} keyboardType="decimal-pad" error={errors.price} />
        <Field style={{ flex: 1 }} label={tl('Was (SAR, optional)')} value={String(f.original_price ?? '')} onChangeText={set('original_price')} keyboardType="decimal-pad" error={errors.original_price} />
      </Row>
      <Row center={false}>
        <Field style={{ flex: 1 }} label={tl('In stock')} value={f.stock_quantity} onChangeText={set('stock_quantity')} keyboardType="number-pad" error={errors.stock_quantity} />
        <Field style={{ flex: 1 }} label={tl('Warn when stock is at or below')} value={f.low_stock_threshold} onChangeText={set('low_stock_threshold')} keyboardType="number-pad" error={errors.low_stock_threshold} />
      </Row>
      <BiField label={tl('Description')} form={f} field="description" errors={errors} multiline onChange={setKV} />
      <BiField label={tl('Badge')} form={f} field="badge_top" errors={errors} maxLength={60} hint={tl('e.g. Best seller')} onChange={setKV} />
      <BiField label={tl('Second badge')} form={f} field="badge_secondary" errors={errors} maxLength={60} onChange={setKV} />
      <BiField label={tl('Price note')} form={f} field="price_note" errors={errors} maxLength={100} placeholder={tl('Per tub')} onChange={setKV} />
      <BiField label={tl('Stock note')} form={f} field="stock_label" errors={errors} maxLength={60} placeholder={tl('Ships in 2 days')} onChange={setKV} />
      <BiField label={tl('Key facts (one per line, up to 6)')} form={f} field="telemetry" errors={errors} multiline placeholder={tl('25 g protein per scoop\n30 servings')} onChange={setKV} />
      <Toggle label={tl('On sale (members can see and buy it)')} value={!!f.is_active} onChange={set('is_active')} />
      <Toggle label={tl('Featured (shown first)')} value={!!f.is_featured} onChange={set('is_featured')} />
    </Sheet>
  );
}

function Products({ categories, onChanged }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [editing, setEditing] = useState(null);
  const q = useDebounced(search);
  const { data, loading, refetch } = useApi(() => adminService.shopProducts({ q: q || undefined, status: status || undefined, category: category || undefined }), [q, status, category]);
  const list = Array.isArray(data) ? data : data?.results || [];
  const blank = { name: '', name_ar: '', sku: '', description: '', description_ar: '', category_id: categories[0]?.id || '', price: '', original_price: '', price_note: '', badge_top: '', badge_secondary: '', telemetry: [], stock_quantity: 0, stock_label: '', price_note_ar: '', badge_top_ar: '', badge_secondary_ar: '', telemetry_ar: [], stock_label_ar: '', low_stock_threshold: 5, is_active: true, is_featured: false };
  return (
    <>
      <Chips value={status} onChange={setStatus} options={[['', tl('All')], ['active', tl('On sale')], ['low', tl('Low stock')], ['out', tl('Out of stock')], ['hidden', tl('Hidden')], ['waiting', tl('Waiting for approval')]].map(([value, label]) => ({ value, label }))} />
      <Select value={category} onChange={setCategory} allowClear placeholder={tl('All categories')} options={categories.map((c) => ({ value: c.id, label: c.name }))} />
      <SearchBar value={search} onChangeText={setSearch} placeholder={tl('Search name or SKU…')} />
      <Button small icon="add" title={tl('+ Add product')} disabled={!categories.length} onPress={() => setEditing(blank)} style={{ alignSelf: 'flex-start', marginBottom: S.sm }} />
      {!categories.length ? <Notice tone="warn">{tl('Add a category first (Categories tab), then add products to it.')}</Notice> : null}
      {loading ? <Loading /> : !list.length ? <Empty title={search || status || category ? tl('No products match.') : tl('No products yet.')} /> : (
        <View style={{ gap: S.sm }}>
          {list.map((p) => (
            <Card key={p.id} onPress={() => setEditing(p)} style={{ flexDirection: 'row', gap: S.sm }}>
              {p.image_url ? <Image source={{ uri: p.image_url }} style={{ width: 60, height: 60, borderRadius: 8 }} /> : <View style={{ width: 60, height: 60, borderRadius: 8, backgroundColor: C.surfaceHigh }} />}
              <View style={{ flex: 1, gap: 3 }}>
                <Txt v="titleMd" numberOfLines={2}>{p.name}</Txt>
                <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{p.sku} · {p.category}</Txt>
                <Row gap={6}>
                  <Txt v="titleMd" color={C.primary}>{formatSAR(p.price)}</Txt>
                  {p.original_price ? <Txt color={C.outline} style={{ fontSize: 11, textDecorationLine: 'line-through' }}>{formatSAR(p.original_price)}</Txt> : null}
                </Row>
                <Row wrap gap={4}>
                  <Badge label={p.stock_quantity <= 0 ? tl('Out') : `${tl('Stock')}: ${p.stock_quantity}`} tone={p.stock_quantity <= 0 ? 'bad' : p.stock_quantity <= (p.low_stock_threshold ?? 5) ? 'warn' : 'neutral'} />
                  <Badge label={`${tl('Sold')}: ${p.total_sold}`} tone="neutral" />
                  <Badge label={p.is_active ? tl('On sale') : tl('Hidden')} tone={p.is_active ? 'good' : 'neutral'} />
                  {p.is_featured ? <Badge label={tl('Featured')} tone="brand" /> : null}
                  <ApprovalBadge row={p} />
                </Row>
              </View>
            </Card>
          ))}
        </View>
      )}
      {editing ? <ProductEditor product={editing} categories={categories} onClose={() => setEditing(null)} onSaved={() => { refetch(); onChanged(); }} /> : null}
    </>
  );
}

function Categories({ categories, onChanged }) {
  const [name, setName] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const add = async () => {
    if (!name.trim()) { toast.error(tl('Type a category name first')); return; }
    setBusy(true);
    try { const res = await adminService.saveCategory(null, { name: name.trim(), name_ar: nameAr.trim() }); setName(''); setNameAr(''); toast.success(res.approval_status === 'pending' ? tl('Category sent — it shows once an admin approves it') : tl('Category added')); onChanged(); } catch (e) { toast.error(errorMessage(e, tl('Could not add the category'))); } finally { setBusy(false); }
  };
  const update = async (c, body, msg) => { try { const res = await adminService.saveCategory(c.id, body); if (res?.detail || msg) toast.success(said(res, msg)); onChanged(); } catch (e) { toast.error(errorMessage(e, tl('Could not save'))); } };
  const remove = async (c) => {
    if (!(await confirm({ title: tl('Delete'), message: tl('Delete {0}?', { 0: c.name }), destructive: true }))) return;
    try { toast.success(said(await adminService.deleteCategory(c.id), tl('Category deleted'))); onChanged(); } catch (e) { toast.error(errorMessage(e, tl('Could not delete'))); }
  };
  const move = (i, d) => { const a = categories[i]; const b = categories[i + d]; update(a, { display_order: b.display_order }); update(b, { display_order: a.display_order === b.display_order ? a.display_order + d : a.display_order }); };
  return (
    <>
      <Card style={{ marginBottom: S.md }}>
        <Field label={tl('New category, e.g. Protein')} value={name} onChangeText={setName} />
        <Field value={nameAr} onChangeText={setNameAr} placeholder="أدخل النص العربي" inputStyle={{ textAlign: 'right' }} />
        <Button small icon="add" title={busy ? tl('Adding…') : tl('+ Add category')} loading={busy} onPress={add} />
      </Card>
      {!categories.length ? <Empty title={tl('No categories yet.')} /> : (
        <View style={{ gap: 6 }}>
          {categories.map((c, i) => (editing?.id === c.id ? (
            <Card key={c.id}>
              <Field value={editing.name} onChangeText={(v) => setEditing({ ...editing, name: v })} autoFocus />
              <Field value={editing.name_ar || ''} onChangeText={(v) => setEditing({ ...editing, name_ar: v })} placeholder="أدخل النص العربي" inputStyle={{ textAlign: 'right' }} />
              <Row><Button small title={tl('Save')} onPress={async () => { if (!editing.name.trim()) { toast.error(tl('Category name is required')); return; } await update(editing, { name: editing.name.trim(), name_ar: (editing.name_ar || '').trim() }, tl('Renamed')); setEditing(null); }} /><Button small variant="ghost" title={tl('Cancel')} onPress={() => setEditing(null)} /></Row>
            </Card>
          ) : (
            <Card key={c.id} style={{ gap: 4, opacity: c.is_active ? 1 : 0.6 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}><Txt v="titleMd">{c.name}{c.name_ar ? ` · ${c.name_ar}` : ''}</Txt><Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('{0} products', { 0: c.products })}</Txt></View>
                <IconBtn icon="arrow-upward" size={18} onPress={i === 0 ? undefined : () => move(i, -1)} color={i === 0 ? C.outlineVariant : C.onSurfaceVariant} label={tl('Move up')} />
                <IconBtn icon="arrow-downward" size={18} onPress={i === categories.length - 1 ? undefined : () => move(i, 1)} color={i === categories.length - 1 ? C.outlineVariant : C.onSurfaceVariant} label={tl('Move down')} />
              </Row>
              <ApprovalBadge row={c} />
              <Row wrap>
                <Button small variant="secondary" title={tl('Rename')} onPress={() => setEditing({ id: c.id, name: c.name, name_ar: c.name_ar || '' })} />
                <Button small variant="secondary" title={c.is_active ? tl('Hide') : tl('Show')} onPress={() => update(c, { is_active: !c.is_active }, c.is_active ? tl('Hidden from members') : tl('Shown to members'))} />
                {c.products === 0 ? <Button small variant="danger" title={tl('Delete')} onPress={() => remove(c)} /> : null}
              </Row>
            </Card>
          )))}
        </View>
      )}
      <Txt color={C.onSurfaceVariant} style={{ fontSize: 12, marginTop: S.sm }}>{tl('Hiding a category hides all of its products from members.')}</Txt>
    </>
  );
}

function PromoEditor({ promo, onClose, onSaved }) {
  const day = (v) => (v ? String(v).slice(0, 10) : '');
  const [f, setF] = useState({ ...promo, valid_from: day(promo.valid_from), valid_until: day(promo.valid_until), max_uses: promo.max_uses ?? '', discount_percent: String(promo.discount_percent ?? 10) });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const save = async () => {
    setBusy(true); setErrors({});
    try {
      const res = await adminService.savePromo(f.id, { code: f.code, description: f.description, discount_percent: Number(f.discount_percent), max_uses: f.max_uses === '' ? null : Number(f.max_uses), valid_from: f.valid_from || null, valid_until: f.valid_until || null, is_active: f.is_active });
      toast.success(said(res, res.approval_status === 'pending' ? tl('Sent — it works once an admin approves it') : tl('Promo code saved'))); onSaved(); onClose();
    } catch (e) { setErrors(fieldErrors(e)); toast.error(errorMessage(e, tl('Could not save'))); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!(await confirm({ title: tl('Delete'), message: tl('Delete {0}?', { 0: f.code }), destructive: true }))) return;
    try { toast.success(said(await adminService.deletePromo(f.id), tl('Deleted'))); onSaved(); onClose(); } catch (e) { toast.error(errorMessage(e, tl('Could not delete'))); }
  };
  return (
    <Sheet visible title={f.id ? f.code : tl('New promo code')} onClose={onClose}
      footer={<Row>{f.id && !f.used_count ? <Button variant="danger" title={tl('Delete')} onPress={remove} /> : null}<Button style={{ flex: 1 }} title={busy ? tl('Saving…') : tl('Save')} loading={busy} onPress={save} /></Row>}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: S.sm }}>{tl('Members type it at checkout for a percentage off the shop order.')}</Txt>
      <Field label={tl('Code')} value={f.code} onChangeText={(v) => set('code')(v.toUpperCase())} autoCapitalize="characters" error={errors.code} hint={tl('Letters and numbers; members can type it in any case.')} />
      <Field label={tl('Discount %')} value={f.discount_percent} onChangeText={set('discount_percent')} keyboardType="number-pad" error={errors.discount_percent} />
      <Field label={tl('Description (staff only)')} value={f.description} onChangeText={set('description')} error={errors.description} />
      <Row center={false}>
        <DateField style={{ flex: 1 }} label={tl('Starts')} value={f.valid_from} onChange={set('valid_from')} error={errors.valid_from} />
        <DateField style={{ flex: 1 }} label={tl('Ends')} value={f.valid_until} onChange={set('valid_until')} error={errors.valid_until} />
      </Row>
      <Field label={tl('Max uses (optional)')} value={String(f.max_uses ?? '')} onChangeText={set('max_uses')} keyboardType="number-pad" error={errors.max_uses} />
      <Toggle label={tl('Switched on')} value={!!f.is_active} onChange={set('is_active')} />
    </Sheet>
  );
}

function Promos() {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const q = useDebounced(search);
  const { data, loading, refetch } = useApi(() => adminService.shopPromos({ q: q || undefined }), [q]);
  const list = Array.isArray(data) ? data : data?.results || [];
  return (
    <>
      <SearchBar value={search} onChangeText={setSearch} placeholder={tl('Search codes…')} />
      <Button small icon="add" title={tl('+ New promo code')} onPress={() => setEditing({ code: '', description: '', discount_percent: 10, max_uses: '', valid_from: '', valid_until: '', is_active: true })} style={{ alignSelf: 'flex-start', marginBottom: S.sm }} />
      {loading ? <Loading /> : !list.length ? <Empty title={tl('No promo codes yet.')} /> : (
        <View style={{ gap: 6 }}>
          {list.map((p) => (
            <Card key={p.id} onPress={() => setEditing(p)} style={{ gap: 3 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt v="titleLg">{p.code}</Txt>
                <Txt v="titleLg" color={C.primary}>{p.discount_percent}%</Txt>
              </Row>
              {p.description ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{p.description}</Txt> : null}
              <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{tl('Used')}: {p.used_count}{p.max_uses ? ` / ${p.max_uses}` : ''} · {p.valid_from ? formatDay(p.valid_from) : tl('Now')} → {p.valid_until ? formatDay(p.valid_until) : tl('No end')}</Txt>
              <Row wrap gap={4}><Badge label={p.is_valid ? tl('Working') : tl('Not working')} tone={p.is_valid ? 'good' : 'neutral'} /><ApprovalBadge row={p} /></Row>
            </Card>
          ))}
        </View>
      )}
      {editing ? <PromoEditor promo={editing} onClose={() => setEditing(null)} onSaved={refetch} /> : null}
    </>
  );
}

export default function ShopCatalogScreen({ initialTab = 'products', inShop = false }) {
  const router = useRouter();
  const [tab, setTab] = useState(initialTab);
  const { data: stats, refetch: refetchStats, pull, refreshing } = useApi(() => adminService.shopStats(), [], { showError: false });
  const { data: cats, refetch: refetchCats } = useApi(() => adminService.shopCategories(), []);
  const categories = Array.isArray(cats) ? cats : cats?.results || [];
  return (
    <Screen onRefresh={() => { pull(); refetchCats(); }} refreshing={refreshing}>
      <Txt color={C.onSurfaceVariant} style={{ marginBottom: 4 }}>
        {inShop ? tl('New products, price changes and promo codes go to an admin first; members keep seeing the current version until it’s approved. Stock counts change straight away.') : tl('What members can buy in the portal. Paid orders take stock off automatically.')}
      </Txt>
      <LinkText onPress={() => router.push(inShop ? '/shop/orders' : '/admin/shop-orders')} style={{ marginBottom: S.sm }}>{tl('Shop orders')}</LinkText>
      <StatGrid>
        <Stat label={tl('Products on sale')} value={stats?.products ?? '—'} />
        <Stat label={tl('Low stock')} value={stats?.low_stock ?? '—'} tone={stats?.low_stock ? 'warn' : undefined} />
        <Stat label={tl('Out of stock')} value={stats?.out_of_stock ?? '—'} tone={stats?.out_of_stock ? 'bad' : undefined} />
        <Stat label={tl('Hidden')} value={stats?.hidden ?? '—'} />
        <Stat label={tl('Orders, 30 days')} value={stats?.orders_30d ?? '—'} />
        <Stat label={tl('Sales, 30 days')} value={stats ? formatSAR(stats.sales_30d) : '—'} />
      </StatGrid>
      <Chips value={tab} onChange={setTab} options={[{ value: 'products', label: tl('Products') }, { value: 'categories', label: tl('Categories') }, { value: 'promos', label: tl('Promo codes') }]} />
      {tab === 'products' ? <Products categories={categories} onChanged={refetchStats} /> : null}
      {tab === 'categories' ? <Categories categories={categories} onChanged={() => { refetchCats(); refetchStats(); }} /> : null}
      {tab === 'promos' ? <Promos /> : null}
    </Screen>
  );
}
