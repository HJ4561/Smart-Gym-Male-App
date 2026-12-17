// src/hooks/useApi.js — load data for a screen, refresh when the screen comes back into view,
// on pull-to-refresh, on an interval, or when an app event says it changed.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { on } from '../lib/events';
import { toastError } from '../ui/feedback';

const FOCUS_GAP = 5000;

export function useApi(fetcher, deps = [], { immediate = true, showError = true, initialData = null, poll = 0, refreshOn = [] } = {}) {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(immediate);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const last = useRef(0);
  const has = useRef(initialData != null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const run = useCallback(async (mode = 'load') => {
    last.current = Date.now();
    if (mode === 'load') { setLoading(true); setError(null); }
    if (mode === 'pull') setRefreshing(true);
    try {
      const result = await fetcher();
      if (!alive.current) return result;
      setData(result);
      has.current = result != null;
      setError(null);
      return result;
    } catch (e) {
      if (mode === 'quiet') return null;
      if (showError && e?.response?.status !== 404) toastError(e);
      if (alive.current) setError(e);
      return null;
    } finally {
      if (alive.current) {
        if (mode === 'load') setLoading(false);
        if (mode === 'pull') setRefreshing(false);
      }
    }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (immediate) run('load'); }, [run, immediate]);

  useFocusEffect(useCallback(() => {
    if (immediate && has.current && Date.now() - last.current > FOCUS_GAP) run('quiet');
  }, [run, immediate]));

  const events = refreshOn.join('|');
  useEffect(() => {
    if (!immediate) return undefined;
    const offs = events ? events.split('|').map((e) => on(e, () => run('quiet'))) : [];
    const id = poll > 0 ? setInterval(() => run('quiet'), poll) : null;
    return () => { offs.forEach((off) => off()); if (id) clearInterval(id); };
  }, [run, immediate, poll, events]);

  const refetch = useCallback(() => run(has.current ? 'quiet' : 'load'), [run]);
  const pull = useCallback(() => run('pull'), [run]);
  return { data, loading, refreshing, error, refetch, pull, setData };
}

/** DRF pages ({results, next, count}) or a plain array; loads more at the end of the list. */
export function usePaged(fetchPage, deps = [], { pageSize } = {}) {
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [extra, setExtra] = useState(null);
  const seq = useRef(0);

  const load = useCallback(async (p = 1, mode = 'load') => {
    const my = ++seq.current;
    if (mode === 'load') setLoading(true);
    if (mode === 'pull') setRefreshing(true);
    if (mode === 'more') setLoadingMore(true);
    try {
      const data = await fetchPage({ page: p, ...(pageSize ? { page_size: pageSize } : {}) });
      if (my !== seq.current) return;
      const list = Array.isArray(data) ? data : data?.results || [];
      setRows((prev) => (p === 1 ? list : [...prev, ...list]));
      setCount(Array.isArray(data) ? list.length : data?.count ?? list.length);
      setHasMore(!Array.isArray(data) && !!data?.next);
      setExtra(Array.isArray(data) ? null : data);
      setPage(p);
    } catch (e) {
      if (my === seq.current && mode !== 'quiet') toastError(e);
    } finally {
      if (my === seq.current) { setLoading(false); setRefreshing(false); setLoadingMore(false); }
    }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(1, 'load'); }, [load]);
  const last = useRef(Date.now());
  useFocusEffect(useCallback(() => {
    if (Date.now() - last.current > FOCUS_GAP) load(1, 'quiet');
    last.current = Date.now();
  }, [load]));

  return {
    rows, setRows, count, loading, refreshing, loadingMore, extra,
    refresh: () => load(1, 'pull'),
    reload: () => load(1, 'quiet'),
    more: () => { if (hasMore && !loadingMore && !loading) load(page + 1, 'more'); },
  };
}

/** Run an action with a busy flag; shows the error as a toast. */
export function useAction() {
  const [busy, setBusy] = useState(null);
  const run = useCallback(async (key, fn, { success, onError } = {}) => {
    setBusy(key);
    try {
      const r = await fn();
      if (success) { const { toast } = await import('../ui/feedback'); toast.success(success); }
      return r ?? true;
    } catch (e) {
      if (onError) onError(e); else toastError(e);
      return false;
    } finally {
      setBusy(null);
    }
  }, []);
  return [run, busy];
}

export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const id = setTimeout(() => setV(value), ms); return () => clearTimeout(id); }, [value, ms]);
  return v;
}
