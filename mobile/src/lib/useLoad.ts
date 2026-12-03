import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { isOffline, messageOf } from "@/api/client";

export interface Loaded<T> {
  data: T | null;
  error: string | null;
  offline: boolean;
  loading: boolean;
  refreshing: boolean;
  /** When `data` was last fetched successfully. */
  at: number | null;
  reload: () => Promise<void>;
  setData: (fn: (d: T | null) => T | null) => void;
}

/** Loads on focus, keeps the last good data when a refresh fails (offline), pull-to-refresh via reload(). */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[] = []): Loaded<T> {
  const [data, setDataState] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;
  const hasData = useRef(false);

  const run = useCallback(async (pull: boolean) => {
    if (pull) setRefreshing(true);
    try {
      const d = await loadRef.current();
      setDataState(d);
      hasData.current = true;
      setAt(Date.now());
      setError(null);
      setOffline(false);
    } catch (err) {
      setError(messageOf(err));
      setOffline(isOffline(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    hasData.current = false;
    setLoading(true);
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  useFocusEffect(
    useCallback(() => {
      run(false);
    }, [run])
  );

  return {
    data,
    error,
    offline,
    loading: loading && !hasData.current,
    refreshing,
    at,
    reload: () => run(true),
    setData: (fn) => setDataState((d) => fn(d)),
  };
}
