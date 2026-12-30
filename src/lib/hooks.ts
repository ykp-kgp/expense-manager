import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useDb } from './db-context';
import { systemUsesHour12 } from './format';

/** Runs `load` once the DB is ready, after every data change, and on screen focus. */
function useReloadOnFocus(load: () => Promise<void>) {
  const { ready, version } = useDb();

  useEffect(() => {
    if (ready) load();
  }, [ready, version, load]);

  useFocusEffect(
    useCallback(() => {
      if (ready) load();
    }, [ready, load])
  );
}

/** `useReloadOnFocus` plus the loading and error states a screen needs to show. */
export function useLoadState(load: () => Promise<void>) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const reload = useCallback(async () => {
    try {
      await load();
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, [load]);

  useReloadOnFocus(reload);

  const retry = useCallback(() => {
    setStatus('loading');
    void reload();
  }, [reload]);

  return { status, reload, retry };
}

/**
 * Whether times should show in 12-hour form. Re-checked on foreground so
 * toggling the system clock format is reflected without reopening the app.
 */
export function useHour12(): boolean {
  const [hour12, setHour12] = useState(systemUsesHour12);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setHour12(systemUsesHour12());
    });
    return () => sub.remove();
  }, []);
  return hour12;
}
