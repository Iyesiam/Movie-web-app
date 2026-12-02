// The player (vidy.st). It takes TMDB ids for movies and series and AniList ids
// for anime; `color` is the accent without "#", and the episode options turn on
// its "next episode" button and its own episode list.

const PLAYER_URL = (process.env.NEXT_PUBLIC_PLAYER_URL || "https://www.vidy.st").replace(/\/$/, "");

const episodic = (color: string) => `color=${color}&nextEpisode=true&episodeSelector=true`;

export function moviePlayer(id: number, color: string) {
  return `${PLAYER_URL}/movie/${id}?color=${color}`;
}

export function seriesPlayer(id: number, season: number, episode: number, color: string) {
  return `${PLAYER_URL}/tv/${id}/${season}/${episode}?${episodic(color)}`;
}

export function animePlayer(id: number, episode: number, color: string) {
  return `${PLAYER_URL}/anime/${id}/${episode}?${episodic(color)}`;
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
    await fetch(`${PLAYER_URL}/favicon.ico?check=${Date.now()}`, { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
    return true;
  } catch {
    return false;
  }
}
