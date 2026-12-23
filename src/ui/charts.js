// src/ui/charts.js — small charts for dashboards: vertical bars (with an optional comparison dot
// per bar) and horizontal share bars. Plain views, so they work everywhere.
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { C, S, brand } from './theme';
import { Txt, Row } from './index';
import { tl } from '../i18n';

/** data: [{ label, value, compare? }] */
export function Bars({ data = [], height = 120, color = C.primaryContainer, compareColor = C.outline, highlight, labelEvery = 1, format = (v) => v }) {
  const max = Math.max(1, ...data.map((d) => Math.max(Number(d.value) || 0, Number(d.compare) || 0)));
  return (
    <View>
      <Row gap={2} style={{ alignItems: 'flex-end', height }}>
        {data.map((d, i) => {
          const h = ((Number(d.value) || 0) / max) * (height - 4);
          return (
            <View key={i} style={{ flex: 1, height, justifyContent: 'flex-end', alignItems: 'center' }}>
              {d.compare != null ? <View style={{ position: 'absolute', bottom: ((Number(d.compare) || 0) / max) * (height - 4), width: 5, height: 5, borderRadius: 3, backgroundColor: compareColor }} /> : null}
              <View style={{ width: '72%', height: Math.max(2, h), backgroundColor: highlight === i ? C.primary : color, borderTopLeftRadius: 3, borderTopRightRadius: 3 }} />
            </View>
          );
        })}
      </Row>
      <Row gap={2}>
        {data.map((d, i) => (
          <Txt key={i} style={{ flex: 1, fontSize: 8, textAlign: 'center' }} color={C.onSurfaceVariant} numberOfLines={1}>{i % labelEvery === 0 ? d.label : ''}</Txt>
        ))}
      </Row>
      {data.length && data.some((d) => d.value) ? null : <Txt color={C.onSurfaceVariant} style={{ fontSize: 11, marginTop: 4 }}>{format(0)}</Txt>}
    </View>
  );
}

/** rows: [{ label, value, percent, color?, hint? }] */
export function ShareBars({ rows: given = [], format = (v) => v }) {
  // rows without a percent get their share of the total
  const sum = given.reduce((t, r) => t + (Number(r.value) || 0), 0);
  const rows = given.map((r) => (r.percent != null ? r : { ...r, percent: sum ? Math.round(((Number(r.value) || 0) / sum) * 100) : 0 }));
  return (
    <View style={{ gap: S.sm }}>
      {rows.map((r) => (
        <View key={r.label} style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt style={{ flex: 1 }} numberOfLines={1}>{r.label}</Txt>
            <Txt v="labelMd" color={C.onSurfaceVariant}>{format(r.value)}{r.percent != null ? ` · ${r.percent}%` : ''}</Txt>
          </Row>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: C.surfaceHighest, overflow: 'hidden' }}>
            <View style={{ width: `${Math.max(0, Math.min(100, Number(r.percent) || 0))}%`, height: 6, backgroundColor: r.color || C.primaryContainer }} />
          </View>
          {r.hint ? <Txt color={C.onSurfaceVariant} style={{ fontSize: 11 }}>{r.hint}</Txt> : null}
        </View>
      ))}
    </View>
  );
}

/**
 * Monthly trend: actual months as solid bars, forecast months as pale bars with a line for the likely
 * range (low–high). One measure, one axis. Tap a bar to read it.
 * data: [{ label, value, low?, high?, forecast?: bool, partial?: bool }]
 */
