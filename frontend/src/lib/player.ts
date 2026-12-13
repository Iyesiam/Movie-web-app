// The players. Two sites play the same titles; MovieNest embeds one at a time
// and can switch between them:
// - vidy.st: TMDB ids for movies and series, AniList ids for anime (subtitled only);
// - VidLink: TMDB ids for movies and series, MyAnimeList ids for anime, subtitled or dubbed.
// Neither can be told to jump to a moment once playing: a skip reloads the player
// starting at that second (vidy.st's `progress`, VidLink's `startAt`).

import type { Kind } from "./types";

export type Source = "vidy" | "vidlink";
export type AnimeAudio = "sub" | "dub";

const VIDY_URL = (process.env.NEXT_PUBLIC_PLAYER_URL || "https://www.vidy.st").replace(/\/$/, "");
const VIDLINK_URL = (process.env.NEXT_PUBLIC_VIDLINK_URL || "https://vidlink.pro").replace(/\/$/, "");

export const SOURCES: Record<Source, { label: string; url: string; origin: string }> = {
  vidy: { label: "vidy.st", url: VIDY_URL, origin: new URL(VIDY_URL).origin },
  vidlink: { label: "VidLink", url: VIDLINK_URL, origin: new URL(VIDLINK_URL).origin },
};

/** Whether a message comes from one of the players (vidy.st also answers without "www"). */
export function isPlayerOrigin(origin: string): boolean {
  return Object.values(SOURCES).some((s) => s.origin === origin || s.origin === origin.replace("://", "://www."));
}

export type PlayerRequest = {
  source: Source;
  kind: Kind;
  /** TMDB id (movies, series) or AniList id (anime) */
  id: number;
  /** MyAnimeList id: VidLink's anime go by it */
  malId?: number | null;
  season?: number | null;
  episode?: number | null;
  /** accent colour, without "#" */
  color: string;
  autoplay?: boolean;
  /** start at this second */
  start?: number | null;
  audio?: AnimeAudio;
};

/** The player's address, or null when this source can't play the title (an anime without a MyAnimeList id on VidLink). */
export function playerUrl(r: PlayerRequest): string | null {
  const start = r.start && r.start > 0 ? Math.floor(r.start) : null;
  const episodic = r.kind !== "movie";
  if (r.source === "vidy") {
    const q = new URLSearchParams({ color: r.color });
    // the player's own "next episode" button and episode list
    if (episodic) {
      q.set("nextEpisode", "true");
      q.set("episodeSelector", "true");
    }
    if (r.autoplay) q.set("autoplay", "true");
    if (start) q.set("progress", String(start));
    const path = r.kind === "movie" ? `/movie/${r.id}` : r.kind === "tv" ? `/tv/${r.id}/${r.season}/${r.episode}` : `/anime/${r.id}/${r.episode}`;
    return `${SOURCES.vidy.url}${path}?${q}`;
  }
  const q = new URLSearchParams({ primaryColor: r.color, title: "false" });
  if (episodic) q.set("nextbutton", "true");
  if (r.autoplay) q.set("autoplay", "true");
  if (start) q.set("startAt", String(start));
  if (r.kind === "anime") {
    if (!r.malId) return null;
    // fallback: the other version when the chosen one isn't there
    q.set("fallback", "true");
    return `${SOURCES.vidlink.url}/anime/${r.malId}/${r.episode}/${r.audio ?? "sub"}?${q}`;
  }
  const path = r.kind === "movie" ? `/movie/${r.id}` : `/tv/${r.id}/${r.season}/${r.episode}`;
  return `${SOURCES.vidlink.url}${path}?${q}`;
}

export type PlayerMessage = { event: string; time: number | null; duration: number | null };

/**
 * What a message from a player says. They post their state to the page in a
 * few shapes: { type: "PLAYER_EVENT", data: { event, currentTime | timestamp, duration } }
 * (vidy.st sends it as a JSON string), { event: "ended" }, { type: "timeupdate", … }.
 * Anything else gives null.
 */
export function readPlayerMessage(message: unknown): PlayerMessage | null {
  let m = message;
  if (typeof m === "string") {
    if (/^(ended|complete|video_?ended)$/i.test(m)) return { event: "ended", time: null, duration: null };
    try {
      m = JSON.parse(m);
    } catch {
      return null;
    }
  }
  if (!m || typeof m !== "object") return null;
  const outer = m as Record<string, unknown>;
  const inner = (outer.data && typeof outer.data === "object" ? outer.data : outer) as Record<string, unknown>;
  const event = String(inner.event ?? outer.event ?? (outer.type !== "PLAYER_EVENT" ? outer.type : "") ?? "").toLowerCase();
  const number = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  const time = number(inner.currentTime ?? inner.timestamp ?? inner.time ?? inner.position);
  const duration = number(inner.duration);
  if (!event && time === null) return null;
  return { event, time, duration };
}

/** Whether a message from the player says the video has ended (or is in its last second). */
export function playerEnded(message: unknown): boolean {
  const m = readPlayerMessage(message);
  if (!m) return false;
  if (["ended", "complete", "completed", "videoended", "video_ended", "finished"].includes(m.event)) return true;
  // a real episode (over two minutes), within its last second
  return m.time !== null && m.duration !== null && m.duration > 120 && m.duration - m.time <= 1;
}

/** The permissions the players ask for, as given by vidy.st. */
export const PLAYER_ALLOW = "encrypted-media; autoplay *; fullscreen *";

/**
 * Whether the player's site can be reached from this network. A filtered network
 * (offices, schools) blocks it, and the frame would only show the browser's grey
 * error page. One small request, without reading the answer: it only fails when
 * the site can't be reached at all (blocked, the firewall's own certificate, offline).
 */
export async function playerReachable(source: Source = "vidy", timeoutMs = 8000): Promise<boolean> {
  try {
    await fetch(`${SOURCES[source].url}/favicon.ico?check=${Date.now()}`, {
      mode: "no-cors",
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    return true;
  } catch {
    return false;
  }
}
