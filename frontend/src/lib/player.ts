// The player (vidy.st). It takes TMDB ids for movies and series and AniList ids
// for anime; `color` is the accent without "#", and the episode options turn on
// its "next episode" button and its own episode list.

const PLAYER_URL = (process.env.NEXT_PUBLIC_PLAYER_URL || "https://www.vidy.st").replace(/\/$/, "");

/** Where the player's messages come from. */
export const PLAYER_ORIGIN = new URL(PLAYER_URL).origin;

// With auto-play on, an episode reached from the one before starts by itself
const episodic = (color: string, autoplay: boolean) => `color=${color}&nextEpisode=true&episodeSelector=true${autoplay ? "&autoplay=true" : ""}`;

export function moviePlayer(id: number, color: string) {
  return `${PLAYER_URL}/movie/${id}?color=${color}`;
}

export function seriesPlayer(id: number, season: number, episode: number, color: string, autoplay = false) {
  return `${PLAYER_URL}/tv/${id}/${season}/${episode}?${episodic(color, autoplay)}`;
}

export function animePlayer(id: number, episode: number, color: string, autoplay = false) {
  return `${PLAYER_URL}/anime/${id}/${episode}?${episodic(color, autoplay)}`;
}

/**
 * Whether a message from the player says the video has ended (or is in its
 * last second). Players like this one post their state to the page in a few
 * shapes: { type: "PLAYER_EVENT", data: { event, currentTime, duration } },
 * { event: "ended" }, { type: "timeupdate", currentTime, duration }, or the
 * same as a JSON string. Anything else is ignored.
 */
export function playerEnded(message: unknown): boolean {
  let m = message;
  if (typeof m === "string") {
    if (/^(ended|complete|video_?ended)$/i.test(m)) return true;
    try {
      m = JSON.parse(m);
    } catch {
      return false;
    }
  }
  if (!m || typeof m !== "object") return false;
  const outer = m as Record<string, unknown>;
  const inner = (outer.data && typeof outer.data === "object" ? outer.data : outer) as Record<string, unknown>;
  const name = String(inner.event ?? outer.event ?? (outer.type !== "PLAYER_EVENT" ? outer.type : "") ?? "").toLowerCase();
  if (["ended", "complete", "completed", "videoended", "video_ended", "finished"].includes(name)) return true;
  const time = Number(inner.currentTime ?? inner.time ?? inner.position);
  const length = Number(inner.duration);
  // a real episode (over two minutes), within its last second
  return Number.isFinite(time) && Number.isFinite(length) && length > 120 && length - time <= 1;
}

/** The permissions the player asks for, as given by vidy.st. */
export const PLAYER_ALLOW = "encrypted-media; autoplay *; fullscreen *";

/**
 * Whether the player's site can be reached from this network. A filtered network
 * (offices, schools) blocks it, and the frame would only show the browser's grey
 * error page. One small request, without reading the answer: it only fails when
 * the site can't be reached at all (blocked, the firewall's own certificate, offline).
 */
export async function playerReachable(timeoutMs = 8000): Promise<boolean> {
  try {
    await fetch(`${PLAYER_URL}/favicon.ico?check=${Date.now()}`, {
      mode: "no-cors",
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
    return true;
  } catch {
    return false;
  }
}
