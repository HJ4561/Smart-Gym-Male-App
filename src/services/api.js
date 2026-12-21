// src/services/api.js — the portal's API client, for the phone.
// Same endpoints, JWT and refresh as the website. Every request says which gym it is (male or female app)
// (X-Gym-Side) and the app's language. An expired sign-in or a forced password change is
// announced on the event bus; the root layout moves the screen.
import axios from 'axios';
import { Platform } from 'react-native';
import { lang } from '../i18n';
import { API_URL, GYM_SIDE } from '../config';
import { emit } from '../lib/events';

const api = axios.create({
  baseURL: API_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    'Accept-Language': lang,
    // Browsers are placed by their Origin; the app has none, so it names its gym. (Not sent from the
    // web preview: the browser's Origin decides the side there, and CORS doesn't list this header.)
    ...(Platform.OS !== 'web' ? { 'X-Gym-Side': GYM_SIDE } : {}),
  },
});

export function clearSession() {
  ['access_token', 'refresh_token', 'user'].forEach((k) => localStorage.removeItem(k));
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  // FormData: let the native layer set the multipart boundary.
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    if (config.headers?.set) config.headers.set('Content-Type', 'multipart/form-data');
    else config.headers['Content-Type'] = 'multipart/form-data';
  }
  return config;
});

let refreshing = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config || {};

    if (error.response?.status === 403 && error.response.data?.code === 'password_change_required') {
      emit('auth:password-change');
      return Promise.reject(error);
    }
    if (error.response?.status === 403 && (original.url || '').startsWith('/admin/')) {
      emit('auth:forbidden');
    }

    const authForm = /\/auth\/(login|password\/(forgot|reset)|2fa\/(verify|resend|setup\/.*))\/?$/.test(original.url || '');
    if (error.response?.status === 401 && !original._retry && !authForm) {
      original._retry = true;
      const refresh = localStorage.getItem('refresh_token');
      if (!refresh) {
        clearSession();
        emit('auth:expired');
        return Promise.reject(error);
      }
      try {
        refreshing = refreshing || axios.post(`${API_URL}/auth/refresh/`, { refresh }, {
          headers: Platform.OS !== 'web' ? { 'X-Gym-Side': GYM_SIDE } : {},
        }).finally(() => { setTimeout(() => { refreshing = null; }, 0); });
        const { data } = await refreshing;
        localStorage.setItem('access_token', data.access);
        if (data.refresh) localStorage.setItem('refresh_token', data.refresh);
        original.headers = { ...(original.headers || {}), Authorization: `Bearer ${data.access}` };
        return api(original);
      } catch (refreshError) {
        clearSession();
        emit('auth:expired');
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  },
);

export default api;
