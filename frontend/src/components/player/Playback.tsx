"use client";

import { useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  AudioLines,
  Captions,
  ChevronsLeft,
  ChevronsRight,
  Ear,
  FileText,
  Languages,
  MonitorPlay,
  RotateCcw,
  Server,
  SkipForward,
  Upload,
  X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { PlayerClock } from "@/lib/usePlayerClock";
import type { AnimeAudio, Source } from "@/lib/player";
import { SOURCES } from "@/lib/player";
import { cueAt, nextCue, offsetWords, SUBTITLE_LANGUAGES } from "@/lib/subtitles";
import type { Cue } from "@/lib/subtitles";
import type { Kind } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { IconCircle } from "@/components/ui/IconCircle";
import { SearchSelect } from "@/components/ui/SearchSelect";
import { Bone } from "@/components/ui/Skeleton";
import { Toggle } from "@/components/ui/Toggle";
import type { Subtitles } from "./useSubtitles";

/** "1:33" / "1:02:05" */
export function clockWords(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${rest}` : `${m}:${rest}`;
}

/** The player's second, read a few times a second (for what only changes by the second). */
export function usePlayerSecond(clock: PlayerClock, every = 250): number | null {
  const [time, setTime] = useState<number | null>(null);
  useEffect(() => {
    const t = setInterval(() => setTime(clock.now()), every);
    return () => clearInterval(t);
  }, [clock, every]);
  return time;
}

/** The subtitles over the video: what the clock (moved by the offset) says is being said. */
export function SubtitleLayer({ cues, offset, clock }: { cues: Cue[]; offset: number; clock: PlayerClock }) {
  const [lines, setLines] = useState<string[] | null>(null);
  useEffect(() => {
    let frame = 0;
    let shown: Cue | null | undefined;
    const draw = () => {
      const t = clock.now();
      const cue = t === null ? null : cueAt(cues, t - offset);
      if (cue !== shown) {
        shown = cue;
        setLines(cue?.lines ?? null);
      }
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [cues, offset, clock]);

  if (!lines) return null;
  return (
    <div aria-live="off" className="pointer-events-none absolute inset-x-0 bottom-[12%] z-10 flex justify-center px-[6%]">
      <p
        className="rounded-lg bg-black/72 px-[0.6em] py-[0.25em] text-center leading-snug font-medium text-white"
        // sized by the player's width, in the page or full screen
        style={{ fontSize: "clamp(13px, 2.3cqw, 44px)" }}
      >
        {lines.map((line, i) => (
          <span key={i} className="block">
            {line}
          </span>
        ))}
      </p>
    </div>
  );
}

/** Over the player's corner while an intro, recap or the credits play. */
export function SkipButton({ label, icon = SkipForward, onClick }: { label: string; icon?: LucideIcon; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="absolute right-3 bottom-[18%] z-20 inline-flex h-11 animate-pop items-center gap-2 rounded-full bg-black/75 pr-5 pl-1.5 text-sm font-semibold text-white shadow-pop backdrop-blur-md transition-[background-color,transform] hover:bg-black/90 active:scale-[0.97]"
    >
      <IconCircle icon={icon} size="md" tone="inherit" />
      {label}
    </button>
  );
}

/** Which site plays it, and for anime whether it's the Japanese voices or the English dub. */
export function SourceCard({
  kind,
  source,
  onSource,
  audio,
  onAudio,
  vidlinkPlays,
}: {
  kind: Kind;
  source: Source;
  onSource: (s: Source) => void;
  audio: AnimeAudio;
  onAudio: (a: AnimeAudio) => void;
  /** false: VidLink can't play this anime (no MyAnimeList id) */
  vidlinkPlays: boolean;
}) {
  return (
    <section className="space-y-4 rounded-card bg-surface px-5 py-4 shadow-card">
      <div>
        <p className="mb-2 text-sm font-medium text-ink">Player</p>
        <div className="flex flex-wrap gap-2">
          <Chip icon={MonitorPlay} active={source === "vidy"} onClick={() => onSource("vidy")}>
            {SOURCES.vidy.label}
          </Chip>
          {vidlinkPlays && (
            <Chip icon={Server} active={source === "vidlink"} onClick={() => onSource("vidlink")}>
              {SOURCES.vidlink.label}
            </Chip>
          )}
        </div>
      </div>
      {kind === "anime" && vidlinkPlays && (
        <div>
          <p className="mb-2 text-sm font-medium text-ink">Voices</p>
          <div className="flex flex-wrap gap-2">
            <Chip icon={Captions} active={source === "vidy" || audio === "sub"} onClick={() => onAudio("sub")}>
              Japanese, subtitled
            </Chip>
            <Chip icon={AudioLines} active={source === "vidlink" && audio === "dub"} onClick={() => onAudio("dub")}>
              English dub
            </Chip>
          </div>
        </div>
      )}
      <p className="text-xs leading-relaxed text-muted">
        {kind === "anime"
          ? "The English dub plays on VidLink; when an episode has no dub yet, it plays subtitled. "
          : "Other languages, when a stream has them, are in the player's own Audio menu (the gear). "}
        If a stream won&rsquo;t load, or its sound and picture drift apart, try the other player or another server in the player&rsquo;s Servers menu.
      </p>
    </section>
  );
}

/** MovieNest's subtitles: on or off, which file, and the timing. */
export function SubtitlesCard({ subs, kind, clock }: { subs: Subtitles; kind: Kind; clock: PlayerClock }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const time = usePlayerSecond(clock);
  const upcoming = subs.cues && time !== null ? nextCue(subs.cues, time - subs.offset) : null;
  const noSearch = kind === "anime";

  const pickFile = async (file: File | undefined) => {
    setFileError(null);
    if (!file) return;
    if (!/\.(srt|vtt)$/i.test(file.name)) return setFileError("Choose an .srt or .vtt file.");
    if (file.size > 3 * 1024 * 1024) return setFileError("That file is too large for subtitles.");
    if (!(await subs.loadLocal(file))) setFileError("That file has no subtitles MovieNest can read.");
  };

  return (
    <section className="space-y-4 rounded-card bg-surface px-5 py-4 shadow-card">
      <Toggle
        checked={subs.on}
        onChange={subs.setOn}
        label="MovieNest subtitles"
        description="Drawn over the video, so you can move them to match the voices. Turn the player's own subtitles off while these are on."
      />
      {subs.on && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {!noSearch && (
              <>
                <SearchSelect
                  pill
                  icon={Languages}
                  label="Subtitle language"
                  value={subs.lang}
                  onChange={subs.setLang}
                  options={SUBTITLE_LANGUAGES.map((l) => ({ value: l.value, label: l.label }))}
                />
                {subs.files.length > 0 && !subs.local && (
                  <SearchSelect
                    pill
                    icon={FileText}
                    label="Subtitle file"
                    value={subs.fileId}
                    onChange={subs.chooseFile}
                    className="max-w-full sm:max-w-md"
                    options={subs.files.map((f) => ({
                      value: f.id,
                      label: f.name,
                      detail: `${f.downloads.toLocaleString()} downloads${f.hearingImpaired ? " · for the hard of hearing" : ""}`,
                    }))}
                  />
                )}
              </>
            )}
            {subs.local ? (
              <Button icon={X} variant="secondary" onClick={subs.clearLocal}>
                {noSearch ? "Remove" : "Back to OpenSubtitles"} · {subs.local.name}
              </Button>
            ) : (
              <Button icon={Upload} variant="secondary" onClick={() => fileInput.current?.click()}>
                File from this computer
              </Button>
            )}
            <input
              ref={fileInput}
              type="file"
              accept=".srt,.vtt"
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => {
                pickFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>

          <SubtitleStatus subs={subs} noSearch={noSearch} fileError={fileError} />

          {subs.cues && (
            <div className="space-y-3 rounded-panel bg-subtle p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-sm font-medium text-ink">Timing</span>
                <Button icon={ChevronsLeft} variant="secondary" onClick={() => subs.setOffset(subs.offset - 0.5)}>
                  Earlier
                </Button>
                <span className="min-w-36 text-center text-sm font-semibold text-ink tabular-nums" aria-live="polite">
                  {offsetWords(subs.offset)}
                </span>
                <Button icon={ChevronsRight} variant="secondary" onClick={() => subs.setOffset(subs.offset + 0.5)}>
                  Later
                </Button>
                {subs.offset !== 0 && (
                  <Button icon={RotateCcw} variant="ghost" onClick={() => subs.setOffset(0)}>
                    Reset
                  </Button>
                )}
              </div>
              <p className="text-xs leading-relaxed text-muted">
                Words before the voice: <span className="font-medium text-ink-2">Later</span>. Words after it: <span className="font-medium text-ink-2">Earlier</span>. Each press moves them half a second; the timing is kept for this title.
              </p>
              <div className="flex flex-col gap-3 border-t border-line pt-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="min-w-0 text-sm text-ink-2">
                  {time === null ? (
                    "Start the video to line the subtitles up with a sentence."
                  ) : upcoming ? (
                    <>
                      <span className="text-muted">Next line: </span>
                      <span className="font-medium text-ink">&ldquo;{upcoming.lines.join(" ")}&rdquo;</span>
                    </>
                  ) : (
                    "No more lines in this file."
                  )}
                </p>
                <Button
                  icon={Ear}
                  disabled={time === null || !upcoming}
                  // the next line starts right now: everything moves by the same amount
                  onClick={() => {
                    const now = clock.now();
                    if (now !== null && upcoming) subs.setOffset(now - upcoming.start);
                  }}
                >
                  I hear it now
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function SubtitleStatus({ subs, noSearch, fileError }: { subs: Subtitles; noSearch: boolean; fileError: string | null }) {
  const language = SUBTITLE_LANGUAGES.find((l) => l.value === subs.lang)?.label ?? subs.lang;
  let words: string | null = null;
  let tone: "muted" | "warning" = "muted";
  if (fileError) [words, tone] = [fileError, "warning"];
  else if (subs.local) words = `${subs.local.cues.length.toLocaleString()} lines from ${subs.local.name}.`;
  else if (noSearch) words = "Anime subtitles aren't on OpenSubtitles under a number MovieNest knows: load an .srt or .vtt file from this computer.";
  else if (subs.loading) return <Bone className="h-4 w-56" />;
  else if (subs.error) [words, tone] = [subs.error, "warning"];
  else if (subs.files.length === 0) words = `No ${language} subtitles found for this. Try another language, or a file from this computer.`;
  if (!words) return null;
  return <p className={cn("text-sm", tone === "warning" ? "text-warning" : "text-muted")}>{words}</p>;
}
