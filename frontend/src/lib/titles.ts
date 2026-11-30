import type { Kind, Title } from "./types";

/** Where a title's own page is. Series live under /series, but TMDB calls them "tv". */
export function titleHref(t: { kind: Kind; id: number }): string {
  return t.kind === "movie" ? `/movie/${t.id}` : t.kind === "tv" ? `/series/${t.id}` : `/anime/${t.id}`;
}

export const KIND_LABEL: Record<Kind, string> = { movie: "Movie", tv: "Series", anime: "Anime" };
export const KIND_PLURAL: Record<Kind, string> = { movie: "Movies", tv: "Series", anime: "Anime" };

export function runtime(minutes: number | null | undefined): string | null {
  if (!minutes) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${m ? `${m}m` : ""}`.trim() : `${m}m`;
}

export function episodeLabel(season: number | null | undefined, episode: number | null | undefined): string | null {
  if (!episode) return null;
  return season != null ? `S${season} · E${episode}` : `Episode ${episode}`;
}

/** The fields the library stores about a title. */
export function savedFields(t: Title) {
  return { kind: t.kind, id: t.id, title: t.title, poster: t.poster, backdrop: t.backdrop, year: t.year, rating: t.rating };
}
