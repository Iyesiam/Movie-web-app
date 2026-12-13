import { env } from "../config/env.js";
import { HttpError } from "../utils/http.js";
import { cached } from "./cache.js";

// Movies and series from TMDB (themoviedb.org), shaped into the app's own
// "title" objects so the website never sees TMDB's raw format.

export const TMDB_MISSING =
  "Movies and series need a TMDB key. Add TMDB_TOKEN to backend/.env (see .env.example) and restart the server.";

export function tmdbConfigured() {
  return Boolean(env.tmdb.token);
}

/** GET from TMDB, cached. Accepts the long read-access token or the older 32-character key. */
export function tmdb(path, params = {}) {
  if (!tmdbConfigured()) return Promise.reject(new HttpError(503, TMDB_MISSING));
  const url = new URL(env.tmdb.apiUrl + path);
  url.searchParams.set("language", env.tmdb.language);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
  }
  const legacyKey = /^[0-9a-f]{32}$/i.test(env.tmdb.token);
  if (legacyKey) url.searchParams.set("api_key", env.tmdb.token);

  return cached(`tmdb:${url.pathname}?${url.searchParams}`, async () => {
    let res;
    try {
      res = await fetch(url, {
        headers: { Accept: "application/json", ...(legacyKey ? {} : { Authorization: `Bearer ${env.tmdb.token}` }) },
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new HttpError(502, "TMDB could not be reached. Check the internet connection and try again.");
    }
    if (res.status === 401) throw new HttpError(503, "TMDB refused the key in TMDB_TOKEN. Check it on themoviedb.org (Settings → API).");
    if (res.status === 404) throw new HttpError(404, "That title was not found");
    if (!res.ok) throw new HttpError(502, `TMDB answered with an error (${res.status}). Try again in a moment.`);
    return res.json();
  });
}

export function image(path, size = "w500") {
  return path ? `${env.tmdb.imageUrl}/${size}${path}` : null;
}

const yearOf = (date) => (date ? Number(String(date).slice(0, 4)) || null : null);
const round1 = (n) => (typeof n === "number" && n > 0 ? Math.round(n * 10) / 10 : null);

/** Genre id → name, for movies and for series (TMDB lists them apart). */
export async function genreNames() {
  const [movie, tv] = await Promise.all([tmdb("/genre/movie/list"), tmdb("/genre/tv/list")]);
  return {
    movie: new Map(movie.genres.map((g) => [g.id, g.name])),
    tv: new Map(tv.genres.map((g) => [g.id, g.name])),
  };
}

/** One movie or series as the lists show it. `kind` is needed where TMDB leaves media_type out. */
export function toTitle(raw, kind = raw.media_type, genres = null) {
  const isMovie = kind === "movie";
  return {
    kind: isMovie ? "movie" : "tv",
    id: raw.id,
    title: (isMovie ? raw.title : raw.name) || raw.original_title || raw.original_name || "Untitled",
    overview: raw.overview || "",
    poster: image(raw.poster_path, "w500"),
    backdrop: image(raw.backdrop_path, "w1280"),
    year: yearOf(isMovie ? raw.release_date : raw.first_air_date),
    rating: round1(raw.vote_average),
    genres: genres ? (raw.genre_ids ?? []).map((id) => genres[isMovie ? "movie" : "tv"].get(id)).filter(Boolean) : [],
  };
}

export async function list(path, kind, params = {}) {
  const [data, genres] = await Promise.all([tmdb(path, params), genreNames()]);
  return {
    items: data.results.filter((r) => (kind ?? r.media_type) !== "person").map((r) => toTitle(r, kind ?? r.media_type, genres)),
    page: data.page,
    // TMDB serves no page past 500
    pages: Math.min(data.total_pages ?? 1, 500),
  };
}

/** One search across movies, series and people (TMDB's multi search). */
export async function searchAll(query) {
  const [data, genres] = await Promise.all([tmdb("/search/multi", { query, include_adult: false }), genreNames()]);
  const results = data.results ?? [];
  return {
    items: results.filter((r) => r.media_type === "movie" || r.media_type === "tv").map((r) => toTitle(r, r.media_type, genres)),
    people: results
      .filter((r) => r.media_type === "person" && !r.adult)
      .map((r) => ({ source: "tmdb", id: r.id, name: r.name, photo: image(r.profile_path, "w185"), knownFor: r.known_for_department ?? null })),
  };
}

const SORTS = {
  movie: {
    popular: { sort_by: "popularity.desc" },
    rating: { sort_by: "vote_average.desc", "vote_count.gte": 300 },
    newest: { sort_by: "primary_release_date.desc", "vote_count.gte": 20 },
  },
  tv: {
    popular: { sort_by: "popularity.desc" },
    rating: { sort_by: "vote_average.desc", "vote_count.gte": 200 },
    newest: { sort_by: "first_air_date.desc", "vote_count.gte": 20 },
  },
};

/** A page of movies or series, filtered by genre, year and country of origin, and sorted. */
export async function discover(kind, { genre, year, country, sort = "popular", page = 1 }) {
  const today = new Date().toISOString().slice(0, 10);
  const params = {
    ...SORTS[kind][sort],
    with_genres: genre,
    with_origin_country: country,
    page,
    include_adult: false,
    ...(kind === "movie"
      ? { primary_release_year: year, "primary_release_date.lte": today }
      : { first_air_date_year: year, "first_air_date.lte": today }),
  };
  return list(`/discover/${kind}`, kind, params);
}

/** Every country TMDB knows, by English name: for the "Country" filter. */
export async function countryList() {
  const data = await tmdb("/configuration/countries");
  return data.map((c) => ({ id: c.iso_3166_1, name: c.english_name })).sort((a, b) => a.name.localeCompare(b.name));
}

export async function genreList(kind) {
  const data = await tmdb(`/genre/${kind}/list`);
  return data.genres.map((g) => ({ id: g.id, name: g.name }));
}

export function trailerOf(videos) {
  const youtube = (videos?.results ?? []).filter((v) => v.site === "YouTube");
  const pick =
    youtube.find((v) => v.type === "Trailer" && v.official) ?? youtube.find((v) => v.type === "Trailer") ?? youtube.find((v) => v.type === "Teaser");
  return pick ? { key: pick.key, name: pick.name || "Trailer", published: pick.published_at ? pick.published_at.slice(0, 10) : null } : null;
}

const pad = (n) => String(n).padStart(2, "0");
/** A day as TMDB writes it (2026-12-02), in this computer's time zone; `shift` moves it by whole days. */
export function localDay(now = new Date(), shift = 0) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + shift);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// TMDB's release types: 1 premiere, 2 limited cinema, 3 cinema, 4 digital, 5 disc, 6 TV
const HOME_TYPES = new Set([4, 5, 6]);
const CINEMA_TYPES = new Set([2, 3]);
// Past this, a cinema film is out at home even when TMDB never got its digital date
const CINEMA_WINDOW_DAYS = 120;

