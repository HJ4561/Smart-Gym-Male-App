// src/ui/index.js — the app's building blocks, styled like the male portal (dark surfaces,
// gym red, Bebas Neue headings, Montserrat text, uppercase tracked labels).
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl,
  ScrollView, StyleSheet, Switch, Text, TextInput, View, FlatList,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from './Icon';
import { C, F, R, S, T, TONES, statusTone, brand } from './theme';
import { tl, isAr } from '../i18n';

export { Icon, C, F, R, S, T, TONES, statusTone, brand };

// ------------------------------------------------------------------ text
export function Txt({ v = 'bodyMd', color = C.onSurface, style, upper, children, ...rest }) {
  return (
    <Text {...rest} style={[T[v], { color, textAlign: isAr ? 'right' : 'left' }, upper && !isAr && { textTransform: 'uppercase' }, style]}>
      {children}
    </Text>
  );
}

export function Heading({ children, sub, kicker, right, style }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'flex-end', gap: S.sm, marginBottom: S.md }, style]}>
      <View style={{ flex: 1 }}>
        {kicker ? <Txt v="labelMd" color={C.primary} upper style={{ marginBottom: 2 }}>{kicker}</Txt> : null}
        <Txt v="headlineLg" upper>{children}</Txt>
        {sub ? <Txt v="bodyMd" color={C.onSurfaceVariant} style={{ marginTop: 2 }}>{sub}</Txt> : null}
      </View>
      {right}
    </View>
  );
}

export function Label({ children, color = C.onSurfaceVariant, style }) {
  return <Txt v="labelMd" color={color} upper style={style}>{children}</Txt>;
}

// ------------------------------------------------------------------ buttons
const BTN = {
  primary: { bg: C.primaryContainer, fg: C.onPrimaryContainer, border: C.primaryContainer },
  secondary: { bg: C.surfaceHigh, fg: C.onSurface, border: C.surfaceHighest },
  outline: { bg: 'transparent', fg: C.primary, border: C.outlineVariant },
  ghost: { bg: 'transparent', fg: C.onSurfaceVariant, border: 'transparent' },
  danger: { bg: C.dangerBg, fg: C.error, border: C.dangerBorder },
  success: { bg: C.successBg, fg: C.success, border: C.successBorder },
};

export function Button({ title, icon, onPress, variant = 'primary', loading, disabled, small, full, style }) {
  const t = BTN[variant] || BTN.primary;
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: off }} disabled={off} onPress={onPress}
      style={({ pressed }) => [{
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        backgroundColor: t.bg, borderColor: t.border, borderWidth: 1, borderRadius: R.lg,
        paddingVertical: small ? 8 : 13, paddingHorizontal: small ? 12 : 18,
        opacity: off ? 0.55 : pressed ? 0.85 : 1, alignSelf: full ? 'stretch' : 'auto',
      }, variant === 'primary' && !off && styles.glow, style]}
    >
      {loading ? <ActivityIndicator size="small" color={t.fg} /> : icon ? <Icon name={icon} size={small ? 16 : 19} color={t.fg} /> : null}
      {title ? <Txt v={small ? 'labelMd' : 'labelLg'} color={t.fg} upper style={{ textAlign: 'center' }}>{title}</Txt> : null}
    </Pressable>
  );
}

export function IconBtn({ icon, onPress, color = C.onSurfaceVariant, size = 22, label, badge, style }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8}
      style={({ pressed }) => [{ padding: 8, borderRadius: 999, opacity: pressed ? 0.6 : 1 }, style]}>
      <Icon name={icon} size={size} color={color} />
      {badge ? (
        <View style={styles.badgeDot}><Text style={styles.badgeDotText}>{badge > 99 ? '99+' : badge}</Text></View>
      ) : null}
    </Pressable>
  );
}

export function LinkText({ children, onPress, style }) {
  return (
    <Pressable onPress={onPress} hitSlop={6}>
      <Txt v="labelMd" color={C.primary} upper style={style}>{children}</Txt>
    </Pressable>
  );
}

// ------------------------------------------------------------------ containers
export function Card({ children, style, onPress, accent }) {
  const body = [styles.card, accent && { borderColor: TONES[accent]?.border || C.primaryContainer }, style];
  if (!onPress) return <View style={body}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [body, pressed && { backgroundColor: C.surfaceContainer }]}>
      {children}
    </Pressable>
  );
}

