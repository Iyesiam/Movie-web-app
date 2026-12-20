"use client";

import { useEffect, useRef, useState } from "react";
import { bestFit, settled, speechSeries, trustworthy } from "@/lib/autoSync";
import type { Fit, Frame } from "@/lib/autoSync";
import type { PlayerClock } from "@/lib/usePlayerClock";
import { hearNow, useListenState } from "@/lib/tabListener";
import type { Subtitles } from "./useSubtitles";

/** How often the sound is measured, and the timing checked. */
const SAMPLE_MS = 50;
const CHECK_MS = 15_000;
/** Listening needed before the first check, and before other files are tried. */
const FIRST_CHECK = 60;
const TRY_OTHERS_AFTER = 240;
/** At most this much of the video is kept (newest), about ten minutes. */
const MAX_FRAMES = 12_000;

export type AutoSyncStatus = {
  listening: ReturnType<typeof useListenState>;
  /** seconds of the video heard so far */
  heard: number;
  /** the latest check */
  fit: Fit | null;
  /** when MovieNest last moved the subtitles itself */
  moved: { by: number; at: number } | null;
  /** the latest check agreed with the timing in use */
  inTime: boolean;
};

/**
 * Times MovieNest's subtitles to the voices: while the tab is being listened to
 * and the video plays, notes how talky each moment is; every 15 seconds slides
 * the file along that, and moves the subtitles once two clear checks agree. If
 * the file doesn't fit after four minutes, the next files are tried on what was
 * heard (and the best one used), unless a file was chosen by hand.
 */
export function useAutoSync(subs: Subtitles, clock: PlayerClock, playKey: string): AutoSyncStatus {
  const listening = useListenState();
  const frames = useRef<Frame[]>([]);
  const previous = useRef<Fit | null>(null);
  const tried = useRef(new Set<string>());
  const [status, setStatus] = useState<Omit<AutoSyncStatus, "listening">>({ heard: 0, fit: null, moved: null, inTime: false });

  // what the checks read without restarting the timers
  const live = useRef(subs);
  live.current = subs;
  const active = subs.on && subs.auto && Boolean(subs.rawCues);

  // a new episode or player: start over (a skip keeps the video's own seconds, so it doesn't)
  useEffect(() => {
    frames.current = [];
    previous.current = null;
    tried.current = new Set();
    setStatus({ heard: 0, fit: null, moved: null, inTime: false });
  }, [playKey]);

  // another file: its own checks (what was heard stays)
  useEffect(() => {
    previous.current = null;
  }, [subs.fileId, subs.local]);

  useEffect(() => {
    if (!active || listening !== "on") return;
    const t = setInterval(() => {
      if (!clock.playing()) return;
      const at = clock.now();
      const sound = hearNow();
      if (at === null || !sound) return;
      frames.current.push({ t: at, ...sound });
      if (frames.current.length > MAX_FRAMES) frames.current.splice(0, frames.current.length - MAX_FRAMES);
    }, SAMPLE_MS);
    return () => clearInterval(t);
  }, [active, listening, clock]);

  useEffect(() => {
    if (!active || listening !== "on") return;
    let busy = false;
    const check = async () => {
      const s = live.current;
      if (busy || !s.rawCues) return;
      const series = speechSeries(frames.current);
      let heard = 0;
      for (const h of series.heard) heard += h;
      heard = Math.round(heard * 0.1);
      if (heard < FIRST_CHECK) {
        setStatus((v) => ({ ...v, heard }));
        return;
      }
      busy = true;
      try {
        const fit = bestFit(series, s.rawCues);
        const fitScore = fit?.score ?? -1;
        // the file doesn't fit: try the next ones on what was heard
        if (heard >= TRY_OTHERS_AFTER && !trustworthy(fit) && !s.pickedByHand && !s.local) {
          for (const other of s.alternatives) {
            if (tried.current.has(other)) continue;
            tried.current.add(other);
            const cues = await s.cuesOf(other).catch(() => null);
            const otherFit = cues ? bestFit(series, cues) : null;
            if (trustworthy(otherFit) && otherFit.score > fitScore) {
              s.chooseFile(other);
              // it counts as the first of the two agreeing checks for that file
              setTimeout(() => (previous.current = otherFit), 0);
              setStatus((v) => ({ ...v, heard, fit: otherFit, inTime: false }));
              return;
            }
          }
        }
        const agreed = settled(previous.current, fit);
        previous.current = fit;
        const inTime = agreed && Math.abs(fit.offset - s.offset) <= 0.3 && fit.scale === s.scale;
        if (agreed && !inTime && !s.byHand) {
          s.applyTiming(fit.offset, fit.scale);
          setStatus({ heard, fit, moved: { by: Math.round((fit.offset - s.offset) * 10) / 10, at: Date.now() }, inTime: true });
          return;
        }
        setStatus((v) => ({ ...v, heard, fit, inTime }));
      } finally {
        busy = false;
      }
    };
    const t = setInterval(check, CHECK_MS);
    return () => clearInterval(t);
  }, [active, listening]);

  return { listening, ...status };
}
