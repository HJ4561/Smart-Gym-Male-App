// Links that open the app from outside (the password-reset email). Staff get
// /admin/reset-password?… (and the female site also uses /member/reset-password) — same screen.
export function redirectSystemPath({ path }) {
  try {
    const url = new URL(path, 'https://gym-member-and-admin.vercel.app');
    if (/^\/(admin|member)\/reset-password\/?$/.test(url.pathname)) {
      return `/reset-password${url.search}`;
    }
    return path;
  } catch {
    return path;
  }
}
