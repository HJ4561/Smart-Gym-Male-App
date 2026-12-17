// src/ui/theme.js — the male portal's design tokens (tailwind.config.js), for React Native.
// Arabic uses Tajawal (Bebas Neue and Montserrat have no Arabic letters), as the website does.
import { isAr } from '../i18n';
export const C = {
  primaryContainer: '#e51937',
  secondaryContainer: '#df0230',
  primary: '#ffb3b1',
  onPrimary: '#680011',
  onPrimaryContainer: '#fffcff',
  tertiaryContainer: '#d53b43',
  surface: '#131314',
  background: '#131314',
  surfaceLowest: '#0e0e0f',
  surfaceLow: '#1c1b1c',
  surfaceContainer: '#201f20',
  surfaceHigh: '#2a2a2b',
  surfaceHighest: '#353436',
  surfaceBright: '#3a393a',
  onSurface: '#e5e2e3',
  onSurfaceVariant: '#e6bdbb',
  outline: '#ad8886',
  outlineVariant: '#5d3f3e',
  error: '#ffb4ab',
  errorContainer: '#93000a',
  success: '#4ade80',
  warning: '#fbbf24',
  info: '#60a5fa',
  scrim: 'rgba(0,0,0,0.6)',
};

export const F = isAr ? {
  head: 'Tajawal_800ExtraBold',
  body: 'Tajawal_400Regular',
  bold: 'Tajawal_700Bold',
  black: 'Tajawal_800ExtraBold',
  italic: 'Tajawal_400Regular',
} : {
  head: 'BebasNeue_400Regular',
  body: 'Montserrat_400Regular',
  bold: 'Montserrat_700Bold',
  black: 'Montserrat_800ExtraBold',
  italic: 'Montserrat_400Regular_Italic',
};

export const S = { xs: 8, sm: 12, md: 16, lg: 24, xl: 32 };
export const R = { sm: 2, md: 4, lg: 8, xl: 12 };

/** Text scale (tailwind fontSize). */
export const T = {
  displayXl: { fontFamily: F.head, fontSize: 44, lineHeight: 46, letterSpacing: 1.2 },
  headlineLg: { fontFamily: F.head, fontSize: 30, lineHeight: 34, letterSpacing: 0.6 },
  headlineMd: { fontFamily: F.head, fontSize: 24, lineHeight: 28, letterSpacing: 0.5 },
  titleLg: { fontFamily: F.bold, fontSize: 18, lineHeight: 24 },
  titleMd: { fontFamily: F.bold, fontSize: 15, lineHeight: 21 },
  bodyLg: { fontFamily: F.body, fontSize: 15, lineHeight: 22 },
  bodyMd: { fontFamily: F.body, fontSize: 13.5, lineHeight: 20 },
  labelLg: { fontFamily: F.black, fontSize: 12.5, lineHeight: 16, letterSpacing: 1 },
  labelMd: { fontFamily: F.bold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66 },
};

/** Status → colour, as the portal's badges. */
export function statusTone(status) {
  const s = String(status || '').toLowerCase();
  if (/(active|approved|paid|completed|confirmed|success|present|delivered|done|cleared|accepted|reported|open|published|live|yes|enabled|in_stock|ready|picked_up|attended|checked_in|passed|resolved)/.test(s)) return 'good';
  if (/(pending|waiting|review|frozen|paused|scheduled|processing|draft|requested|upcoming|partial|low|warning|submitted|new)/.test(s)) return 'warn';
  if (/(rejected|failed|cancel|expired|refunded|declined|denied|blocked|error|overdue|no_show|absent|archived|inactive|disabled|out_of|suspended|closed|deleted|removed)/.test(s)) return 'bad';
  return 'neutral';
}
export const TONES = {
  good: { bg: 'rgba(74,222,128,0.12)', fg: '#4ade80', border: 'rgba(74,222,128,0.35)' },
  warn: { bg: 'rgba(251,191,36,0.12)', fg: '#fbbf24', border: 'rgba(251,191,36,0.35)' },
  bad: { bg: 'rgba(255,180,171,0.12)', fg: '#ffb4ab', border: 'rgba(255,180,171,0.35)' },
  info: { bg: 'rgba(96,165,250,0.12)', fg: '#60a5fa', border: 'rgba(96,165,250,0.35)' },
  brand: { bg: 'rgba(229,25,55,0.15)', fg: '#ffb3b1', border: 'rgba(229,25,55,0.45)' },
  neutral: { bg: '#2a2a2b', fg: '#e6bdbb', border: '#353436' },
};
