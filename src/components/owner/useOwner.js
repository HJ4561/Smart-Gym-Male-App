// One owner dashboard load shared by all owner tabs: which gym is shown (both / male / female) and its
// data, kept per gym for a few minutes so switching tabs doesn't reload.
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ownerService } from '../../services/ownerService';
import { emit, on } from '../../lib/events';
import { errorMessage } from '../../utils/apiError';

const FRESH_MS = 3 * 60 * 1000;
const cache = {};              // side → { data, at }
let current = 'all';
const SIDE = 'owner:side';
const LOADED = 'owner:loaded';

export function setOwnerSide(side) { current = side; emit(SIDE, side); }

export function useOwner() {
  const [side, setSide] = useState(current);
  const [state, setState] = useState(() => ({ data: cache[current]?.data || null, loading: !cache[current], error: '' }));

  const load = useCallback(async (s = current, force = false) => {
    const hit = cache[s];
    if (hit && !force && Date.now() - hit.at < FRESH_MS) { setState({ data: hit.data, loading: false, error: '' }); return; }
    setState((x) => ({ ...x, loading: true, error: '' }));
    try {
      const data = await ownerService.dashboard(s);
      cache[s] = { data, at: Date.now() };
      emit(LOADED, s);
      if (s === current) setState({ data, loading: false, error: '' });
    } catch (e) {
      if (s === current) setState((x) => ({ ...x, loading: false, error: errorMessage(e) }));
    }
  }, []);

  useEffect(() => {
    const offSide = on(SIDE, (s) => { setSide(s); setState({ data: cache[s]?.data || null, loading: !cache[s], error: '' }); load(s); });
    const offLoaded = on(LOADED, (s) => { if (s === current && cache[s]) setState({ data: cache[s].data, loading: false, error: '' }); });
    return () => { offSide(); offLoaded(); };
  }, [load]);

  useFocusEffect(useCallback(() => { load(current); }, [load]));

  return { side, ...state, refresh: () => load(current, true) };
}
