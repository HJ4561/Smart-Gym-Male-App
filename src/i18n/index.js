// src/i18n/index.js
// English / Arabic for the whole app — the same ar.json as the male portal (English text is the
// key). Switching language stores it, turns right-to-left on or off and restarts the app so every
// label picks it up.
import { I18nManager } from 'react-native';
import { reloadAppAsync } from 'expo';
import '../lib/storage';
import AR from './ar.json';
import { BRAND, FEMALE } from '../variant';

const KEY = 'sg-lang';
const read = () => {
  try { return globalThis.localStorage.getItem(KEY) === 'ar' ? 'ar' : 'en'; } catch { return 'en'; }
};

export const lang = read();
export const isAr = lang === 'ar';

// Layout direction follows the language (takes effect from the next start; setLang restarts).
try {
  I18nManager.allowRTL(true);
  if (I18nManager.isRTL !== isAr) I18nManager.forceRTL(isAr);
} catch { /* web */ }

/** tl('Save') → 'حفظ' in Arabic. `{name}` placeholders are filled from vars. */
export function tl(text, vars) {
  if (text == null) return text;
  let out = isAr ? (AR[text] ?? AR[String(text).trim()] ?? text) : text;
  if (vars) Object.entries(vars).forEach(([k, v]) => { out = String(out).split(`{${k}}`).join(v); });
  if (FEMALE && typeof out === 'string') out = out.replace(/Smart Gym/g, BRAND);   // the female brand's spelling
  return out;
}

/** Staff-entered data in the reader's language (name_ar when filled, else name). */
export function getLocalized(item, field) {
  if (item == null) return '';
  const ar = item[`${field}_ar`];
  const filled = Array.isArray(ar) ? ar.length > 0 : typeof ar === 'string' && ar.trim() !== '';
  return isAr && filled ? ar : item[field];
}

export async function setLang(next) {
  const value = next === 'ar' ? 'ar' : 'en';
  try { globalThis.localStorage.setItem(KEY, value); } catch { /* ignore */ }
  try { I18nManager.forceRTL(value === 'ar'); } catch { /* web */ }
  try { await reloadAppAsync(); } catch {
    if (typeof window !== 'undefined' && window.location) window.location.reload();
  }
}

/** Locale for numbers and dates. */
export const locale = isAr ? 'ar-SA-u-nu-latn' : 'en-GB';
