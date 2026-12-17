// src/lib/storage.js
// The portal's services read and write `localStorage` synchronously (tokens, the signed-in user,
// trusted-device tokens, language). On the phone that becomes the encrypted SecureStore, which
// also has synchronous reads, so the copied services work unchanged. On web (preview only) the
// browser's own localStorage is used.
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const safeKey = (k) => String(k).replace(/[^A-Za-z0-9._-]/g, '_');

function nativeStore() {
  const cache = new Map();
  return {
    getItem(key) {
      const k = safeKey(key);
      if (cache.has(k)) return cache.get(k);
      let v = null;
      try { v = SecureStore.getItem(k); } catch { v = null; }
      cache.set(k, v ?? null);
      return v ?? null;
    },
    setItem(key, value) {
      const k = safeKey(key);
      const v = String(value);
      cache.set(k, v);
      try { SecureStore.setItem(k, v); } catch { /* kept in memory for this run */ }
    },
    removeItem(key) {
      const k = safeKey(key);
      cache.set(k, null);
      SecureStore.deleteItemAsync(k).catch(() => {});
    },
  };
}

if (Platform.OS !== 'web' || typeof globalThis.localStorage === 'undefined') {
  globalThis.localStorage = nativeStore();
}

export const storage = globalThis.localStorage;
