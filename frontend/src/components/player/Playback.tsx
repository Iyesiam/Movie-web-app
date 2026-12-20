"use client";

import { useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  AudioLines,
  Captions,
  Check,
  ExternalLink,
  Hand,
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
import { canListen, startListening } from "@/lib/tabListener";
import type { AutoSyncStatus } from "./useAutoSync";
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

/**
 * Over the player's own full screen. The page can't put anything above a full-screen frame,
 * except a popover, which the browser shows on top of it. Clicks go through to the player.
 */
export function OverFullScreen({ children }: { children: React.ReactNode }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = layer.current;
    try {
      el?.showPopover();
    } catch {
      // a browser without popovers just shows the player's full screen as before
    }
    return () => {
      try {
        el?.hidePopover();
      } catch {
        // already closed
      }
    };
  }, []);
  return (
    <div
      ref={layer}
      popover="manual"
      style={{ containerType: "inline-size" }}
      className="pointer-events-none fixed inset-0 m-0 size-full max-h-none max-w-none overflow-visible border-0 bg-transparent p-0"
    >
      {children}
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
/** Over the player while the automatic timing could start: one press lets MovieNest listen. */
export function ListenButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="absolute top-3 left-3 z-20 inline-flex h-10 animate-pop items-center gap-2 rounded-full bg-black/70 pr-4 pl-1.5 text-sm font-semibold text-white shadow-pop backdrop-blur-md transition-[background-color,transform] hover:bg-black/85 active:scale-[0.97]"
    >
      <IconCircle icon={Ear} size="md" tone="inherit" />
      Time subtitles to the voices
    </button>
  );
}

/** Where this page could listen instead (the same page at localhost, on this Mac). */
function localhostHref(): string | null {
  if (typeof window === "undefined" || window.isSecureContext) return null;
  return `http://localhost${window.location.pathname}${window.location.search}`;
}

/** What the automatic timing is doing, in words, with what can be done about it. */
function AutoSyncLine({ subs, sync }: { subs: Subtitles; sync: AutoSyncStatus }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, []);
  let icon: LucideIcon = Ear;
  let tone: "muted" | "success" | "warning" = "muted";
  let words: string;
  let action: React.ReactNode = null;
  const listen = (label: string) => (
    <Button icon={Ear} variant="secondary" onClick={() => startListening()}>
      {label}
    </Button>
  );
  if (subs.byHand) {
    icon = Hand;
    words = "You set the timing by hand for this episode, so MovieNest leaves it.";
    action = (
      <Button icon={RotateCcw} variant="secondary" onClick={subs.retime}>
        Let MovieNest time them
      </Button>
    );
  } else if (sync.listening === "unsupported" || !canListen()) {
    tone = "warning";
    const here = localhostHref();
    words = here
      ? "Listening needs a secure address: open MovieNest at localhost in Chrome on this Mac."
      : "This browser can't share a tab's sound. Use Chrome or Edge on a computer; until then, time them with the buttons below.";
    if (here)
      action = (
        <a href={here} className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface pr-4 pl-1.5 text-sm font-medium text-ink hover:bg-subtle">
          <IconCircle icon={ExternalLink} size="md" tone="subtle" />
          Open at localhost
        </a>
      );
  } else if (sync.listening === "off") {
    words = "Let MovieNest hear the voices and it times the subtitles itself. Chrome asks to share this tab once per visit: keep “Also share tab audio” on. Nothing is recorded.";
    action = listen("Listen and time them");
  } else if (sync.listening === "asking") {
    words = "Waiting for your answer in Chrome’s window…";
  } else if (sync.listening === "refused") {
    tone = "warning";
    words = "Chrome wasn’t allowed to share the tab’s sound, so the timing stays as it is.";
    action = listen("Ask again");
  } else if (sync.listening === "silent") {
    tone = "warning";
    words = "The tab was shared without its sound. Press again and keep “Also share tab audio” ticked.";
    action = listen("Ask again");
  } else if (sync.moved && now - sync.moved.at < 30_000) {
    icon = Check;
    tone = "success";
    words = `Moved ${Math.abs(sync.moved.by).toFixed(1)} s ${sync.moved.by > 0 ? "later" : "earlier"} to match the voices${subs.scale !== 1 ? ", and to this video’s film speed" : ""}.`;
  } else if (sync.inTime) {
    icon = Check;
    tone = "success";
    words = "In time with the voices. MovieNest keeps checking while it plays.";
  } else if (sync.heard < 60) {
    words = `Listening… ${sync.heard} s heard. The first check comes after a minute of the video.`;
  } else {
    words = `Listening… ${clockWords(sync.heard)} heard. Not sure yet (little talking so far); checking every 15 seconds.`;
  }
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" aria-live="polite">
      <p className={cn("flex min-w-0 items-start gap-2 text-sm", tone === "success" ? "text-success" : tone === "warning" ? "text-warning" : "text-ink-2")}>
        <IconCircle icon={icon} size="sm" tone={tone === "muted" ? "subtle" : tone} className="mt-px shrink-0" />
        <span>{words}</span>
      </p>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function SubtitlesCard({ subs, kind, clock, sync }: { subs: Subtitles; kind: Kind; clock: PlayerClock; sync: AutoSyncStatus }) {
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
            <div className="space-y-3 border-t border-line pt-4">
              <Toggle
                checked={subs.auto}
                onChange={subs.setAuto}
                label="Time them to the voices automatically"
                description="MovieNest listens to the tab while the video plays and moves the subtitles until they match."
              />
              {subs.auto && <AutoSyncLine subs={subs} sync={sync} />}
            </div>
          )}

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
