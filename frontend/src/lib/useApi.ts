"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "./api";

/**
 * Loads `path` from the API and keeps { data, error, loading } for the page.
 * A null path waits (for something the address still needs). `reload` asks again.
 */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ data: T | null; error: string | null; status: number | null; loading: boolean }>({
    data: null,
    error: null,
    status: null,
    loading: Boolean(path),
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!path) return;
    let live = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    api<T>(path)
      .then((data) => live && setState({ data, error: null, status: 200, loading: false }))
      .catch((err) => live && setState({ data: null, error: errorMessage(err), status: (err as { status?: number }).status ?? null, loading: false }));
    return () => {
      live = false;
    };
  }, [path, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, reload, setData: (data: T) => setState((s) => ({ ...s, data })) };
}
