// src/lib/events.js — tiny app-wide event bus (the website used window events).
const listeners = new Map();

export function on(name, fn) {
  if (!listeners.has(name)) listeners.set(name, new Set());
  listeners.get(name).add(fn);
  return () => listeners.get(name)?.delete(fn);
}

export function emit(name, payload) {
  listeners.get(name)?.forEach((fn) => { try { fn(payload); } catch { /* one listener's error stays its own */ } });
}
