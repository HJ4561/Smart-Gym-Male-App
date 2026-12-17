// src/ui/charts.js — small charts for dashboards: vertical bars (with an optional comparison dot
// per bar) and horizontal share bars. Plain views, so they work everywhere.
import { View } from 'react-native';
import { C, S } from './theme';
import { Txt, Row } from './index';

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
export function ShareBars({ rows = [], format = (v) => v }) {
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
