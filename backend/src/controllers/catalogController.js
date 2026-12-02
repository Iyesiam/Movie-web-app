import * as tmdb from "../services/tmdb.js";
import * as anilist from "../services/anilist.js";
import { releases } from "../services/releases.js";
import { trailers as trailerLists } from "../services/trailers.js";
import { HttpError } from "../utils/http.js";
import * as v from "../utils/validate.js";

const SORTS = ["popular", "rating", "newest"];

/** Two capital letters (KR, JP, US), or nothing. */
function countryOf(value) {
  if (value === undefined || value === "") return undefined;
  const code = String(value).toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) throw new HttpError(400, "Country must be a two-letter code such as KR");
  return code;
}

function browseQuery(query, { genreIsName = false } = {}) {
  const sort = SORTS.includes(query.sort) ? query.sort : "popular";
  const thisYear = new Date().getUTCFullYear();
  return {
    sort,
    page: v.int(query.page, "Page", { max: 500, fallback: 1 }),
    year: v.int(query.year, "Year", { min: 1900, max: thisYear + 1, fallback: undefined }),
    country: countryOf(query.country),
    genre: genreIsName ? (query.genre ? v.text(query.genre, "Genre", { max: 40 }) : undefined) : v.int(query.genre, "Genre", { fallback: undefined }),
  };
}

/**
 * The home page: a few big slides and rows of titles. Each row is fetched on
 * its own, so one source being down (or TMDB not set up) hides only its rows.
 */
export async function home(req, res) {
  const rows = [
    { key: "trending", title: "Trending this week", load: () => tmdb.list("/trending/all/week") },
    { key: "anime", title: "Trending anime", href: "/anime", load: () => anilist.browse({ sort: "trending", perPage: 20 }) },
    { key: "popular-movies", title: "Popular movies", href: "/movies", load: () => tmdb.list("/movie/popular", "movie") },
    { key: "popular-series", title: "Popular series", href: "/series", load: () => tmdb.list("/tv/popular", "tv") },
    { key: "top-movies", title: "Top rated movies", href: "/movies?sort=rating", load: () => tmdb.list("/movie/top_rated", "movie") },
    { key: "top-series", title: "Top rated series", href: "/series?sort=rating", load: () => tmdb.list("/tv/top_rated", "tv") },
    { key: "top-anime", title: "Top rated anime", href: "/anime?sort=rating", load: () => anilist.browse({ sort: "rating", perPage: 20 }) },
  ];
  const results = await Promise.allSettled(rows.map((row) => row.load()));
  const filled = rows
    .map((row, i) => ({ key: row.key, title: row.title, href: row.href ?? null, items: results[i].status === "fulfilled" ? results[i].value.items : [] }))
    .filter((row) => row.items.length > 0);

  if (filled.length === 0) {
    const reason = results.find((r) => r.status === "rejected")?.reason;
    throw reason instanceof HttpError ? reason : new HttpError(502, "Nothing could be loaded. Check the internet connection and try again.");
  }

  // The slides: trending titles with a wide picture (anime's when TMDB is not set up)
  const pool = filled.find((r) => r.key === "trending")?.items ?? filled.find((r) => r.key === "anime")?.items ?? [];
  const hero = pool.filter((t) => t.backdrop && t.overview).slice(0, 6);
  res.json({ tmdbConfigured: tmdb.tmdbConfigured(), hero, rows: filled });
}

export async function browseMovies(req, res) {
  const [page, genres, countries] = await Promise.all([tmdb.discover("movie", browseQuery(req.query)), tmdb.genreList("movie"), tmdb.countryList()]);
  res.json({ ...page, genres, countries });
}

export async function browseSeries(req, res) {
  const [page, genres, countries] = await Promise.all([tmdb.discover("tv", browseQuery(req.query)), tmdb.genreList("tv"), tmdb.countryList()]);
  res.json({ ...page, genres, countries });
}

export async function browseAnime(req, res) {
  const [page, genres] = await Promise.all([anilist.browse(browseQuery(req.query, { genreIsName: true })), anilist.genreList()]);
  res.json({ ...page, genres, countries: anilist.ANIME_COUNTRIES });
}

/** What came out today, yesterday or this week; guests see it without "from your list". */
export async function newReleases(req, res) {
  const userId = req.user.role === "guest" ? null : req.user.id;
  res.json(await releases(userId, req.query.range || "today", { country: countryOf(req.query.country) }));
}

/** Trailers of what's coming soon and what just came out. */
export async function trailers(req, res) {
  res.json(await trailerLists());
}

/** One search box for all three: movies and series from TMDB, anime from AniList. */
export async function search(req, res) {
  const q = v.text(req.query.q, "Search", { max: 100 });
  const [tmdbResult, animeResult] = await Promise.allSettled([
    tmdb.tmdbConfigured() ? tmdb.searchAll(q) : Promise.resolve({ items: [], people: [] }),
    anilist.browse({ search: q, perPage: 20 }),
  ]);
  if (tmdbResult.status === "rejected" && animeResult.status === "rejected") throw tmdbResult.reason;
  const found = tmdbResult.status === "fulfilled" ? tmdbResult.value.items : [];
  const people = tmdbResult.status === "fulfilled" ? tmdbResult.value.people : [];
  res.json({
    query: q,
    tmdbConfigured: tmdb.tmdbConfigured(),
    movies: found.filter((t) => t.kind === "movie"),
    series: found.filter((t) => t.kind === "tv"),
    anime: animeResult.status === "fulfilled" ? animeResult.value.items : [],
    people,
  });
}

export async function movie(req, res) {
  res.json(await tmdb.movie(v.int(req.params.id, "Movie")));
}

export async function series(req, res) {
  res.json(await tmdb.series(v.int(req.params.id, "Series")));
}

export async function season(req, res) {
  res.json(await tmdb.season(v.int(req.params.id, "Series"), v.int(req.params.season, "Season", { min: 0, max: 500 })));
}

export async function person(req, res) {
  res.json(await tmdb.person(v.int(req.params.id, "Person")));
}

export async function staff(req, res) {
  res.json(await anilist.staff(v.int(req.params.id, "Person")));
}

export async function anime(req, res) {
  res.json(await anilist.anime(v.int(req.params.id, "Anime")));
}
