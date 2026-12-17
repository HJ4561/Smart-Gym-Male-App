// src/lib/files.js — downloads (CSV reports, invoices, XML, PDFs) and image picking for uploads.
import { Platform } from 'react-native';
import * as LegacyFS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as ImagePicker from 'expo-image-picker';
import { API_URL, GYM_SIDE } from '../config';
import { lang } from '../i18n';

const query = (params) => {
  const q = Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
  return q ? `?${q}` : '';
};

/** GET an API file with the signed-in token, save it, and open the share sheet. */
export async function downloadAndShare(path, filename, mimeType = 'application/octet-stream', params) {
  const url = `${API_URL}${path}${query(params)}`;
  const headers = { Authorization: `Bearer ${localStorage.getItem('access_token') || ''}`, 'Accept-Language': lang };
  if (Platform.OS === 'web') {
    const res = await fetch(url, { headers });
    if (!res.ok) throw Object.assign(new Error('Download failed'), { response: { status: res.status, data: {} } });
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    return;
  }
  headers['X-Gym-Side'] = GYM_SIDE;
  const safe = filename.replace(/[^\w.\- ]/g, '_');
  const target = `${LegacyFS.cacheDirectory}${Date.now()}-${safe}`;
  const res = await LegacyFS.downloadAsync(url, target, { headers });
  if (res.status >= 400) {
    let data = {};
    try { data = JSON.parse(await LegacyFS.readAsStringAsync(res.uri)); } catch { /* not JSON */ }
    throw Object.assign(new Error('Download failed'), { response: { status: res.status, data } });
  }
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(res.uri, { mimeType, dialogTitle: filename });
  }
  return res.uri;
}

/**
 * Pick a photo (library or camera). Returns a FormData-ready file object
 * { uri, name, type } — or null when cancelled.
 */
export async function pickImage({ camera = false, aspect, quality = 0.8, allowsEditing = true } = {}) {
  if (camera) {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('camera-permission');
  }
  const opts = { mediaTypes: ['images'], quality, allowsEditing, ...(aspect ? { aspect } : {}) };
  const result = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (result.canceled || !result.assets?.length) return null;
  return assetToFile(result.assets[0]);
}

export async function pickVideo() {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], quality: 1 });
  if (result.canceled || !result.assets?.length) return null;
  return assetToFile(result.assets[0], 'video/mp4');
}

export async function assetToFile(asset, fallbackType = 'image/jpeg') {
  const type = asset.mimeType || fallbackType;
  const ext = (type.split('/')[1] || 'jpg').replace('jpeg', 'jpg').replace('quicktime', 'mov');
  const name = asset.fileName || `upload-${Date.now()}.${ext}`;
  if (Platform.OS === 'web') {
    const blob = await (await fetch(asset.uri)).blob();
    return new File([blob], name, { type });
  }
  return { uri: asset.uri, name, type, size: asset.fileSize };
}

/** Save text (CSV, XML, JSON) to a file and open the share sheet. */
export async function saveAndShareText(text, filename, mimeType = 'text/plain') {
  if (Platform.OS === 'web') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mimeType }));
    a.download = filename;
    a.click();
    return;
  }
  const target = `${LegacyFS.cacheDirectory}${Date.now()}-${filename.replace(/[^\w.\- ]/g, '_')}`;
  await LegacyFS.writeAsStringAsync(target, String(text ?? ''));
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(target, { mimeType, dialogTitle: filename });
  return target;
}
