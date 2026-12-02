import * as tmdb from "./tmdb.js";

// Trailers: films and series coming in the next three months, and those that
// came out in the past three months, each with its YouTube trailer. Titles without a
// trailer are left out. A film that is out also says whether it is still only
// in cinemas or out at home in HD.

const PER_LIST = 14;
// three months back is a lot of films: two pages, so the ones still in cinemas and those out in HD both show
const PER_RELEASED_MOVIES = 30;
const AHEAD_DAYS = 90;
const BACK_DAYS = 90;

async function withTrailer(t) {
  if (t.kind === "movie") {
    const raw = await tmdb.tmdb(`/movie/${t.id}`, { append_to_response: tmdb.MOVIE_EXTRAS });
    const trailer = tmdb.trailerOf(raw.videos);
    return trailer && { ...t, date: raw.release_date || null, trailer, home: tmdb.homeRelease(raw) };
  }
  const raw = await tmdb.tmdb(`/tv/${t.id}`, { append_to_response: tmdb.SERIES_EXTRAS });
  const trailer = tmdb.trailerOf(raw.videos);
  // a series that has started is out at home: it streams or airs on TV, in HD
  const started = Boolean(raw.first_air_date) && raw.first_air_date <= tmdb.localDay();
  return trailer && { ...t, date: raw.first_air_date || null, trailer, home: started ? { available: true, inCinemas: false, cinemaDate: null, homeDate: raw.first_air_date } : null };
}

async function trailersOf(path, kind, params, { pages = 1, max = PER_LIST } = {}) {
  const lists = await Promise.all(
    Array.from({ length: pages }, (_, i) => tmdb.list(path, kind, { sort_by: "popularity.desc", include_adult: false, ...params, page: i + 1 })),
  );
  const seen = new Set();
  const top = lists
    .flatMap((l) => l.items)
    .filter((t) => (t.backdrop || t.poster) && !seen.has(t.id) && seen.add(t.id))
    .slice(0, max);
  const found = await Promise.all(top.map((t) => withTrailer(t).catch(() => null)));
  return found.filter(Boolean);
}

export async function trailers(now = new Date()) {
  if (!tmdb.tmdbConfigured()) return { tmdbConfigured: false, upcoming: [], released: [] };
  const today = tmdb.localDay(now);
  const tomorrow = tmdb.localDay(now, 1);
  const ahead = tmdb.localDay(now, AHEAD_DAYS);
  const back = tmdb.localDay(now, -BACK_DAYS);
  // news and talk shows have no trailers worth a look
  const noTalk = { without_genres: "10763,10767" };

  const lists = await Promise.allSettled([
    trailersOf("/discover/movie", "movie", { "primary_release_date.gte": tomorrow, "primary_release_date.lte": ahead }),
    trailersOf("/discover/tv", "tv", { "first_air_date.gte": tomorrow, "first_air_date.lte": ahead, ...noTalk }),
    trailersOf("/discover/movie", "movie", { "primary_release_date.gte": back, "primary_release_date.lte": today }, { pages: 2, max: PER_RELEASED_MOVIES }),
    trailersOf("/discover/tv", "tv", { "first_air_date.gte": back, "first_air_date.lte": today, ...noTalk }),
  ]);
  if (lists.every((l) => l.status === "rejected")) throw lists[0].reason;
  const [upMovies, upSeries, newMovies, newSeries] = lists.map((l) => (l.status === "fulfilled" ? l.value : []));

  const byDate = (a, b) => (a.date ?? "").localeCompare(b.date ?? "");
  return {
    tmdbConfigured: true,
    // soonest first
    upcoming: [...upMovies, ...upSeries].sort(byDate),
    // newest first
    released: [...newMovies, ...newSeries].sort((a, b) => byDate(b, a)),
  };
}
