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