export function TrendBars({ data = [], height = 130, format = (v) => v, legend = true }) {
  const [sel, setSel] = useState(null);
  const max = Math.max(1, ...data.map((d) => Math.max(Number(d.value) || 0, Number(d.high) || 0)));
  const scale = (v) => ((Number(v) || 0) / max) * (height - 6);
  const picked = sel != null ? data[sel] : null;
  const pastEnd = data.findIndex((d) => d.forecast);
  return (
    <View>
      <Txt color={C.onSurfaceVariant} style={{ fontSize: 11, minHeight: 16, marginBottom: 4 }}>
        {picked ? `${picked.label}: ${format(picked.value)}${picked.forecast ? ` (${tl('likely')} ${format(picked.low)}–${format(picked.high)})` : ''}${picked.partial ? ` · ${tl('so far')}` : ''}` : tl('Tap a bar to see its number.')}
      </Txt>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 2 }}>
        {data.map((d, i) => (
          <Pressable key={i} onPress={() => setSel(sel === i ? null : i)} style={{ flex: 1, height, justifyContent: 'flex-end', alignItems: 'center' }}
            accessibilityLabel={`${d.label} ${format(d.value)}`}>
            {d.forecast && d.high != null ? (
              <View style={{ position: 'absolute', bottom: scale(d.low), height: Math.max(2, scale(d.high) - scale(d.low)), width: 2, backgroundColor: C.outline, borderRadius: 1 }} />
            ) : null}
            <View style={{
              width: '70%', height: Math.max(2, scale(d.value)), borderTopLeftRadius: 3, borderTopRightRadius: 3,
              backgroundColor: d.forecast ? brand(0.28) : C.primaryContainer,
              borderWidth: d.forecast ? 1 : 0, borderColor: brand(0.7), borderStyle: d.forecast ? 'dashed' : 'solid',
              opacity: sel == null || sel === i ? 1 : 0.55,
            }} />
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 2, marginTop: 3 }}>
        {data.map((d, i) => (
          <Txt key={i} style={{ flex: 1, fontSize: 8, textAlign: 'center' }} color={i === pastEnd ? C.onSurface : C.onSurfaceVariant} numberOfLines={1}>{d.short || d.label}</Txt>
        ))}
      </View>
      {legend ? (
        <Row gap={S.md} style={{ marginTop: 8 }}>
          <Row gap={5}><View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: C.primaryContainer }} /><Txt style={{ fontSize: 11 }} color={C.onSurfaceVariant}>{tl('Actual')}</Txt></Row>
          {pastEnd >= 0 ? <Row gap={5}><View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: brand(0.28), borderWidth: 1, borderColor: brand(0.7), borderStyle: 'dashed' }} /><Txt style={{ fontSize: 11 }} color={C.onSurfaceVariant}>{tl('Forecast · line = likely range')}</Txt></Row> : null}
        </Row>
      ) : null}
    </View>
  );
}

/** Two measures per month side by side (e.g. renewed vs not renewed). series: [{ key, label, color }] */
export function PairBars({ data = [], series = [], height = 110 }) {
  const [sel, setSel] = useState(null);
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0)));
  const picked = sel != null ? data[sel] : null;
  return (
    <View>
      <Txt color={C.onSurfaceVariant} style={{ fontSize: 11, minHeight: 16, marginBottom: 4 }}>
        {picked ? `${picked.label}: ${series.map((s) => `${s.label} ${picked[s.key] ?? 0}`).join(' · ')}` : tl('Tap a month to see its numbers.')}
      </Txt>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 3 }}>
        {data.map((d, i) => (
          <Pressable key={i} onPress={() => setSel(sel === i ? null : i)} style={{ flex: 1, height, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 1, opacity: sel == null || sel === i ? 1 : 0.55 }}>
            {series.map((s) => (
              <View key={s.key} style={{ width: '40%', height: Math.max(2, ((Number(d[s.key]) || 0) / max) * (height - 4)), backgroundColor: s.color, borderTopLeftRadius: 2, borderTopRightRadius: 2 }} />
            ))}
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 3, marginTop: 3 }}>
        {data.map((d, i) => <Txt key={i} style={{ flex: 1, fontSize: 8, textAlign: 'center' }} color={C.onSurfaceVariant} numberOfLines={1}>{d.short || d.label}</Txt>)}
      </View>
      <Row gap={S.md} style={{ marginTop: 8 }}>
        {series.map((s) => <Row key={s.key} gap={5}><View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: s.color }} /><Txt style={{ fontSize: 11 }} color={C.onSurfaceVariant}>{s.label}</Txt></Row>)}
      </Row>
    </View>
  );
}
