"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  Play,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  X,
  WifiOff,
} from "lucide-react";
import { api, query } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { accentHex } from "@/lib/appearance";
import { useAutoNext } from "@/lib/autoNext";
import {
  PLAYER_ALLOW,
  isPlayerOrigin,
  playerEnded,
  playerReachable,
  playerUrl,
} from "@/lib/player";
import type { AnimeAudio, Source } from "@/lib/player";
import { isBoolean, oneOf, useStored } from "@/lib/stored";
import { usePlayerClock } from "@/lib/usePlayerClock";
import { savedFields, titleHref } from "@/lib/titles";
import type {
  AnimeDetails,
  Kind,
  MovieDetails,
  Season,
  SeriesDetails,
  SkipSegment,
  Skips,
} from "@/lib/types";
import { useTheme } from "@/components/theme/ThemeProvider";
import { Button, ButtonLink } from "@/components/ui/Button";
import { IconCircle } from "@/components/ui/IconCircle";
import { PlayerSkeleton } from "@/components/ui/Skeleton";
import { Toggle } from "@/components/ui/Toggle";
import { Bone } from "@/components/ui/Skeleton";
import { LoadError } from "@/components/ui/States";
import { homeReleaseWords } from "@/components/titles/HomeRelease";
import { startListening, canListen } from "@/lib/tabListener";
import {
  ListenButton,
  OverFullScreen,
  SkipButton,
  SourceCard,
  SubtitleLayer,
  SubtitlesCard,
  clockWords,
  usePlayerSecond,
} from "./Playback";
import { useSubtitles } from "./useSubtitles";
import { useAutoSync } from "./useAutoSync";

type Details = MovieDetails | SeriesDetails | AnimeDetails;
type Step = { href: string; label: string } | null;

/** Seconds between an episode ending and the next one starting. */
const NEXT_IN = 10;

const SKIP_LABEL: Record<SkipSegment["type"], string> = {
  intro: "Skip intro",
  recap: "Skip recap",
  credits: "Skip credits",
};
const isSource = oneOf<Source>("vidy", "vidlink");
const isAudio = oneOf<AnimeAudio>("sub", "dub");

const DETAILS_PATH: Record<Kind, (id: number) => string> = {
  movie: (id) => `/catalog/movie/${id}`,
  tv: (id) => `/catalog/tv/${id}`,
  anime: (id) => `/catalog/anime/${id}`,
};

