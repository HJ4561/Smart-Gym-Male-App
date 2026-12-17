// src/context/auth.js — who is signed in (useAuth()). Same flow as the portal: password, then
// 2-step code when it applies; a forced password change first; one sign-in for every role.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { unregisterPush } from '../lib/push';
import { authService } from '../services/authService';
import { on } from '../lib/events';
import { clearSession } from '../services/api';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => { try { return authService.getCurrentUser(); } catch { return null; } });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      if (authService.isAuthenticated()) {
        try {
          const me = await authService.me();
          localStorage.setItem('user', JSON.stringify(me));
          setUser(me);
        } catch (e) {
          // Offline: keep the stored account; a refused token was already cleared by the client.
          if (e?.response) setUser(null);
        }
      } else setUser(null);
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    const offs = [
      on('auth:expired', () => { clearSession(); setUser(null); }),
      on('auth:forbidden', async () => { try { const me = await authService.me(); setUser(me); } catch { setUser(null); } }),
      on('auth:password-change', () => setUser((u) => (u ? { ...u, must_change_password: true } : u))),
    ];
    return () => offs.forEach((off) => off());
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await authService.login(email, password);
    if (!data.two_factor) setUser(data.user);
    return data;
  }, []);

  const finishLogin = useCallback((data) => {
    authService.storeSession(data);
    setUser(data.user);
    return data;
  }, []);

  const logout = useCallback(async () => {
    await unregisterPush();   // this phone stops getting this account's notifications
    await authService.logout();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const me = await authService.me();
    localStorage.setItem('user', JSON.stringify(me));
    setUser(me);
    return me;
  }, []);

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, finishLogin, logout, refreshUser, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}