export function Row({ children, style, gap = S.sm, wrap, center = true }) {
  return <View style={[{ flexDirection: 'row', gap, alignItems: center ? 'center' : 'flex-start', flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>{children}</View>;
}

export function Section({ title, action, children, style }) {
  return (
    <View style={[{ marginBottom: S.lg }, style]}>
      {(title || action) ? (
        <Row style={{ marginBottom: S.sm, justifyContent: 'space-between' }}>
          <Txt v="headlineMd" upper style={{ flex: 1 }}>{title}</Txt>
          {action}
        </Row>
      ) : null}
      {children}
    </View>
  );
}

export function Divider({ style }) {
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: C.surfaceHighest, marginVertical: S.sm }, style]} />;
}

export function InfoRow({ label, value, icon, children, last }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 9, gap: 10 }, !last && styles.rowLine]}>
      {icon ? <Icon name={icon} size={18} color={C.primary} style={{ marginTop: 1 }} /> : null}
      <Txt v="labelMd" color={C.onSurfaceVariant} upper style={{ width: 120 }}>{label}</Txt>
      <View style={{ flex: 1 }}>
        {children ?? <Txt v="bodyMd" selectable>{value == null || value === '' ? '—' : String(value)}</Txt>}
      </View>
    </View>
  );
}

/** Full-height page with pull-to-refresh. */
export function Screen({ children, scroll = true, onRefresh, refreshing = false, padded = true, style, contentStyle, footer }) {
  const insets = useSafeAreaInsets();
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: C.surface }, padded && { padding: S.md }, style]}>{children}</View>;
  return (
    <View style={[{ flex: 1, backgroundColor: C.surface }, style]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[padded && { padding: S.md }, { paddingBottom: S.xl + insets.bottom }, contentStyle]}
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primaryContainer]} progressBackgroundColor={C.surfaceHigh} /> : undefined}
      >
        {children}
      </ScrollView>
      {footer}
    </View>
  );
}

/** A FlatList with the app's empty, loading, refresh and "load more" states. */
export function List({ data, renderItem, keyExtractor, loading, refreshing, onRefresh, onEndReached, loadingMore, header, empty, footer, gap = S.sm, contentStyle, numColumns }) {
  const insets = useSafeAreaInsets();
  return (
    <FlatList
      style={{ flex: 1, backgroundColor: C.surface }}
      data={loading ? [] : data || []}
      key={numColumns || 1}
      numColumns={numColumns}
      columnWrapperStyle={numColumns > 1 ? { gap } : undefined}
      renderItem={renderItem}
      keyExtractor={keyExtractor || ((item, i) => String(item?.id ?? item?.pk ?? item?.key ?? i))}
      contentContainerStyle={[{ padding: S.md, gap, paddingBottom: S.xl + insets.bottom }, contentStyle]}
      keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      ListHeaderComponent={header}
      ListEmptyComponent={loading ? <Loading /> : (empty || <Empty />)}
      ListFooterComponent={loadingMore ? <ActivityIndicator color={C.primary} style={{ margin: S.md }} /> : footer}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.4}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={C.primary} colors={[C.primaryContainer]} progressBackgroundColor={C.surfaceHigh} /> : undefined}
    />
  );
}

// ------------------------------------------------------------------ states
export function Loading({ label, style }) {
  return (
    <View style={[{ padding: S.xl, alignItems: 'center', gap: S.sm }, style]}>
      <ActivityIndicator color={C.primaryContainer} size="large" />
      {label ? <Txt color={C.onSurfaceVariant}>{label}</Txt> : null}
    </View>
  );
}

export function Empty({ icon = 'inbox', title, text, action }) {
  return (
    <View style={{ padding: S.xl, alignItems: 'center', gap: S.sm }}>
      <View style={styles.emptyIcon}><Icon name={icon} size={30} color={C.primary} /></View>
      <Txt v="titleMd" style={{ textAlign: 'center' }}>{title || tl('Nothing here yet')}</Txt>
      {text ? <Txt color={C.onSurfaceVariant} style={{ textAlign: 'center' }}>{text}</Txt> : null}
      {action}
    </View>
  );
}

export function ErrorBox({ message, onRetry }) {
  return (
    <View style={styles.errorBox}>
      <Icon name="error" size={18} color={C.error} />
      <Txt color={C.error} style={{ flex: 1 }}>{message || tl('Something went wrong. Please try again.')}</Txt>
      {onRetry ? <LinkText onPress={onRetry}>{tl('Retry')}</LinkText> : null}
    </View>
  );
}

