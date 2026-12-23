// src/ui/DateField.js — pick a date ("YYYY-MM-DD"), a time ("HH:MM") or a date and time (ISO).
import { useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { C, R, S } from './theme';
import { Txt, Label, Icon, IconBtn, Button } from './index';
import { FEMALE } from '../variant';
import { tl, isAr } from '../i18n';
import { formatDate } from '../utils/membershipTime';

const pad = (n) => String(n).padStart(2, '0');
const toDate = (value, mode) => {
  if (!value) return new Date();
  if (mode === 'time') { const [h, m] = String(value).split(':'); const d = new Date(); d.setHours(+h || 0, +m || 0, 0, 0); return d; }
  const d = new Date(mode === 'date' ? `${String(value).slice(0, 10)}T12:00:00` : value);
  return Number.isNaN(d.getTime()) ? new Date() : d;
};
const fromDate = (d, mode) => {
  if (mode === 'time') return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (mode === 'date') return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return d.toISOString();
};
const shown = (value, mode) => {
  if (!value) return '';
  if (mode === 'time') return String(value).slice(0, 5);
  if (mode === 'date') return formatDate(value);
  const d = new Date(value);
  return `${formatDate(fromDate(d, 'date'))} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function DateField({ label, value, onChange, mode = 'date', error, placeholder, clearable = true, minimumDate, maximumDate, style }) {
  const [iosOpen, setIosOpen] = useState(false);

  if (Platform.OS === 'web') {
    return (
      <View style={[{ gap: 6, marginBottom: S.sm }, style]}>
        {label ? <Label>{label}</Label> : null}
        <TextInput value={value || ''} onChangeText={onChange} placeholder={mode === 'time' ? 'HH:MM' : mode === 'date' ? 'YYYY-MM-DD' : 'YYYY-MM-DDTHH:MM'}
          placeholderTextColor={C.placeholder}
          style={{ backgroundColor: C.surfaceLow, borderWidth: 1, borderColor: error ? C.error : C.surfaceHigh, borderRadius: R.lg, color: C.onSurface, padding: 12, textAlign: isAr ? 'right' : 'left' }} />
        {error ? <Txt color={C.error} style={{ fontSize: 12 }}>{error}</Txt> : null}
      </View>
    );
  }

  const open = () => {
    const current = toDate(value, mode);
    if (Platform.OS === 'android') {
      const pickTime = (base) => DateTimePickerAndroid.open({
        value: base, mode: 'time', is24Hour: true,
        onChange: (e, d) => { if (e.type === 'set' && d) onChange(fromDate(d, mode === 'time' ? 'time' : 'datetime')); },
      });
      if (mode === 'time') return pickTime(current);
      DateTimePickerAndroid.open({
        value: current, mode: 'date', minimumDate, maximumDate,
        onChange: (e, d) => {
          if (e.type !== 'set' || !d) return;
          if (mode === 'date') onChange(fromDate(d, 'date'));
          else { const base = new Date(d); base.setHours(current.getHours(), current.getMinutes()); pickTime(base); }
        },
      });
    } else setIosOpen(true);
  };

  return (
    <View style={[{ gap: 6, marginBottom: S.sm }, style]}>
      {label ? <Label>{label}</Label> : null}
      <Pressable onPress={open} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.surfaceLow, borderWidth: 1, borderColor: error ? C.error : C.surfaceHigh, borderRadius: R.lg, minHeight: 48, paddingStart: 12 }}>
        <Icon name={mode === 'time' ? 'schedule' : 'calendar-today'} size={18} color={C.primary} />
        <Txt style={{ flex: 1, marginHorizontal: 10 }} color={value ? C.onSurface : C.placeholderStrong}>
          {value ? shown(value, mode) : (placeholder || tl(mode === 'time' ? 'Pick a time' : 'Pick a date'))}
        </Txt>
        {clearable && value ? <IconBtn icon="close" size={18} onPress={() => onChange('')} label={tl('Clear')} /> : null}
      </Pressable>
      {error ? <Txt color={C.error} style={{ fontSize: 12 }}>{error}</Txt> : null}
      {iosOpen ? (
        // iPhone: the spinner sits under the field and changes the value as it turns; Done closes it.
        <View style={{ backgroundColor: C.surfaceLow, borderRadius: R.lg, borderWidth: 1, borderColor: C.surfaceHigh, paddingBottom: 8 }}>
          <DateTimePicker value={toDate(value, mode)} mode={mode === 'datetime' ? 'datetime' : mode} display="spinner"
            themeVariant={FEMALE ? 'light' : 'dark'} textColor={C.onSurface}
            minimumDate={minimumDate} maximumDate={maximumDate}
            onChange={(e, d) => { if (d) onChange(fromDate(d, mode)); }} />
          <Button small title={tl('Done')} onPress={() => { if (!value) onChange(fromDate(toDate(value, mode), mode)); setIosOpen(false); }} style={{ alignSelf: 'flex-end', marginEnd: 8 }} />
        </View>
      ) : null}
    </View>
  );
}
