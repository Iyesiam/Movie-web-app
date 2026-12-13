"use client";

import { useCallback, useEffect, useRef } from "react";
import { isPlayerOrigin, readPlayerMessage } from "./player";

// Where the player is, from the times it posts to the page (a few a second).
// Between two of them the clock runs on by itself while playing, but never more
// than MAX_AHEAD past the last one: a stalled or buffering video stops it.

const MAX_AHEAD = 1.5;

export type PlayerClock = {
  /** The player's second now, or null before it said anything. */
  now: () => number | null;
  /** Whether it is playing (as far as its messages say). */
  playing: () => boolean;
};

export function usePlayerClock(resetKey: string): PlayerClock {
  const state = useRef({ time: null as number | null, at: 0, playing: false });

  // a new player (episode, source, skip) starts from nothing
  useEffect(() => {
    state.current = { time: null, at: 0, playing: false };
  }, [resetKey]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (!isPlayerOrigin(e.origin)) return;
      const m = readPlayerMessage(e.data);
      if (!m) return;
      const s = state.current;
      if (m.event === "pause" || m.event === "ended") s.playing = false;
      else if (m.event === "play" || m.event === "playing") s.playing = true;
      // time moving on (or heard for the first time) means it plays
      else if (m.event === "timeupdate" && m.time !== null && m.time !== s.time) s.playing = true;
      if (m.time !== null) {
        s.time = m.time;
        s.at = performance.now();
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const now = useCallback(() => {
    const s = state.current;
    if (s.time === null) return null;
    if (!s.playing) return s.time;
    return s.time + Math.min((performance.now() - s.at) / 1000, MAX_AHEAD);
  }, []);
  const playing = useCallback(() => state.current.playing, []);
  return { now, playing };
}
