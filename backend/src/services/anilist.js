import { env } from "../config/env.js";
import { HttpError } from "../utils/http.js";
import { cached } from "./cache.js";

// Anime from AniList's public GraphQL API (no key), shaped into the same
// "title" objects as movies and series, with kind "anime".

async function anilist(query, variables = {}) {
  return cached(`anilist:${query}:${JSON.stringify(variables)}`, async () => {
    let res;
    try {
      res = await fetch(env.anilistUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query, variables }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new HttpError(502, "AniList could not be reached. Check the internet connection and try again.");
    }
    const body = await res.json().catch(() => null);
    if (res.status === 404 || body?.errors?.some((e) => e.status === 404)) throw new HttpError(404, "That anime was not found");
    if (res.status === 429) throw new HttpError(503, "AniList is busy (too many requests). Wait a minute and try again.");
    if (!res.ok || !body?.data) throw new HttpError(502, `AniList answered with an error (${res.status}). Try again in a moment.`);
    return body.data;
  });
}

const LIST_FIELDS = `
  id
  title { romaji english }
  description(asHtml: false)
  coverImage { extraLarge large color }
  bannerImage
  seasonYear
  startDate { year }
  averageScore
  genres
  episodes
  format
  status
  nextAiringEpisode { episode airingAt }
`;

/** AniList's descriptions carry a little HTML (<br>, <i>) and "(Source: …)" notes. */
export function plainText(html) {
  return String(html ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Episodes out so far: the next to air minus one while it runs, else the total. */
export function availableEpisodes(raw) {
  if (raw.nextAiringEpisode?.episode) return Math.max(raw.nextAiringEpisode.episode - 1, 0);
  if (raw.status === "NOT_YET_RELEASED") return 0;
  return raw.episodes ?? null;
}

export function toTitle(raw) {
  return {
    kind: "anime",
    id: raw.id,
    title: raw.title?.english || raw.title?.romaji || "Untitled",
    overview: plainText(raw.description),
    poster: raw.coverImage?.extraLarge || raw.coverImage?.large || null,
    backdrop: raw.bannerImage || null,
    year: raw.seasonYear ?? raw.startDate?.year ?? null,
    rating: raw.averageScore ? Math.round(raw.averageScore) / 10 : null,
    genres: raw.genres ?? [],
    color: raw.coverImage?.color ?? null,
    format: raw.format ?? null,
    episodes: availableEpisodes(raw),
  };
}

const SORTS = { popular: "POPULARITY_DESC", rating: "SCORE_DESC", newest: "START_DATE_DESC", trending: "TRENDING_DESC" };

/** A page of anime, filtered by genre and year and sorted. Adult titles are never shown. */
export async function browse({ genre, year, sort = "popular", page = 1, perPage = 24, search } = {}) {
  const data = await anilist(
    `query ($page: Int, $perPage: Int, $sort: [MediaSort], $genre: String, $year: Int, $search: String) {
      Page(page: $page, perPage: $perPage) {
        pageInfo { currentPage lastPage }
        media(type: ANIME, isAdult: false, sort: $sort, genre: $genre, seasonYear: $year, search: $search, status_not: NOT_YET_RELEASED) { ${LIST_FIELDS} }
      }
    }`,
    { page, perPage, sort: [search ? "SEARCH_MATCH" : SORTS[sort] ?? SORTS.popular], genre: genre || undefined, year: year || undefined, search: search || undefined },
  );
  return {
    items: data.Page.media.map(toTitle),
    page: data.Page.pageInfo.currentPage,
    pages: Math.min(data.Page.pageInfo.lastPage ?? 1, 500),
  };
}

export async function genreList() {
  const data = await anilist("query { GenreCollection }");
  return data.GenreCollection.filter((g) => g !== "Hentai").map((name) => ({ id: name, name }));
}

export async function anime(id) {
  const data = await anilist(
    `query ($id: Int) {
      Media(id: $id, type: ANIME) {
        ${LIST_FIELDS}
        isAdult
        duration
        season
        studios(isMain: true) { nodes { name } }
        trailer { id site }
        streamingEpisodes { title thumbnail }
        characters(sort: [ROLE, RELEVANCE], perPage: 12) { edges { role node { name { full } image { medium } } } }
        recommendations(sort: RATING_DESC, perPage: 12) { nodes { mediaRecommendation { ${LIST_FIELDS} isAdult } } }
      }
    }`,
    { id },
  );
  const raw = data.Media;
  if (!raw || raw.isAdult) throw new HttpError(404, "That anime was not found");

  const count = availableEpisodes(raw) ?? 0;
  // AniList names episodes only where a streaming site listed them: "Episode 3 - The Name"
  const named = new Map();
  for (const e of raw.streamingEpisodes ?? []) {
    const match = /^Episode\s+(\d+)\s*[-–:]\s*(.+)$/i.exec(e.title ?? "");
    if (match) named.set(Number(match[1]), { name: match[2].trim(), still: e.thumbnail ?? null });
  }

  return {
    ...toTitle(raw),
    totalEpisodes: raw.episodes ?? null,
    status: raw.status,
    duration: raw.duration ?? null,
    season: raw.season ? `${raw.season[0]}${raw.season.slice(1).toLowerCase()} ${raw.seasonYear ?? ""}`.trim() : null,
    nextEpisode: raw.nextAiringEpisode ? { number: raw.nextAiringEpisode.episode, airsAt: new Date(raw.nextAiringEpisode.airingAt * 1000).toISOString() } : null,
    studios: (raw.studios?.nodes ?? []).map((s) => s.name),
    trailer: raw.trailer?.site === "youtube" ? { key: raw.trailer.id, name: "Trailer" } : null,
    episodeList: Array.from({ length: count }, (_, i) => ({
      number: i + 1,
      name: named.get(i + 1)?.name ?? `Episode ${i + 1}`,
      still: named.get(i + 1)?.still ?? null,
    })),
    cast: (raw.characters?.edges ?? []).map((e) => ({ name: e.node.name.full, role: e.role === "MAIN" ? "Main" : "Supporting", photo: e.node.image?.medium ?? null })),
    similar: (raw.recommendations?.nodes ?? [])
      .map((n) => n.mediaRecommendation)
      .filter((m) => m && !m.isAdult)
      .map(toTitle),
  };
}