export function Notice({ children, tone = 'info', icon = 'info' }) {
  const t = TONES[tone] || TONES.info;
  return (
    <View style={[styles.notice, { backgroundColor: t.bg, borderColor: t.border }]}>
      <Icon name={icon} size={18} color={t.fg} />
      <Txt color={t.fg} style={{ flex: 1 }}>{children}</Txt>
    </View>
  );
}

// ------------------------------------------------------------------ badges, stats
export function Badge({ label, status, tone, icon, style, solid }) {
  const base = TONES[tone || statusTone(status ?? label)] || TONES.neutral;
  const t = solid ? (tone === 'brand' ? { bg: C.primaryContainer, fg: C.onPrimaryContainer, border: 'transparent' } : { bg: 'rgba(14,14,15,0.85)', fg: '#fff', border: 'transparent' }) : base;
  const text = label ?? tl(String(status ?? '').replace(/_/g, ' '));
  return (
    <View style={[styles.badge, { backgroundColor: t.bg, borderColor: t.border }, style]}>
      {icon ? <Icon name={icon} size={12} color={t.fg} /> : null}
      <Text style={[T.labelMd, { color: t.fg, fontSize: 10, textTransform: isAr ? 'none' : 'uppercase' }]} numberOfLines={1}>{text}</Text>
    </View>
  );
}

export function Stat({ label, value, icon, hint, tone, onPress, style }) {
  const t = tone ? TONES[tone] : null;
  return (
    <Card onPress={onPress} style={[{ flex: 1, minWidth: 140, gap: 6 }, style]}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label style={{ flex: 1 }}>{label}</Label>
        {icon ? <Icon name={icon} size={18} color={t?.fg || C.primary} /> : null}
      </Row>
      <Txt v="headlineLg" color={t?.fg || C.onSurface} numberOfLines={1} adjustsFontSizeToFit>{value ?? '—'}</Txt>
      {hint ? <Txt v="bodyMd" color={C.onSurfaceVariant} numberOfLines={2}>{hint}</Txt> : null}
    </Card>
  );
}

export function StatGrid({ children }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, marginBottom: S.md }}>{children}</View>;
}

export function Progress({ value = 0, color = C.primaryContainer, height = 6, style }) {
  const pct = Math.max(0, Math.min(1, Number(value) || 0));
  return (
    <View style={[{ height, backgroundColor: C.surfaceHighest, borderRadius: height, overflow: 'hidden' }, style]}>
      <View style={{ width: `${pct * 100}%`, height, backgroundColor: color, borderRadius: height }} />
    </View>
  );
}

export function Avatar({ uri, name, size = 44, style }) {
  const initials = String(name || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.surfaceHighest, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 1, borderColor: C.outlineVariant }, style]}>
      {uri ? <Image source={{ uri }} style={{ width: size, height: size }} />
        : <Text style={{ fontFamily: F.bold, color: C.primary, fontSize: size * 0.36 }}>{initials}</Text>}
    </View>
  );
}

export function Thumb({ uri, size = 64, icon = 'image', radius = R.lg, style }) {
  return (
    <View style={[{ width: size, height: size, borderRadius: radius, backgroundColor: C.surfaceHigh, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, style]}>
      {uri ? <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : <Icon name={icon} size={size * 0.4} color={C.outline} />}
    </View>
  );
}

export function Stars({ value = 0, size = 16, onChange }) {
  return (
    <Row gap={2}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} disabled={!onChange} onPress={() => onChange?.(n)} hitSlop={4}>
          <Icon name={n <= Math.round(value) ? 'star' : 'star-border'} size={size} color={C.star} />
        </Pressable>
      ))}
    </Row>
  );
}

// ------------------------------------------------------------------ inputs
export function Field({ label, value, onChangeText, error, icon, secure, multiline, hint, right, style, inputStyle, ...rest }) {
  const [show, setShow] = useState(false);
  const [focus, setFocus] = useState(false);
  return (
    <View style={[{ gap: 6, marginBottom: S.sm }, style]}>
      {label ? <Label>{label}</Label> : null}
      <View style={[styles.inputWrap, focus && { borderColor: C.primary }, error && { borderColor: C.error }, multiline && { alignItems: 'flex-start' }]}>
        {icon ? <Icon name={icon} size={19} color={focus ? C.primary : C.onSurfaceVariant} style={{ marginStart: 12, marginTop: multiline ? 12 : 0 }} /> : null}
        <TextInput
          value={value == null ? '' : String(value)} onChangeText={onChangeText}
          secureTextEntry={secure && !show} multiline={multiline}
          placeholderTextColor={C.placeholder}
          onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          style={[styles.input, multiline && { minHeight: 96, textAlignVertical: 'top' }, { textAlign: isAr ? 'right' : 'left' }, inputStyle]}
          {...rest}
        />
        {secure ? <IconBtn icon={show ? 'visibility-off' : 'visibility'} onPress={() => setShow((s) => !s)} size={20} label={show ? tl('Hide password') : tl('Show password')} /> : null}
        {right}
      </View>
      {error ? <Txt v="bodyMd" color={C.error} style={{ fontSize: 12 }}>{error}</Txt>
        : hint ? <Txt v="bodyMd" color={C.onSurfaceVariant} style={{ fontSize: 12, opacity: 0.8 }}>{hint}</Txt> : null}
    </View>
  );
}