/** The player for one movie, one series episode or one anime episode, with the way to the next one. */
export function WatchView({
  kind,
  id,
  season = null,
  episode = null,
}: {
  kind: Kind;
  id: number;
  season?: number | null;
  episode?: number | null;
}) {
  const valid =
    Number.isInteger(id) &&
    id > 0 &&
    (kind === "movie" || (Number.isInteger(episode) && episode! > 0)) &&
    (kind !== "tv" || (Number.isInteger(season) && season! >= 0));
  const details = useApi<Details>(valid ? DETAILS_PATH[kind](id) : null);
  const seasonData = useApi<Season>(
    valid && kind === "tv" ? `/catalog/tv/${id}/season/${season}` : null,
  );
  const { accent } = useTheme();
  const router = useRouter();
  const [autoNext, setAutoNext] = useAutoNext();
  const recorded = useRef<string | null>(null);
  // the player's site: reachable from this network? (null while checking: the frame shows meanwhile)
  const [reachable, setReachable] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);

  // which site plays it (remembered per title) and, for anime, the voices
  const [chosenSource, setSource] = useStored(`movienest:source:${kind}-${id}`, "vidy", isSource);
  const [audio, setAudio] = useStored(`movienest:anime-audio:${id}`, "sub", isAudio);
  const [autoSkip, setAutoSkip] = useStored("movienest:auto-skip", false, isBoolean);

  const d = details.data;
  const malId = kind === "anime" ? ((d as AnimeDetails | null)?.malId ?? null) : null;
  // VidLink finds anime by their MyAnimeList number: without one, vidy.st plays it
  const vidlinkPlays = kind !== "anime" || Boolean(malId);
  const source: Source = chosenSource === "vidlink" && !vidlinkPlays ? "vidy" : chosenSource;

  const check = useCallback(async () => {
    setChecking(true);
    setReachable(await playerReachable(source));
    setChecking(false);
  }, [source]);
  useEffect(() => {
    check();
  }, [check]);

  // A skip reloads the player at the end of the part skipped (it can't be told to jump)
  const playKey = `${kind}-${id}-${season}-${episode}-${source}-${audio}`;
  const [startAt, setStartAt] = useState<{ key: string; at: number } | null>(null);
  const start = startAt?.key === playKey ? startAt.at : null;

  const color = accentHex(accent);
  const src = useMemo(
    () =>
      playerUrl({
        source,
        kind,
        id,
        malId,
        season,
        episode,
        color,
        audio,
        // with auto-play on, an episode reached from the one before starts by itself; a skip always does
        autoplay: (kind !== "movie" && autoNext) || start !== null,
        start,
      }),
    [source, kind, id, malId, season, episode, color, audio, autoNext, start],
  );
  const clock = usePlayerClock(src ?? "");
  const second = usePlayerSecond(clock);
  const subs = useSubtitles(kind, id, season, episode, source);
  const sync = useAutoSync(subs, clock, playKey);

  // Where this episode's intro, recap and credits are
  const skips = useApi<Skips>(
    valid && kind !== "movie"
      ? `/playback/skips/${kind}/${id}${query({ season, episode })}`
      : null,
  );

  // a film still in cinemas (or not out) is not played: only camera recordings exist
  const home = kind === "movie" ? (d as MovieDetails | null)?.home : null;
  const heldBack = Boolean(home && !home.available);
  const episodeCount =
    kind === "tv"
      ? (seasonData.data?.episodes.length ?? null)
      : kind === "anime"
        ? ((d as AnimeDetails | null)?.episodes ?? null)
        : null;
  const episodeName =
    kind === "tv"
      ? seasonData.data?.episodes.find((e) => e.number === episode)?.name
      : kind === "anime"
        ? (d as AnimeDetails | null)?.episodeList.find(
            (e) => e.number === episode,
          )?.name
        : null;

  // Count the play once the title's details are in (its name and pictures go into the library)
  useEffect(() => {
    if (!d || heldBack) return;
    if (kind === "tv" && !seasonData.data && !seasonData.error) return;
    const key = `${kind}-${id}-${season}-${episode}`;
    if (recorded.current === key) return;
    recorded.current = key;
    api("/library/progress", {
      method: "POST",
      body: {
        ...savedFields(d),
        season,
        episode,
        episodeCount,
        genres: d.genres,
      },
    }).catch(() => undefined);
  }, [
    d,
    heldBack,
    kind,
    id,
    season,
    episode,
    episodeCount,
    seasonData.data,
    seasonData.error,
  ]);

  useEffect(() => {
    if (!d) return;
    document.title = `${kind === "movie" ? d.title : `${d.title} · ${kind === "tv" ? `S${season} E${episode}` : `Episode ${episode}`}`} · MovieNest`;
  }, [d, kind, season, episode]);

  // Previous and next: within the season, then across seasons (series), or 1…episodes out (anime)
  const { prev, next } = useMemo((): { prev: Step; next: Step } => {
    if (!d || kind === "movie" || !episode) return { prev: null, next: null };
    if (kind === "anime") {
      const out = (d as AnimeDetails).episodes ?? 0;
      return {
        prev:
          episode > 1
            ? {
                href: `/watch/anime/${id}/${episode - 1}`,
                label: `Episode ${episode - 1}`,
              }
            : null,
        next:
          episode < out
            ? {
                href: `/watch/anime/${id}/${episode + 1}`,
                label: `Episode ${episode + 1}`,
              }
            : null,
      };
    }
    const seasons = (d as SeriesDetails).seasons.filter((x) => x.number > 0);
    const at = seasons.findIndex((x) => x.number === season);
    const count =
      seasonData.data?.episodes.length ?? seasons[at]?.episodeCount ?? 0;
    const before = seasons[at - 1];
    const after = seasons[at + 1];
    return {
      prev:
        episode > 1
          ? {
              href: `/watch/tv/${id}/${season}/${episode - 1}`,
              label: `S${season} · E${episode - 1}`,
            }
          : before
            ? {
                href: `/watch/tv/${id}/${before.number}/${before.episodeCount}`,
                label: `S${before.number} · E${before.episodeCount}`,
              }
            : null,
      next:
        episode < count
          ? {
              href: `/watch/tv/${id}/${season}/${episode + 1}`,
              label: `S${season} · E${episode + 1}`,
            }
          : after
            ? {
                href: `/watch/tv/${id}/${after.number}/1`,
                label: `S${after.number} · E1`,
              }
            : null,
    };
  }, [d, kind, id, season, episode, seasonData.data]);

  // The part playing now that can be skipped (not in its last second)
  const segment =
    second === null
      ? null
      : (skips.data?.segments.find(
          (s) => second >= s.start && second < s.end - 1,
        ) ?? null);
  // the credits skip to the next episode; a last episode's credits just play
  const skippable = segment && (segment.type !== "credits" || next) ? segment : null;
  const skipped = useRef(new Set<string>());
  const skip = useCallback(
    (s: SkipSegment) => {
      skipped.current.add(`${playKey}-${s.type}-${s.start}`);
      if (s.type === "credits") {
        if (next) router.push(next.href);
        return;
      }
      setStartAt({ key: playKey, at: s.end });
    },
    [playKey, next, router],
  );
  // "Skip intros by themselves": once each, so a player that ignores the start time can't loop
  useEffect(() => {
    if (!autoSkip || !skippable || skippable.type === "credits") return;
    if (skipped.current.has(`${playKey}-${skippable.type}-${skippable.start}`)) return;
    skip(skippable);
  }, [autoSkip, skippable, playKey, skip]);

  // Full screen for the player with MovieNest's subtitles and Skip button on it
  const stage = useRef<HTMLDivElement>(null);
  const [fullScreen, setFullScreen] = useState(false);
  // the player's own full screen: MovieNest's subtitles and Skip button go on top of it
  const [playerFull, setPlayerFull] = useState(false);
  useEffect(() => {
    const onChange = () => {
      const el = document.fullscreenElement;
      setFullScreen(el === stage.current && stage.current !== null);
      setPlayerFull(el instanceof HTMLIFrameElement && Boolean(stage.current?.contains(el)));
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const toggleFullScreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    else stage.current?.requestFullscreen().catch(() => undefined);
  };
  // "F" turns full screen on and off, as on video sites (not while typing somewhere)
  const toggleRef = useRef(toggleFullScreen);
  toggleRef.current = toggleFullScreen;
  useEffect(() => {
    if (heldBack) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "f" && e.key !== "F") return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target && (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable)) return;
      e.preventDefault();
      toggleRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [heldBack]);
  // Chrome's "share this tab" window would drop full screen, so it is only asked for outside it
  const wantsListening = !fullScreen && subs.on && subs.auto && Boolean(subs.rawCues) && !subs.byHand && canListen() && ["off", "refused", "silent"].includes(sync.listening);

  // Auto-play next: when the player says the episode ended, count down, then go on
  const [countdown, setCountdown] = useState<number | null>(null);
  const dismissed = useRef<string | null>(null);
  useEffect(() => {
    setCountdown(null);
  }, [src]);
  useEffect(() => {
    if (!autoNext || !next) return;
    const onMessage = (e: MessageEvent) => {
      if (!isPlayerOrigin(e.origin) || !playerEnded(e.data)) return;
      if (dismissed.current === next.href) return;
      setCountdown((c) => c ?? NEXT_IN);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [autoNext, next]);
  useEffect(() => {
    if (countdown === null || !next) return;
    if (countdown <= 0) {
      router.push(next.href);
      return;
    }
    const t = setTimeout(() => setCountdown(countdown - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown, next, router]);
  const cancelNext = () => {
    dismissed.current = next?.href ?? null;
    setCountdown(null);
  };

  if (!valid || details.status === 404) notFound();
  if (details.loading || (!d && !details.error)) return <PlayerSkeleton />;
  if (details.error || !d)
    return (
      <LoadError
        message={details.error ?? "Nothing came back."}
        onRetry={details.reload}
      />
    );

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <Link
        href={titleHref({ kind, id })}
        className="inline-flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm font-medium text-muted hover:bg-subtle hover:text-ink"
      >
        <IconCircle icon={ArrowLeft} size="md" tone="surface" />
        {d.title}
      </Link>

      <div
        ref={stage}
        style={{ containerType: "inline-size" }}
        className={
          fullScreen
            ? "relative flex items-center bg-black"
            : "relative animate-rise overflow-hidden rounded-card bg-night shadow-pop"
        }
      >
        {subs.cues && src && !heldBack && reachable !== false && !playerFull && (
          <SubtitleLayer cues={subs.cues} offset={subs.offset} clock={clock} />
        )}
        {playerFull && (
          <OverFullScreen>
            {subs.cues && src && !heldBack && reachable !== false && (
              <SubtitleLayer cues={subs.cues} offset={subs.offset} clock={clock} />
            )}
            {skippable && countdown === null && !heldBack && (
              <div className="pointer-events-auto">
                <SkipButton
                  label={skippable.type === "credits" ? "Next episode" : SKIP_LABEL[skippable.type]}
                  icon={skippable.type === "credits" ? ChevronRight : SkipForward}
                  onClick={() => skip(skippable)}
                />
              </div>
            )}
          </OverFullScreen>
        )}
        {wantsListening && src && !heldBack && reachable !== false && (
          <ListenButton onClick={() => startListening()} />
        )}
        {skippable && countdown === null && !heldBack && !playerFull && (
          <SkipButton
            label={skippable.type === "credits" ? "Next episode" : SKIP_LABEL[skippable.type]}
            icon={skippable.type === "credits" ? ChevronRight : SkipForward}
            onClick={() => skip(skippable)}
          />
        )}
        {countdown !== null && next && (
          <UpNext
            label={next.label}
            seconds={countdown}
            onPlay={() => router.push(next.href)}
            onCancel={cancelNext}
          />
        )}
        <div className={fullScreen ? "size-full" : "aspect-video w-full"}>
          {heldBack && home ? (
            <HeldBack
              words={homeReleaseWords(home)}
              backHref={titleHref({ kind, id })}
            />
          ) : reachable === false ? (
            <div
              role="alert"
              className="mn-on-picture flex size-full flex-col items-center justify-center px-6 text-center"
            >
              <IconCircle icon={WifiOff} size="2xl" tone="warning" />
              <h2 className="mt-4 text-xl font-semibold tracking-tight text-white">
                The player can&rsquo;t be reached on this network
              </h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-white/70">
                Some office and school networks block streaming sites. It works
                again on your home Wi-Fi or another network.
              </p>
              <Button
                icon={RotateCcw}
                variant="glass"
                className="mt-5"
                busy={checking}
                onClick={check}
              >
                Try again
              </Button>
            </div>
          ) : src ? (
            <iframe
              // a new frame for each episode, source and skip
              key={src}
              src={src}
              title={`${d.title} player`}
              allow={PLAYER_ALLOW}
              allowFullScreen
              referrerPolicy="origin"
              className="size-full"
            />
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {d.title}
          </h1>
          {kind !== "movie" && (
            <p className="mt-1 text-[15px] text-muted">
              {kind === "tv"
                ? `Season ${season} · Episode ${episode}`
                : `Episode ${episode}`}
              {episodeName && !/^Episode \d+$/.test(episodeName)
                ? ` · ${episodeName}`
                : ""}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
            {!heldBack && (
              <Button
                icon={fullScreen ? Minimize : Maximize}
                variant="secondary"
                title="Full screen (F)"
                aria-keyshortcuts="F"
                onClick={toggleFullScreen}
              >
                Full screen
              </Button>
            )}
            {prev && (
              <ButtonLink
                href={prev.href}
                icon={ChevronLeft}
                variant="secondary"
              >
                {prev.label}
              </ButtonLink>
            )}
            {next && (
              <ButtonLink href={next.href} icon={ChevronRight}>
                Next: {next.label}
              </ButtonLink>
            )}
        </div>
      </div>

      {!heldBack && (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <SubtitlesCard subs={subs} kind={kind} clock={clock} sync={sync} />

          <div className="space-y-5">
            {kind !== "movie" && (
              <section className="space-y-4 rounded-card bg-surface px-5 py-4 shadow-card">
                <Toggle
                  checked={autoNext}
                  onChange={(on) => {
                    setAutoNext(on);
                    if (!on) setCountdown(null);
                  }}
                  label="Auto-play next episode"
                  description={`When an episode ends, the next one starts after ${NEXT_IN} seconds.`}
                />
                <Toggle
                  checked={autoSkip}
                  onChange={setAutoSkip}
                  label="Skip intros and recaps by themselves"
                  description="Otherwise a Skip button shows on the video while they play."
                />
                <SkipTimes kind={kind} skips={skips} />
              </section>
            )}

            <SourceCard
              kind={kind}
              source={source}
              onSource={setSource}
              audio={audio}
              onAudio={(a) => {
                setAudio(a);
                // only VidLink has the dub
                if (a === "dub") setSource("vidlink");
              }}
              vidlinkPlays={vidlinkPlays}
            />

            {/* the players refuse to run in a sandbox, so pop-ups can't be blocked from here */}
            <div className="flex items-start gap-3 rounded-card bg-surface p-5 shadow-card">
              <IconCircle icon={ShieldAlert} size="lg" tone="warning" />
              <p className="text-sm leading-relaxed text-muted">
                <span className="font-semibold text-ink">
                  The players show ads.
                </span>{" "}
                A first click on the video may open an ad tab: close it and click
                again. Never install or download anything they offer.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** In place of the player for a film that isn't out at home yet. */
function HeldBack({
  words,
  backHref,
}: {
  words: ReturnType<typeof homeReleaseWords>;
  backHref: string;
}) {
  return (
    <div
      role="alert"
      className="mn-on-picture flex size-full flex-col items-center justify-center px-6 text-center"
    >
      <IconCircle icon={words.icon} size="2xl" tone="warning" />
      <h2 className="mt-4 text-xl font-semibold tracking-tight text-white">
        {words.title}
      </h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-white/70">
        {words.message}
      </p>
      <ButtonLink
        href={backHref}
        icon={ArrowLeft}
        variant="glass"
        className="mt-5"
      >
        Back to the film
      </ButtonLink>
    </div>
  );
}

/** Over the player's corner once an episode has ended: the next one, counting down. */
function UpNext({
  label,
  seconds,
  onPlay,
  onCancel,
}: {
  label: string;
  seconds: number;
  onPlay: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="absolute right-3 bottom-3 z-10 w-72 max-w-[calc(100%-1.5rem)] animate-pop rounded-panel bg-black/75 p-4 text-white shadow-pop backdrop-blur-md"
    >
      <p className="text-xs font-medium text-white/70">Up next</p>
      <p className="mt-0.5 font-semibold">{label}</p>
      <p className="mt-1 text-sm text-white/75">
        Starts in <span className="tabular-nums">{seconds}</span> second
        {seconds === 1 ? "" : "s"}
      </p>
      <div className="mt-3 flex gap-2">
        <Button icon={Play} onClick={onPlay}>
          Play now
        </Button>
        <Button icon={X} variant="glass" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/** What is known about this episode's intro, recap and credits, in words. */
function SkipTimes({ kind, skips }: { kind: Kind; skips: { data: Skips | null; loading: boolean; error: string | null } }) {
  if (skips.loading) return <Bone className="h-4 w-64" />;
  const from = kind === "anime" ? "AniSkip" : "introdb.app";
  if (skips.error || skips.data?.status === "unavailable")
    return <p className="text-xs text-warning">The skip times couldn&rsquo;t be loaded right now ({from}).</p>;
  const segments = skips.data?.segments ?? [];
  if (segments.length === 0)
    return <p className="text-xs text-muted">Nobody has marked this episode&rsquo;s intro yet, so there&rsquo;s nothing to skip.</p>;
  const words = segments.map((s) =>
    s.type === "credits" ? `credits from ${clockWords(s.start)}` : `${s.type} ${clockWords(s.start)}–${clockWords(s.end)}`,
  );
  const sentence = words.join(" · ");
  return (
    <p className="text-xs text-muted">
      {sentence[0].toUpperCase() + sentence.slice(1)} <span className="text-muted/80">(times from {from})</span>
    </p>
  );
}
