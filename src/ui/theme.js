// src/ui/theme.js — design tokens for React Native: the male portal's (tailwind.config.js) or, in the
// female app, the female website's (src/variant.js decides).
// Arabic uses Tajawal (Bebas Neue and Montserrat have no Arabic letters), as the website does.
import { isAr } from '../i18n';
import { FEMALE } from '../variant';
const MALE = {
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
  // not in the portal's tailwind config, named here so the female app can swap them
  brandRgb: '229,25,55',            // primaryContainer as r,g,b — tints: brand(0.12)
  placeholder: 'rgba(230,189,187,0.4)',
  placeholderStrong: 'rgba(230,189,187,0.5)',
  star: '#fbbf24',
  dangerBg: 'rgba(147,0,10,0.35)',
  dangerBorder: 'rgba(255,180,171,0.4)',
  successBg: 'rgba(74,222,128,0.14)',
  successBorder: 'rgba(74,222,128,0.4)',
  chipBg: '#131316',
  brandText: '#e51937',             // brand-coloured words in headlines
  photoOverlay: 'rgba(14,14,15,0.7)',   // title band over a cover photo
  modalDim: 'rgba(0,0,0,0.92)',         // full-screen pass
  panelOverlay: 'rgba(14,14,15,0.92)',  // panel over the camera
};

// The female gym website's tokens (its index.css @theme): gold, cream and charcoal, light.
const FEMALE_C = {
  primaryContainer: '#d4a72c',      // gold — buttons, active states
  secondaryContainer: '#b8901f',
  primary: '#8a6400',               // gold text/icons on cream (the site's gold-deep, a touch darker)
  onPrimary: '#ffffff',
  onPrimaryContainer: '#232323',    // charcoal on gold, as the site's buttons
  tertiaryContainer: '#8a5524',     // the site's brown
  surface: '#f8f2e4',               // cream page
  background: '#f8f2e4',
  surfaceLowest: '#fffdf8',
  surfaceLow: '#fbf6ea',
  surfaceContainer: '#fffcf5',      // cards
  surfaceHigh: '#f2ead6',           // alabaster — inputs, secondary buttons
  surfaceHighest: '#e6d9b8',
  surfaceBright: '#c9b88d',         // muted-but-visible fills (secondary bars, sheet handle)
  onSurface: '#232323',
  onSurfaceVariant: '#5f5a50',
  outline: '#8f8266',
  outlineVariant: '#ddcfa8',
  error: '#b3261e',
  errorContainer: '#f9dedc',
  success: '#2e7d32',
  warning: '#8a5c00',
  info: '#1d4ed8',
  scrim: 'rgba(35,35,35,0.5)',
  brandRgb: '212,167,44',
  placeholder: 'rgba(35,35,35,0.4)',
  placeholderStrong: 'rgba(35,35,35,0.5)',
  star: '#c9971c',
  dangerBg: 'rgba(179,38,30,0.08)',
  dangerBorder: 'rgba(179,38,30,0.35)',
  successBg: 'rgba(46,125,50,0.1)',
  successBorder: 'rgba(46,125,50,0.35)',
  chipBg: '#fffcf5',
  brandText: '#9a7000',             // gold-deep: readable on cream
  photoOverlay: 'rgba(248,242,228,0.9)',
  modalDim: 'rgba(248,242,228,0.97)',
  panelOverlay: 'rgba(248,242,228,0.96)',
};

export const C = FEMALE ? FEMALE_C : MALE;
/** The brand colour at some opacity, e.g. brand(0.12) for a soft tint. */
export const brand = (a) => `rgba(${C.brandRgb},${a})`;


export const F = isAr ? {
  head: 'Tajawal_800ExtraBold',
  body: 'Tajawal_400Regular',
  bold: 'Tajawal_700Bold',
  black: 'Tajawal_800ExtraBold',
  italic: 'Tajawal_400Regular',
} : FEMALE ? {
  // Tinos: metrically the same as Times New Roman, the female website's typeface
  head: 'Tinos_700Bold',
  body: 'Tinos_400Regular',
  bold: 'Tinos_700Bold',
  black: 'Tinos_700Bold',
  italic: 'Tinos_400Regular_Italic',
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
const MALE_TONES = {
  good: { bg: 'rgba(74,222,128,0.12)', fg: '#4ade80', border: 'rgba(74,222,128,0.35)' },
  warn: { bg: 'rgba(251,191,36,0.12)', fg: '#fbbf24', border: 'rgba(251,191,36,0.35)' },
  bad: { bg: 'rgba(255,180,171,0.12)', fg: '#ffb4ab', border: 'rgba(255,180,171,0.35)' },
  info: { bg: 'rgba(96,165,250,0.12)', fg: '#60a5fa', border: 'rgba(96,165,250,0.35)' },
  brand: { bg: 'rgba(229,25,55,0.15)', fg: '#ffb3b1', border: 'rgba(229,25,55,0.45)' },
  neutral: { bg: '#2a2a2b', fg: '#e6bdbb', border: '#353436' },
};
const FEMALE_TONES = {
  good: { bg: 'rgba(46,125,50,0.1)', fg: '#2e7d32', border: 'rgba(46,125,50,0.35)' },
  warn: { bg: 'rgba(154,103,0,0.1)', fg: '#8a5c00', border: 'rgba(154,103,0,0.35)' },
  bad: { bg: 'rgba(179,38,30,0.08)', fg: '#b3261e', border: 'rgba(179,38,30,0.35)' },
  info: { bg: 'rgba(29,78,216,0.08)', fg: '#1d4ed8', border: 'rgba(29,78,216,0.3)' },
  brand: { bg: 'rgba(212,167,44,0.18)', fg: '#775a00', border: 'rgba(212,167,44,0.5)' },
  neutral: { bg: '#f2ead6', fg: '#5f5a50', border: '#e6d9b8' },
};
export const TONES = FEMALE ? FEMALE_TONES : MALE_TONES;