export function SearchBar({ value, onChangeText, placeholder, style }) {
  return (
    <View style={[styles.inputWrap, { marginBottom: S.sm }, style]}>
      <Icon name="search" size={19} style={{ marginStart: 12 }} />
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder || tl('Search…')} placeholderTextColor={C.placeholder}
        style={[styles.input, { textAlign: isAr ? 'right' : 'left' }]} returnKeyType="search" autoCorrect={false} autoCapitalize="none" />
      {value ? <IconBtn icon="close" size={18} onPress={() => onChangeText('')} label={tl('Clear')} /> : null}
    </View>
  );
}

export function Toggle({ label, value, onChange, hint, disabled }) {
  return (
    <Pressable disabled={disabled} onPress={() => onChange(!value)} style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingVertical: 8, opacity: disabled ? 0.5 : 1 }}>
      <View style={{ flex: 1 }}>
        <Txt v="titleMd">{label}</Txt>
        {hint ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{hint}</Txt> : null}
      </View>
      <Switch value={!!value} onValueChange={onChange} disabled={disabled}
        trackColor={{ false: C.surfaceHighest, true: C.primaryContainer }} thumbColor={value ? C.onPrimaryContainer : C.outline} />
    </Pressable>
  );
}

export function Check({ label, value, onChange }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
      <Icon name={value ? 'check-box' : 'check-box-outline-blank'} size={22} color={value ? C.primaryContainer : C.outline} />
      <Txt style={{ flex: 1 }}>{label}</Txt>
    </Pressable>
  );
}

/** Tabs / segmented filter: options [{ value, label, count?, icon? }]. */
export function Chips({ options, value, onChange, style, multi }) {
  const isOn = (v) => (multi ? (value || []).includes(v) : value === v);
  const press = (v) => {
    if (!multi) return onChange(v);
    const cur = value || [];
    onChange(cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]);
  };
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[{ flexGrow: 0, marginBottom: S.sm }, style]} contentContainerStyle={{ gap: 6 }}>
      {options.map((o) => {
        const on = isOn(o.value);
        return (
          <Pressable key={String(o.value)} onPress={() => press(o.value)}
            style={[styles.chip, on && { backgroundColor: C.primaryContainer, borderColor: C.primaryContainer }]}>
            {o.icon ? <Icon name={o.icon} size={14} color={on ? C.onPrimaryContainer : C.onSurfaceVariant} /> : null}
            <Text style={[T.labelMd, { color: on ? C.onPrimaryContainer : C.onSurfaceVariant, textTransform: isAr ? 'none' : 'uppercase' }]}>
              {o.label}{o.count != null ? `  ${o.count}` : ''}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** A dropdown: opens a sheet listing the options (with a search box when there are many). */
export function Select({ label, value, options = [], onChange, placeholder, error, allowClear, style, searchable }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const current = options.find((o) => String(o.value) === String(value));
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return n ? options.filter((o) => String(o.label).toLowerCase().includes(n)) : options;
  }, [q, options]);
  return (
    <View style={[{ gap: 6, marginBottom: S.sm }, style]}>
      {label ? <Label>{label}</Label> : null}
      <Pressable onPress={() => setOpen(true)} style={[styles.inputWrap, { paddingHorizontal: 12, minHeight: 48 }, error && { borderColor: C.error }]}>
        <Txt style={{ flex: 1 }} color={current ? C.onSurface : C.placeholderStrong} numberOfLines={1}>
          {current ? current.label : (placeholder || tl('Select…'))}
        </Txt>
        <Icon name="expand-more" size={22} />
      </Pressable>
      {error ? <Txt color={C.error} style={{ fontSize: 12 }}>{error}</Txt> : null}
      <Sheet visible={open} onClose={() => { setOpen(false); setQ(''); }} title={label || placeholder}>
        {(searchable || options.length > 8) ? <SearchBar value={q} onChangeText={setQ} /> : null}
        {allowClear ? (
          <Pressable style={styles.option} onPress={() => { onChange(''); setOpen(false); }}>
            <Txt color={C.onSurfaceVariant}>{placeholder || tl('All')}</Txt>
          </Pressable>
        ) : null}
        {shown.map((o) => {
          const on = String(o.value) === String(value);
          return (
            <Pressable key={String(o.value)} style={[styles.option, on && { backgroundColor: brand(0.12) }]}
              onPress={() => { onChange(o.value); setOpen(false); setQ(''); }}>
              <View style={{ flex: 1 }}>
                <Txt v="titleMd" color={on ? C.primary : C.onSurface}>{o.label}</Txt>
                {o.hint ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 12 }}>{o.hint}</Txt> : null}
              </View>
              {on ? <Icon name="check" color={C.primary} /> : null}
            </Pressable>
          );
        })}
        {!shown.length ? <Empty title={tl('No matches')} /> : null}
      </Sheet>
    </View>
  );
}

