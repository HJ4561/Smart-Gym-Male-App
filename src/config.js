// src/config.js — where the app talks to. This is the MALE gym app: every request says so
// (X-Gym-Side: male), so the backend always answers with the male gym's data.
import Constants from 'expo-constants';

const extra = Constants.expoConfig?.extra || {};
export const API_URL = process.env.EXPO_PUBLIC_API_URL || extra.apiUrl || 'https://gym-backend-xi-seven.vercel.app/api';
export const PUBLIC_SITE = process.env.EXPO_PUBLIC_SITE_URL || extra.publicSite || 'https://smart-gym-three.vercel.app';
export const PORTAL_SITE = process.env.EXPO_PUBLIC_PORTAL_URL || extra.portalSite || 'https://gym-member-and-admin.vercel.app';
export const GYM_SIDE = 'male';
export const GYM_TZ = 'Asia/Riyadh';