/** Every release of a film, in every country, oldest first: { type, date }. */
function releaseRows(releaseDates) {
  return (releaseDates?.results ?? [])
    .flatMap((country) => country.release_dates ?? [])
    .map((r) => ({ type: r.type, date: r.release_date ? String(r.release_date).slice(0, 10) : null }))
    .filter((r) => r.date)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** The first day a film came (or comes) out at home anywhere: digital, disc or TV. */
export function firstHomeDay(releaseDates) {
  return releaseRows(releaseDates).find((r) => HOME_TYPES.has(r.type))?.date ?? null;
}

/**
 * Is a film out for home viewing yet? Only then does a proper HD copy exist:
 * while it is only in cinemas, what goes round are camera recordings, so the
 * app does not play it. `raw` is TMDB's movie with release_dates and
 * watch/providers appended.
 */
export function homeRelease(raw, now = new Date()) {
  const today = localDay(now);
  const rows = releaseRows(raw.release_dates);
  const home = rows.filter((r) => HOME_TYPES.has(r.type));
  const cinema = rows.filter((r) => CINEMA_TYPES.has(r.type));
  const homeOut = home.find((r) => r.date <= today)?.date ?? null;
  const homeNext = home.find((r) => r.date > today)?.date ?? null;
  const cinemaSince = cinema.find((r) => r.date <= today)?.date ?? null;
  // streaming or for rent somewhere: it is out ("buy" alone is often a pre-order during the cinema run)
  const onAService = Object.values(raw["watch/providers"]?.results ?? {}).some((p) => p.flatrate?.length || p.rent?.length);
  const released = Boolean(raw.release_date) && raw.release_date <= today;
  const daysSince = (day) => (new Date(`${today}T12:00:00`) - new Date(`${day}T12:00:00`)) / 86_400_000;

  const available = Boolean(
    homeOut ||
      onAService ||
      (cinemaSince && daysSince(cinemaSince) > CINEMA_WINDOW_DAYS) ||
      // released with no cinema run on record (and none coming): a streaming or TV film
      (released && cinema.length === 0 && !homeNext),
  );
  return {
    available,
    inCinemas: !available && Boolean(cinemaSince),
    cinemaDate: cinemaSince ?? cinema[0]?.date ?? null,
    homeDate: homeOut ?? homeNext,
  };
}

export const MOVIE_EXTRAS = "credits,videos,recommendations,watch/providers,release_dates";
export const SERIES_EXTRAS = "credits,videos,recommendations,watch/providers,external_ids";

function castOf(credits) {
  return (credits?.cast ?? []).slice(0, 12).map((c) => ({ person: { source: "tmdb", id: c.id }, name: c.name, role: c.character || "", photo: image(c.profile_path, "w185") }));
}

function providersOf(raw) {
  const here = raw?.results?.[env.tmdb.region];
  if (!here) return null;
  const names = (rows) => (rows ?? []).map((p) => ({ name: p.provider_name, logo: image(p.logo_path, "w92") }));
  return { region: env.tmdb.region, link: here.link ?? null, stream: names(here.flatrate), rent: names(here.rent), buy: names(here.buy) };
}

async function recommendations(raw, kind) {
  const genres = await genreNames();
  return (raw?.results ?? []).slice(0, 12).map((r) => toTitle(r, kind, genres));
}

export async function movie(id) {
  const raw = await tmdb(`/movie/${id}`, { append_to_response: MOVIE_EXTRAS });
  return {
    ...toTitle(raw, "movie"),
    imdbId: raw.imdb_id || null,
    genres: raw.genres.map((g) => g.name),
    tagline: raw.tagline || "",
    releaseDate: raw.release_date || null,
    runtime: raw.runtime || null,
    voteCount: raw.vote_count ?? 0,
    directors: (raw.credits?.crew ?? []).filter((c) => c.job === "Director").map((c) => c.name),
    cast: castOf(raw.credits),
    trailer: trailerOf(raw.videos),
    providers: providersOf(raw["watch/providers"]),
    home: homeRelease(raw),
    similar: await recommendations(raw.recommendations, "movie"),
  };
}

export async function series(id) {
  const raw = await tmdb(`/tv/${id}`, { append_to_response: SERIES_EXTRAS });
  // Specials (season 0) go last: people mean season 1 when they start a show
  const seasons = raw.seasons
    .filter((s) => s.episode_count > 0)
    .map((s) => ({ number: s.season_number, name: s.name, episodeCount: s.episode_count, airDate: s.air_date || null, poster: image(s.poster_path, "w342") }))
    .sort((a, b) => (a.number === 0) - (b.number === 0) || a.number - b.number);
  return {
    ...toTitle(raw, "tv"),
    imdbId: raw.external_ids?.imdb_id || null,
    genres: raw.genres.map((g) => g.name),
    tagline: raw.tagline || "",
    firstAirDate: raw.first_air_date || null,
    status: raw.status || null,
    episodeRuntime: raw.episode_run_time?.[0] ?? null,
    voteCount: raw.vote_count ?? 0,
    creators: (raw.created_by ?? []).map((c) => c.name),
    seasonCount: raw.number_of_seasons ?? seasons.length,
    episodeCount: raw.number_of_episodes ?? null,
    seasons,
    cast: castOf(raw.credits),
    trailer: trailerOf(raw.videos),
    providers: providersOf(raw["watch/providers"]),
    similar: await recommendations(raw.recommendations, "tv"),
  };
}

/** An actor's (or director's) page: who they are and everything they're in, most popular first. */
export async function person(id) {
  const raw = await tmdb(`/person/${id}`, { append_to_response: "combined_credits" });
  const genres = await genreNames();
  const acting = raw.known_for_department === "Acting";
  const entries = [
    ...(raw.combined_credits?.cast ?? []).map((c) => ({ c, role: c.character || "" })),
    // a director or writer is known for their crew work: list it too
    ...(acting ? [] : (raw.combined_credits?.crew ?? []).map((c) => ({ c, role: c.job || "" }))),
  ].filter(({ c }) => (c.media_type === "movie" || c.media_type === "tv") && !c.adult);

  const byTitle = new Map();
  for (const { c, role } of entries) {
    const key = `${c.media_type}-${c.id}`;
    const seen = byTitle.get(key);
    if (seen) {
      if (role && !seen.roles.includes(role)) seen.roles.push(role);
      continue;
    }
    byTitle.set(key, {
      title: toTitle(c, c.media_type, genres),
      roles: role ? [role] : [],
      // how widely it was rated: what they're known for, not what's in the news this week
      votes: c.vote_count ?? 0,
      // a talk show, the news, or playing themselves: last
      cameo: /^(self|himself|herself|themselves)\b/i.test(role) || (c.genre_ids ?? []).some((g) => g === 10767 || g === 10763),
      episodes: c.episode_count ?? null,
    });
  }
  const credits = [...byTitle.values()]
    .sort((a, b) => a.cameo - b.cameo || b.votes - a.votes)
    .slice(0, 150)
    .map(({ title, roles, episodes }) => ({ ...title, role: roles.join(", "), episodeCount: episodes }));
  // the "known for" row: the most rated of their real roles

  return {
    source: "tmdb",
    id: raw.id,
    name: raw.name,
    photo: image(raw.profile_path, "h632"),
    biography: raw.biography || "",
    knownFor: raw.known_for_department || null,
    birthday: raw.birthday || null,
    deathday: raw.deathday || null,
    placeOfBirth: raw.place_of_birth || null,
    credits,
  };
}

export async function season(id, number) {
  const raw = await tmdb(`/tv/${id}/season/${number}`);
  return {
    number: raw.season_number,
    name: raw.name,
    overview: raw.overview || "",
    episodes: (raw.episodes ?? []).map((e) => ({
      number: e.episode_number,
      name: e.name || `Episode ${e.episode_number}`,
      overview: e.overview || "",
      still: image(e.still_path, "w300"),
      airDate: e.air_date || null,
      runtime: e.runtime || null,
      rating: round1(e.vote_average),
    })),
  };
}