// ------------------------------------------------------------------ sheet (bottom modal)
export function Sheet({ visible, onClose, title, children, footer, full }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={!!visible} animationType="slide" transparent onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable style={{ flex: 1, backgroundColor: C.scrim }} onPress={onClose} />
        <View style={[styles.sheet, { maxHeight: full ? '96%' : '88%', paddingBottom: insets.bottom + (footer ? 0 : S.md) }, full && { height: '96%' }]}>
          <View style={styles.grabber} />
          <Row style={{ paddingHorizontal: S.md, paddingBottom: S.sm, justifyContent: 'space-between' }}>
            <Txt v="headlineMd" upper style={{ flex: 1 }} numberOfLines={2}>{title}</Txt>
            <IconBtn icon="close" onPress={onClose} label={tl('Close')} />
          </Row>
          <ScrollView keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingHorizontal: S.md, paddingBottom: S.md }}>
            {children}
          </ScrollView>
          {footer ? <View style={{ padding: S.md, borderTopWidth: 1, borderTopColor: C.surfaceHigh, gap: S.sm }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Keeps a draft in sync with an object while a sheet is open (edit forms). */
export function useDraft(initial, open) {
  const [draft, setDraft] = useState(initial || {});
  useEffect(() => { if (open) setDraft(initial || {}); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (key) => (val) => setDraft((d) => ({ ...d, [key]: val }));
  return [draft, set, setDraft];
}

const styles = StyleSheet.create({
  glow: Platform.select({
    ios: { shadowColor: C.primaryContainer, shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } },
    android: { elevation: 4 },
    default: { boxShadow: `0 0 20px ${brand(0.4)}` },
  }),
  card: { backgroundColor: C.surfaceLow, borderColor: C.surfaceHigh, borderWidth: 1, borderRadius: R.xl, padding: S.md },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.surfaceHighest },
  emptyIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: brand(0.12), alignItems: 'center', justifyContent: 'center' },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: S.sm, borderRadius: R.lg, borderWidth: 1, borderColor: C.dangerBorder, backgroundColor: C.dangerBg, marginBottom: S.sm },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: S.sm, borderRadius: R.lg, borderWidth: 1, marginBottom: S.sm },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: R.md, borderWidth: 1, alignSelf: 'flex-start' },
  badgeDot: { position: 'absolute', top: 2, right: 0, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: C.primaryContainer, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeDotText: { color: C.onPrimaryContainer, fontSize: 10, fontFamily: F.bold },
  inputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surfaceLow, borderWidth: 1, borderColor: C.surfaceHigh, borderRadius: R.lg, minHeight: 48 },
  input: { flex: 1, color: C.onSurface, fontFamily: F.body, fontSize: 15, paddingHorizontal: 12, paddingVertical: 11 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: R.md, backgroundColor: C.chipBg, borderWidth: 1, borderColor: C.surfaceHigh },
  sheet: { backgroundColor: C.surfaceContainer, borderTopLeftRadius: 18, borderTopRightRadius: 18, borderTopWidth: 1, borderColor: C.surfaceHighest },
  grabber: { width: 44, height: 4, borderRadius: 2, backgroundColor: C.surfaceBright, alignSelf: 'center', marginVertical: 10 },
  option: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingVertical: 13, paddingHorizontal: S.sm, borderRadius: R.lg },
});
