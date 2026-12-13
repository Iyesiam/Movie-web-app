"use client";

import { useEffect, useMemo, useState } from "react";
import { query } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { isBoolean, isNumber, isString, useStored } from "@/lib/stored";
import { fetchSubtitleText, parseSubtitles } from "@/lib/subtitles";
import type { Cue, SubtitleSearch } from "@/lib/subtitles";
import type { Kind } from "@/lib/types";

export type LocalSubtitles = { name: string; cues: Cue[] };

/**
 * MovieNest's own subtitles for the film or episode on screen: on or off and
 * the language (for every title), the timing (per title: a show's episodes
 * usually need the same), the file (per episode), or a file from this computer.
 */
export function useSubtitles(kind: Kind, id: number, season: number | null, episode: number | null) {
  const titleKey = `${kind}-${id}`;
  const episodeKey = `${titleKey}-${season ?? ""}-${episode ?? ""}`;
  const [on, setOn] = useStored("movienest:subs:on", false, isBoolean);
  const [lang, setLang] = useStored("movienest:subs:lang", "eng", isString);
  const [offset, setOffset] = useStored(`movienest:subs:offset:${titleKey}`, 0, isNumber);
  const [chosen, setChosen] = useStored(`movienest:subs:file:${episodeKey}`, "", isString);
  const [local, setLocal] = useState<LocalSubtitles | null>(null);

  const search = useApi<SubtitleSearch>(on && kind !== "anime" ? `/playback/subtitles/${kind}/${id}${query({ season, episode, lang })}` : null);
  const files = useMemo(() => search.data?.files ?? [], [search.data]);
  // the file chosen before, else the most downloaded one not written for the hard of hearing
  const fileId = files.some((f) => f.id === chosen) ? chosen : ((files.find((f) => !f.hearingImpaired) ?? files[0])?.id ?? "");

  const [loaded, setLoaded] = useState<{ id: string; cues: Cue[] | null; error: string | null }>({ id: "", cues: null, error: null });
  useEffect(() => {
    if (!on || local || !fileId) return;
    let live = true;
    setLoaded({ id: fileId, cues: null, error: null });
    fetchSubtitleText(fileId)
      .then((text) => {
        const cues = parseSubtitles(text);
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
  const cues = local ? local.cues : fromFile.cues;

  return {
    on,
    setOn,
    lang,
    setLang,
    offset,
    setOffset: (value: number) => setOffset(Math.round(Math.max(-600, Math.min(600, value)) * 10) / 10),
    search,
    files,
    fileId,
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
