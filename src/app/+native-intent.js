// Links that open the app from outside (the password-reset email). Staff get
// /admin/reset-password?… — same screen, so send both to /reset-password.
export function redirectSystemPath({ path }) {
  try {
    const url = new URL(path, 'https://gym-member-and-admin.vercel.app');
    if (url.pathname === '/admin/reset-password' || url.pathname === '/admin/reset-password/') {
      return `/reset-password${url.search}`;
    }
    return path;
  } catch {
    return path;
  }
}
