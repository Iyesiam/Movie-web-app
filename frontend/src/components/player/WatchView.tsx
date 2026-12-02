"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Play,
  RotateCcw,
  ShieldAlert,
  X,
  WifiOff,
} from "lucide-react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { accentHex } from "@/lib/appearance";
import { useAutoNext } from "@/lib/autoNext";
import {
  PLAYER_ALLOW,
  PLAYER_ORIGIN,
  animePlayer,
  moviePlayer,
  playerEnded,
  playerReachable,
  seriesPlayer,
} from "@/lib/player";
import { savedFields, titleHref } from "@/lib/titles";
import type {
  AnimeDetails,
  Kind,
  MovieDetails,
  Season,
  SeriesDetails,
} from "@/lib/types";
import { useTheme } from "@/components/theme/ThemeProvider";
import { Button, ButtonLink } from "@/components/ui/Button";
import { IconCircle } from "@/components/ui/IconCircle";
import { PlayerSkeleton } from "@/components/ui/Skeleton";
import { Toggle } from "@/components/ui/Toggle";
import { LoadError } from "@/components/ui/States";
import { homeReleaseWords } from "@/components/titles/HomeRelease";

type Details = MovieDetails | SeriesDetails | AnimeDetails;
type Step = { href: string; label: string } | null;

/** Seconds between an episode ending and the next one starting. */
const NEXT_IN = 10;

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
  const check = useCallback(async () => {
    setChecking(true);
    setReachable(await playerReachable());
    setChecking(false);
  }, []);
  useEffect(() => {
    check();
  }, [check]);

  const color = accentHex(accent);
  const src = useMemo(() => {
    if (kind === "movie") return moviePlayer(id, color);
    if (kind === "tv")
      return seriesPlayer(id, season!, episode!, color, autoNext);
    return animePlayer(id, episode!, color, autoNext);
  }, [kind, id, season, episode, color, autoNext]);

  const d = details.data;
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

  // Auto-play next: when the player says the episode ended, count down, then go on
  const [countdown, setCountdown] = useState<number | null>(null);
  const dismissed = useRef<string | null>(null);
  useEffect(() => {
    setCountdown(null);
  }, [src]);
  useEffect(() => {
    if (!autoNext || !next) return;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== PLAYER_ORIGIN || !playerEnded(e.data)) return;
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

      <div className="relative animate-rise overflow-hidden rounded-card bg-night shadow-pop">
        {countdown !== null && next && (
          <UpNext
            label={next.label}
            seconds={countdown}
            onPlay={() => router.push(next.href)}
            onCancel={cancelNext}
          />
        )}
        <div className="aspect-video w-full">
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
          ) : (
            <iframe
              // a new frame for each episode
              key={src}
              src={src}
              title={`${d.title} player`}
              allow={PLAYER_ALLOW}
              allowFullScreen
              referrerPolicy="origin"
              className="size-full"
            />
          )}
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
        {(prev || next) && (
          <div className="flex shrink-0 gap-2">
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
        )}
      </div>

      {kind !== "movie" && (
        <div className="rounded-card bg-surface px-5 py-4 shadow-card">
          <Toggle
            checked={autoNext}
            onChange={(on) => {
              setAutoNext(on);
              if (!on) setCountdown(null);
            }}
            label="Auto-play next episode"
            description={`When an episode ends, the next one starts after ${NEXT_IN} seconds.`}
          />
        </div>
      )}

      {/* vidy.st refuses to run in a sandbox, so pop-ups can't be blocked from here */}
      {!heldBack && (
        <div className="flex items-start gap-3 rounded-card bg-surface p-5 shadow-card">
          <IconCircle icon={ShieldAlert} size="lg" tone="warning" />
          <p className="text-sm leading-relaxed text-muted">
            <span className="font-semibold text-ink">
              The player shows ads.
            </span>{" "}
            A first click on the video may open an ad tab: close it and click
            again. Never install or download anything it offers.
          </p>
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
