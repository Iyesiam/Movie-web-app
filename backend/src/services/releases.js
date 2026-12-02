import * as tmdb from "./tmdb.js";
import * as anilist from "./anilist.js";
import { pool } from "../db/pool.js";
import { HttpError } from "../utils/http.js";

// "New": what came out on a day (or the past week), in this computer's time
// zone: films out for home viewing (and those that opened in cinemas), series and anime episodes that aired, with the titles
// someone follows (on their list or in Continue watching) put first.

export const RANGES = ["today", "yesterday", "week"];

const pad = (n) => String(n).padStart(2, "0");
const dayString = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** The days asked for, as dates (for TMDB) and as moments (for AniList), local time. */
export function rangeOf(range, now = new Date()) {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = 24 * 3600 * 1000;
  const start = range === "yesterday" ? new Date(midnight - day) : range === "week" ? new Date(midnight - 6 * day) : midnight;
  const end = range === "yesterday" ? midnight : new Date(+midnight + day);
  const last = new Date(+end - day);
  return { range, from: dayString(start), to: dayString(last), fromTs: Math.floor(start / 1000), toTs: Math.floor(end / 1000) };
}

const inRange = (date, r) => Boolean(date) && date >= r.from && date <= r.to;

/**
 * The newest episode of a series dated within the range, or null. TMDB moves an
 * episode from "next" to "last" only once it has aired in its own country (often
 * the US evening, after midnight here), so a "next" episode dated today counts too.
 */
async function latestEpisode(id, r) {
  const raw = await tmdb.tmdb(`/tv/${id}`).catch(() => null);
  const e = [raw?.next_episode_to_air, raw?.last_episode_to_air].find((x) => x && inRange(x.air_date, r));
  if (!e) return null;
  return {
    show: raw,
    episode: { season: e.season_number, number: e.episode_number, name: e.name || null, still: tmdb.image(e.still_path, "w300"), date: e.air_date },
  };
}

async function newSeries(r, country) {
  // News and talk shows air every day: they would fill the row
  const page = await tmdb.list("/discover/tv", "tv", {
    "air_date.gte": r.from,
    "air_date.lte": r.to,
    sort_by: "popularity.desc",
    without_genres: "10763,10767",
    with_origin_country: country,
    include_adult: false,
  });
  const top = page.items.filter((t) => t.poster).slice(0, 24);
  const found = await Promise.all(top.map(async (t) => ({ t, latest: await latestEpisode(t.id, r) })));
  return found.filter((x) => x.latest).map(({ t, latest }) => ({ ...t, episode: latest.episode }));
}

// Films out in HD look further back than the day or week asked for
export const HD_DAYS = 90;
const HD_PAGES = 3;

/** The past three months, today included. */
export function hdRange(now = new Date()) {
  return { from: tmdb.localDay(now, -(HD_DAYS - 1)), to: tmdb.localDay(now) };
}

/**
 * Films that came out for home viewing (digital, disc or TV) in the past three
 * months, newest first: a film still only in cinemas waits until then, when a
 * proper HD copy exists. TMDB's discover matches any home release in any
 * country, so each film is checked for its first one: an old film out on disc
 * again somewhere is not new.
 */
async function newMovies(country) {
  const r = hdRange();
  const pages = await Promise.all(
    Array.from({ length: HD_PAGES }, (_, i) =>
      tmdb.list("/discover/movie", "movie", {
        with_release_type: "4|5|6",
        "release_date.gte": r.from,
        "release_date.lte": r.to,
        // home releases come weeks or months after the cinema, rarely years
        "primary_release_date.gte": tmdb.localDay(new Date(`${r.from}T12:00:00`), -730),
        sort_by: "popularity.desc",
        with_origin_country: country,
        include_adult: false,
        page: i + 1,
      }).catch(() => ({ items: [] })),
    ),
  );
  const seen = new Set();
  const top = pages.flatMap((p) => p.items).filter((t) => t.poster && !seen.has(t.id) && seen.add(t.id));
  const checked = await Promise.all(
    top.map(async (t) => {
      const dates = await tmdb.tmdb(`/movie/${t.id}/release_dates`).catch(() => null);
      const homeDate = dates && tmdb.firstHomeDay(dates);
      return homeDate && inRange(homeDate, r) ? { ...t, release: "hd", homeDate } : null;
    }),
  );
  return checked
    .filter(Boolean)
    .sort((a, b) => b.homeDate.localeCompare(a.homeDate))
    .slice(0, 48);
}

