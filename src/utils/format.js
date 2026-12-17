// src/utils/format.js — dates, times and numbers in the gym's time zone and the app's language.
import { locale, isAr, tl } from '../i18n';
import { GYM_TZ } from '../config';
export { formatSAR } from './money';
export { formatDate, formatRemaining } from './membershipTime';

const safe = (fn, fallback = '—') => { try { return fn(); } catch { return fallback; } };

/** "Thu 22 Oct, 09:00" in gym time. */
export function formatDateTime(iso, opts = { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) {
  if (!iso) return '—';
  return safe(() => new Date(iso).toLocaleString(locale, { ...opts, timeZone: GYM_TZ, hour12: false }));
}
export const formatGymDateTime = formatDateTime;

export function formatTime(iso) {
  if (!iso) return '—';
  if (/^\d{2}:\d{2}/.test(String(iso))) return String(iso).slice(0, 5);
  return safe(() => new Date(iso).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', timeZone: GYM_TZ, hour12: false }));
}

export function formatDay(iso) {
  if (!iso) return '—';
  return safe(() => new Date(String(iso).length <= 10 ? `${iso}T12:00:00` : iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: GYM_TZ }));
}

export function formatNumber(n, digits = 0) {
  if (n == null || n === '') return '—';
  return safe(() => Number(n).toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: 0 }));
}

/** "3 min ago", "2 h ago", "Yesterday", or a date. */
export function timeAgo(iso) {
  if (!iso) return '';
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return tl('Just now');
  if (diff < 3600) return isAr ? `قبل ${Math.floor(diff / 60)} د` : `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return isAr ? `قبل ${Math.floor(diff / 3600)} س` : `${Math.floor(diff / 3600)} h ago`;
  if (diff < 172800) return tl('Yesterday');
  return formatDay(iso);
}

/** Today in gym time, "YYYY-MM-DD". */
export function todayISO() {
  return safe(() => new Intl.DateTimeFormat('en-CA', { timeZone: GYM_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()), new Date().toISOString().slice(0, 10));
}

export function daysAgoISO(n) {
  const d = new Date(Date.now() - n * 86400000);
  return safe(() => new Intl.DateTimeFormat('en-CA', { timeZone: GYM_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d), d.toISOString().slice(0, 10));
}

export const humanize = (s) => tl(String(s || '').replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()));
export const fullName = (p) => (p ? (p.full_name || p.name || [p.first_name, p.last_name].filter(Boolean).join(' ') || p.email || '') : '');
