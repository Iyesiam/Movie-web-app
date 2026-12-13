"use client";

import { useCallback, useEffect, useState } from "react";

// A choice remembered in this browser (localStorage), as JSON, under one key.
// The key can change (another title): the value is read again for it.

function read<T>(key: string, fallback: T, valid: (v: unknown) => v is T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const value: unknown = JSON.parse(raw);
    return valid(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

export function useStored<T>(key: string, fallback: T, valid: (v: unknown) => v is T): [T, (value: T) => void] {
  const [state, setState] = useState<{ key: string; value: T }>({ key, value: fallback });
  useEffect(() => {
    setState({ key, value: read(key, fallback, valid) });
    // the fallback and the check are constants at each call site
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = useCallback(
    (value: T) => {
      setState({ key, value });
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // not remembered, still applies now
      }
    },
    [key],
  );
  // until this key's value is read, the fallback
  return [state.key === key ? state.value : fallback, set];
}

export const isBoolean = (v: unknown): v is boolean => typeof v === "boolean";
export const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export const isString = (v: unknown): v is string => typeof v === "string";
export const oneOf =
  <T extends string>(...values: T[]) =>
  (v: unknown): v is T =>
    values.includes(v as T);