/**
 * Films that opened in cinemas in the range and are not out at home yet: they
 * don't play here (only cinema recordings exist), but their page has the
 * trailer and says when the HD release comes. A film that opened elsewhere
 * earlier and only reaches a new country now is not new.
 */
async function cinemaMovies(r, country) {
  const page = await tmdb.list("/discover/movie", "movie", {
    with_release_type: "2|3",
    "release_date.gte": r.from,
    "release_date.lte": r.to,
    "primary_release_date.gte": tmdb.localDay(new Date(`${r.from}T12:00:00`), -365),
    sort_by: "popularity.desc",
    with_origin_country: country,
    include_adult: false,
  });
  const top = page.items.filter((t) => t.poster).slice(0, 30);
  const checked = await Promise.all(
    top.map(async (t) => {
      const raw = await tmdb.tmdb(`/movie/${t.id}`, { append_to_response: tmdb.MOVIE_EXTRAS }).catch(() => null);
      if (!raw) return null;
      const home = tmdb.homeRelease(raw);
      return home.inCinemas && inRange(home.cinemaDate, r) ? { ...t, release: "cinema", homeDate: home.homeDate } : null;
    }),
  );
  return checked.filter(Boolean).slice(0, 24);
}

/** What someone follows: their list and Continue watching. */
async function followed(userId) {
  const [rows] = await pool.execute(
    `SELECT kind, title_id AS id FROM watchlist WHERE user_id = ?
     UNION SELECT kind, title_id FROM watch_progress WHERE user_id = ? AND hidden = 0`,
    [userId, userId],
  );
  return rows;
}

export async function releases(userId, range, { country } = {}) {
  if (!RANGES.includes(range)) throw new HttpError(400, "Choose today, yesterday or week");
  const r = rangeOf(range);
  const withTmdb = tmdb.tmdbConfigured();

  const [series, movies, cinemas, anime, follows] = await Promise.all([
    withTmdb ? newSeries(r, country).catch(() => []) : [],
    withTmdb ? newMovies(country).catch(() => []) : [],
    withTmdb ? cinemaMovies(r, country).catch(() => []) : [],
    anilist.airing({ from: r.fromTs, to: r.toTs, country }).catch(() => []),
    userId ? followed(userId) : [],
  ]);

  // From your list: also the followed series and films that the popular lists above leave out
  const followedSet = new Set(follows.map((f) => `${f.kind}-${f.id}`));
  const isFollowed = (t) => followedSet.has(`${t.kind}-${t.id}`);
  const extraSeries = withTmdb
    ? await Promise.all(
        follows
          .filter((f) => f.kind === "tv" && !series.some((s) => s.id === f.id))
          .slice(0, 30)
          .map(async (f) => {
            const latest = await latestEpisode(f.id, r);
            return latest ? { ...tmdb.toTitle(latest.show, "tv"), episode: latest.episode } : null;
          }),
      )
    : [];
  const extraMovies = withTmdb
    ? await Promise.all(
        follows
          .filter((f) => f.kind === "movie" && !movies.some((m) => m.id === f.id))
          .slice(0, 30)
          .map(async (f) => {
            const raw = await tmdb.tmdb(`/movie/${f.id}`, { append_to_response: tmdb.MOVIE_EXTRAS }).catch(() => null);
            const homeDate = raw && tmdb.firstHomeDay(raw.release_dates);
            return homeDate && inRange(homeDate, hdRange()) ? { ...tmdb.toTitle(raw, "movie"), release: "hd", homeDate } : null;
          }),
      )
    : [];

  const mine = [...series.filter(isFollowed), ...extraSeries.filter(Boolean), ...anime.filter(isFollowed), ...movies.filter(isFollowed), ...extraMovies.filter(Boolean), ...cinemas.filter(isFollowed)];
  const hd = hdRange();
  return {
    range: { name: range, from: r.from, to: r.to },
    // the films out in HD cover these days instead
    hdRange: { from: hd.from, to: hd.to },
    tmdbConfigured: withTmdb,
    following: mine,
    series: series.filter((t) => !isFollowed(t)),
    anime: anime.filter((t) => !isFollowed(t)),
    // out at home in HD: these play
    movies: movies.filter((t) => !isFollowed(t)),
    // opened in cinemas, not out at home yet: page and trailer only
    cinemas: cinemas.filter((t) => !isFollowed(t)),
  };
}
