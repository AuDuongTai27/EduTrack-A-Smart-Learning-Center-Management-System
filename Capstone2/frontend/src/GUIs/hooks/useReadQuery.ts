import { useCallback, useEffect, useRef, useState, type SetStateAction } from 'react';

/** Local read state. Failed retries retain their error until a confirmed success. */
export function useReadQuery<T>(read: () => Promise<T>, scope = '', enabled = true) {
  const reader = useRef(read); reader.current = read;
  const mounted = useRef(false);
  const generation = useRef(0);
  const pending = useRef<Promise<void> | null>(null);
  const [state, setState] = useState<{ scope: string; data: T | null; error: string | null; loading: boolean }>({ scope, data: null, error: null, loading: enabled });
  const reload = useCallback(() => {
    if (pending.current) return pending.current;
    const request = ++generation.current;
    setState(previous => ({ ...previous, loading: true }));
    const task = (async () => {
      try {
        const data = await reader.current();
        if (mounted.current && request === generation.current) setState({ scope, data, error: null, loading: false });
      } catch (error) {
        const status = error && typeof error === 'object' && 'status' in error ? Number(error.status) : undefined;
        const detail = error instanceof Error ? error.message : 'Unable to load this information.';
        const evidence = status && Number.isInteger(status) && status >= 100 && status <= 599 ? detail + ' (HTTP ' + status + ')' : detail;
        if (mounted.current && request === generation.current) setState(previous => ({ ...previous, scope, error: evidence, loading: false }));
      } finally { if (request === generation.current) pending.current = null; }
    })();
    pending.current = task; return task;
  }, [scope]);
  useEffect(() => {
    mounted.current = true;
    setState({ scope, data: null, error: null, loading: enabled });
    if (enabled) void reload();
    return () => { mounted.current = false; generation.current++; pending.current = null; };
  }, [scope, enabled, reload]);
  const setData = useCallback((next: SetStateAction<T | null>) => setState(previous => ({ ...previous,
    data: typeof next === 'function' ? (next as (data: T | null) => T | null)(previous.data) : next, error: null })), []);
  return { ...(state.scope === scope ? state : { data: null, error: null, loading: enabled }), reload, setData };
}

/** Target an existing section's read without replacing its established state shape. */
export function useReadRecovery(scope: string) {
  const currentScope = useRef(scope); currentScope.current = scope;
  const mounted = useRef(false);
  const pending = useRef(new Map<string, Promise<void>>());
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  return useCallback(<T,>(key: string, read: () => Promise<T>, success: (value: T) => void, failure: (error: unknown) => void) => {
    const owner = currentScope.current, id = `${owner}:${key}`;
    const existing = pending.current.get(id); if (existing) return existing;
    const active = () => mounted.current && currentScope.current === owner;
    const task = (async () => {
      try { const value = await read(); if (active()) success(value); }
      catch (error) { if (active()) failure(error); }
      finally { pending.current.delete(id); }
    })();
    pending.current.set(id, task); return task;
  }, []);
}
