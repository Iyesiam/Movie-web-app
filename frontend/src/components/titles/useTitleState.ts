"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Kind, TitleState } from "@/lib/types";

/** Whether a title is on My list and where you are in it. */
export function useTitleState(kind: Kind, id: number) {
  const [state, setState] = useState<TitleState>({ inList: false, progress: null });
  useEffect(() => {
    api<TitleState>(`/library/title/${kind}/${id}`)
      .then(setState)
      .catch(() => undefined);
  }, [kind, id]);
  return { ...state, setInList: (inList: boolean) => setState((s) => ({ ...s, inList })) };
}
