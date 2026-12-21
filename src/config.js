// src/config.js — where the app talks to. One codebase, two apps (src/variant.js): the male gym app and
// the female gym app. Every request names its gym (X-Gym-Side), so the backend only ever answers with
// that gym's data, and links (payments, machine QR, emails) point at that gym's website.
import Constants from 'expo-constants';
import { FEMALE } from './variant';

const extra = Constants.expoConfig?.extra || {};
const SITES = FEMALE
  ? { publicSite: 'https://smart-gym-female.vercel.app', portalSite: 'https://smart-gym-female.vercel.app' }   // one site: website + portals
  : { publicSite: 'https://smart-gym-three.vercel.app', portalSite: 'https://gym-member-and-admin.vercel.app' };

export const API_URL = process.env.EXPO_PUBLIC_API_URL || extra.apiUrl || 'https://gym-backend-xi-seven.vercel.app/api';
export const PUBLIC_SITE = process.env.EXPO_PUBLIC_SITE_URL || extra.publicSite || SITES.publicSite;
export const PORTAL_SITE = process.env.EXPO_PUBLIC_PORTAL_URL || extra.portalSite || SITES.portalSite;
export const GYM_SIDE = FEMALE ? 'female' : 'male';
export const GYM_TZ = 'Asia/Riyadh';
