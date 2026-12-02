"use client";

import { useCallback, useEffect, useState } from "react";

// "Auto-play next episode": on unless switched off, remembered in this browser.
const KEY = "movienest:auto-next";

export function useAutoNext(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(true);
  useEffect(() => {
    try {
      if (localStorage.getItem(KEY) === "off") setOn(false);
    } catch {
      // storage blocked: stays on
    }
  }, []);
  const set = useCallback((next: boolean) => {
    setOn(next);
    try {
      localStorage.setItem(KEY, next ? "on" : "off");
    } catch {
      // not remembered, still applies now
    }
  }, []);
  return [on, set];
}
