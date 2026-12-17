// src/utils/links.js — notifications and dashboard tips carry website paths (/dashboard/profile,
// /admin/approvals?id=3…). The app's screens use the same names, so this only renames the member
// root (/dashboard → /member) and keeps the rest.
export function appPath(link) {
  if (!link) return null;
  let path = String(link).trim();
  try { if (/^https?:\/\//i.test(path)) { const u = new URL(path); path = u.pathname + u.search; } } catch { return null; }
  path = path.replace(/#.*$/, '');
  if (path === '/dashboard' || path.startsWith('/dashboard/') || path.startsWith('/dashboard?')) path = path.replace(/^\/dashboard/, '/member');
  if (/^\/(member|admin|coach|desk|shop|nutrition)(\/|\?|$)/.test(path)) return path;
  return null;
}
