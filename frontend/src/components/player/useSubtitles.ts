"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { query } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { isBoolean, isNumber, isString, useStored } from "@/lib/stored";
import { fetchSubtitleText, parseSubtitles } from "@/lib/subtitles";
import type { Cue, SubtitleFile, SubtitleSearch } from "@/lib/subtitles";
import type { Kind } from "@/lib/types";
import type { Source } from "@/lib/player";
import { scaled } from "@/lib/autoSync";

export type LocalSubtitles = { name: string; cues: Cue[] };

/** Text of files already fetched this visit (trying another file for the timing doesn't fetch it twice). */
const fetched = new Map<string, Promise<Cue[]>>();
function cuesOf(fileId: string): Promise<Cue[]> {
  let p = fetched.get(fileId);
  if (!p) {
    p = fetchSubtitleText(fileId).then(parseSubtitles);
    p.catch(() => fetched.delete(fileId));
    fetched.set(fileId, p);
  }
  return p;
}

/** The file to start with: whole dialogue (not "forced"), not for the hard of hearing, most downloaded. */
export function firstChoice(files: SubtitleFile[]): string {
  const whole = files.filter((f) => !f.forced);
  return (whole.find((f) => !f.hearingImpaired) ?? whole[0] ?? files[0])?.id ?? "";
}

/**
 * MovieNest's own subtitles for the film or episode on screen: on or off, the
 * language and automatic timing (for every title), the timing (per title and
 * player: a show's episodes usually need the same), the file (per episode), or
 * a file from this computer.
 */
export function useSubtitles(kind: Kind, id: number, season: number | null, episode: number | null, source: Source) {
  const titleKey = `${kind}-${id}`;
  const episodeKey = `${titleKey}-${season ?? ""}-${episode ?? ""}`;
  // on unless turned off (a new key: the old one defaulted to off)
  const [on, setOn] = useStored("movienest:subs:enabled", true, isBoolean);
  const [auto, setAuto] = useStored("movienest:subs:auto", true, isBoolean);
  const [lang, setLang] = useStored("movienest:subs:lang", "eng", isString);
  const [offset, setOffset] = useStored(`movienest:subs:offset:${titleKey}:${source}`, 0, isNumber);
  const [chosen, setChosen] = useStored(`movienest:subs:file:${episodeKey}`, "", isString);
  // a different film speed found by the automatic timing (this episode and player only)
  const timingKey = `${episodeKey}:${source}`;
  const [speed, setSpeed] = useState<{ key: string; scale: number }>({ key: timingKey, scale: 1 });
  const scale = speed.key === timingKey ? speed.scale : 1;
  // moved by hand this episode: the automatic timing leaves it alone
  const [byHand, setByHand] = useState<string | null>(null);
  const [local, setLocal] = useState<LocalSubtitles | null>(null);

  const search = useApi<SubtitleSearch>(on && kind !== "anime" ? `/playback/subtitles/${kind}/${id}${query({ season, episode, lang })}` : null);
  const files = useMemo(() => search.data?.files ?? [], [search.data]);
  // the file chosen before, else the best first guess
  const pickedByHand = files.some((f) => f.id === chosen);
  const fileId = pickedByHand ? chosen : firstChoice(files);
  // other whole-dialogue files the automatic timing may try when the first doesn't fit
  const alternatives = useMemo(() => files.filter((f) => !f.forced && f.id !== fileId).slice(0, 2).map((f) => f.id), [files, fileId]);

  const [loaded, setLoaded] = useState<{ id: string; cues: Cue[] | null; error: string | null }>({ id: "", cues: null, error: null });
  useEffect(() => {
    if (!on || local || !fileId) return;
    let live = true;
    setLoaded({ id: fileId, cues: null, error: null });
    cuesOf(fileId)
      .then((cues) => {
        if (live) setLoaded({ id: fileId, cues, error: cues.length ? null : "That file has no subtitles MovieNest can read. Choose another one." });
      })
      .catch((err: Error) => live && setLoaded({ id: fileId, cues: null, error: err.message }));
    return () => {
      live = false;
    };
  }, [on, local, fileId]);

  // another episode: its own file
  useEffect(() => setLocal(null), [episodeKey]);

  const fromFile = loaded.id === fileId ? loaded : { id: fileId, cues: null, error: null };
  const raw = local ? local.cues : fromFile.cues;
  const cues = useMemo(() => (raw ? scaled(raw, scale) : null), [raw, scale]);
  const setOffsetRounded = useCallback((value: number) => setOffset(Math.round(Math.max(-600, Math.min(600, value)) * 10) / 10), [setOffset]);

  return {
    on,
    setOn,
    auto,
    setAuto: (value: boolean) => {
      setAuto(value);
      if (value) setByHand(null);
    },
    lang,
    setLang,
    offset,
    scale,
    /** Earlier / Later / "I hear it now": the automatic timing then leaves this episode alone. */
    setOffset: (value: number) => {
      setByHand(timingKey);
      setOffsetRounded(value);
    },
    /** Hand the timing back to MovieNest for this episode. */
    retime: () => setByHand(null),
    byHand: byHand === timingKey,
    /** What the automatic timing found. */
    applyTiming: (value: number, factor: number) => {
      setOffsetRounded(value);
      setSpeed({ key: timingKey, scale: factor });
    },
    /** The file's own times (before the speed change), for the automatic timing. */
    rawCues: on ? raw : null,
    timingKey,
    search,
    files,
    fileId,
    pickedByHand,
    alternatives,
    cuesOf,
    chooseFile: (value: string) => {
      setLocal(null);
      setChosen(value);
    },
    local,
    /** Reads an .srt or .vtt file from this computer; false when it has nothing readable. */
    async loadLocal(file: File): Promise<boolean> {
      const parsed = parseSubtitles(await file.text());
      if (parsed.length === 0) return false;
      setLocal({ name: file.name.replace(/\.(srt|vtt)$/i, ""), cues: parsed });
      return true;
    },
    clearLocal: () => setLocal(null),
    cues: on ? cues : null,
    loading: on && !local && (search.loading || (Boolean(fileId) && fromFile.cues === null && !fromFile.error)),
    error: on && !local ? (search.error ?? fromFile.error) : null,
  };
}

export type Subtitles = ReturnType<typeof useSubtitles>;
