// Shared setup for the integration tests. `npm test` points them at a separate
// database (DB_NAME=movienest_test), which is created, migrated and emptied
// here. TMDB and AniList are replaced by a small fake server on this machine,
// so the tests need neither the internet nor a real key.
import assert from "node:assert/strict";
import http from "node:http";
import { gzipSync } from "node:zlib";

export const PASSWORD = "correct-horse-battery";
export const OWNER = { fullName: "Test Owner", email: "owner@movienest.test", password: PASSWORD };

const movieRow = (id, title, extra = {}) => ({
  id, title, overview: `${title} overview`, poster_path: `/p${id}.jpg`, backdrop_path: `/b${id}.jpg`,
  release_date: "2024-05-01", vote_average: 7.84, genre_ids: [28], ...extra,
});
const tvRow = (id, name) => ({
  id, name, overview: `${name} overview`, poster_path: `/p${id}.jpg`, backdrop_path: `/b${id}.jpg`,
  first_air_date: "2022-01-10", vote_average: 8.4, genre_ids: [18],
});
const page = (results) => ({ page: 1, total_pages: 900, results });

const animeRow = (id, title, extra = {}) => ({
  id, title: { english: title, romaji: `${title} (romaji)` }, description: `<i>${title}</i> is<br>great &amp; fun`,
  coverImage: { extraLarge: `https://img.test/${id}.jpg`, color: "#e4a15d" }, bannerImage: `https://img.test/b${id}.jpg`,
  seasonYear: 2023, startDate: { year: 2023 }, averageScore: 86, genres: ["Action"], episodes: 12, format: "TV",
  status: "FINISHED", nextAiringEpisode: null, ...extra,
});

/** Today in this computer's time zone, as TMDB writes dates. */
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** A day `n` days from today (negative: before), as TMDB writes dates. */
export function dayFromToday(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// A film's releases by type (3 cinema, 4 digital), as TMDB nests them under countries
const releases = (...rows) => ({ results: [{ iso_3166_1: "US", release_dates: rows.map(([type, day]) => ({ type, release_date: `${day}T00:00:00.000Z` })) }] });
const trailerVideos = (key) => ({ results: [{ site: "YouTube", type: "Trailer", official: true, key, name: "Official Trailer", published_at: `${dayFromToday(-3)}T16:00:00.000Z` }] });

/** What the fake TMDB answers, by path. `requests` records every call. */
function tmdbAnswer(path, url) {
  if (path === "/person/287") {
    return {
      id: 287, name: "Brad Pitt", profile_path: "/brad.jpg", biography: "An actor.", known_for_department: "Acting", birthday: "1963-12-18", place_of_birth: "Oklahoma",
      combined_credits: {
        cast: [
          { ...movieRow(550, "Fight Club"), media_type: "movie", character: "Tyler", vote_count: 30000 },
          { ...tvRow(70, "Late Show"), media_type: "tv", character: "Self", vote_count: 90000, genre_ids: [10767] },
          { ...tvRow(71, "Friends"), media_type: "tv", character: "Will", vote_count: 8000, episode_count: 1 },
          { ...tvRow(71, "Friends"), media_type: "tv", character: "Will (again)", vote_count: 8000 },
          { ...movieRow(72, "Adult Film"), media_type: "movie", adult: true, character: "x" },
        ],
        crew: [{ ...movieRow(73, "Produced Film"), media_type: "movie", job: "Producer", vote_count: 99999 }],
      },
    };
  }
  if (path === "/configuration/countries") return [{ iso_3166_1: "US", english_name: "United States of America" }, { iso_3166_1: "KR", english_name: "South Korea" }];
  // a series with an episode out today, found through "air_date" today
  if (path === "/tv/6") return { ...tvRow(6, "Discovered Show"), last_episode_to_air: { air_date: today(), season_number: 2, episode_number: 5, name: "Out Today", still_path: "/e.jpg" } };
  if (path === "/genre/movie/list") return { genres: [{ id: 28, name: "Action" }, { id: 35, name: "Comedy" }] };
  if (path === "/genre/tv/list") return { genres: [{ id: 18, name: "Drama" }] };
  if (path === "/trending/all/week") return page([{ ...movieRow(1, "Trend Movie"), media_type: "movie" }, { ...tvRow(2, "Trend Show"), media_type: "tv" }, { id: 9, media_type: "person", name: "Someone" }]);
  if (path === "/movie/popular" || path === "/movie/top_rated") return page([movieRow(3, "Popular Movie")]);
  if (path === "/tv/popular" || path === "/tv/top_rated") return page([tvRow(4, "Popular Show")]);
  if (path === "/discover/movie") {
    // New films: out at home in the range (one of them only out on disc again)
    if (url.searchParams.get("with_release_type") === "2|3") return page([movieRow(21, "Opened This Week"), movieRow(17, "In Cinemas Film"), movieRow(20, "Opened Abroad Earlier")]);
    if (url.searchParams.get("with_release_type")) return page([movieRow(5, "Home Today"), movieRow(14, "Old On Disc")]);
    // Trailers: coming soon, then just out
    const from = url.searchParams.get("primary_release_date.gte");
    if (from && from > today()) return page([movieRow(15, "Coming Film", { release_date: dayFromToday(20) }), movieRow(16, "No Trailer Film")]);
    if (from) return page([movieRow(17, "In Cinemas Film", { release_date: dayFromToday(-10) })]);
    return page([movieRow(5, `Discovered ${url.searchParams.get("with_genres") ?? "any"}`)]);
  }
  if (path === "/discover/tv") {
    const from = url.searchParams.get("first_air_date.gte");
    if (from && from > today()) return page([tvRow(18, "Coming Show")]);
    if (from) return page([tvRow(19, "Started Show"), tvRow(6, "Discovered Show")]);
    return page([tvRow(6, "Discovered Show")]);
  }
  if (path === "/movie/5/release_dates") return releases([3, dayFromToday(-40)], [4, today()]);
  if (path === "/movie/14/release_dates") return releases([3, "2018-03-01"], [4, "2018-07-01"], [5, today()]);
  if (path === "/movie/15") return { ...movieRow(15, "Coming Film", { release_date: dayFromToday(20) }), genres: [], videos: trailerVideos("coming1"), release_dates: releases([3, dayFromToday(20)]) };
  if (path === "/movie/16") return { ...movieRow(16, "No Trailer Film"), genres: [], videos: { results: [] } };
  if (path === "/movie/17") {
    return {
      ...movieRow(17, "In Cinemas Film", { release_date: dayFromToday(-10) }), genres: [{ id: 28, name: "Action" }], runtime: 120, vote_count: 50,
      credits: { cast: [], crew: [] }, videos: trailerVideos("cinema1"), recommendations: { results: [] }, "watch/providers": { results: {} },
      release_dates: releases([3, dayFromToday(-10)], [4, dayFromToday(30)]),
    };
  }
  if (path === "/tv/19") return { ...tvRow(19, "Started Show"), first_air_date: dayFromToday(-40), videos: trailerVideos("started1") };
  if (path === "/movie/21") return { ...movieRow(21, "Opened This Week"), release_dates: releases([3, dayFromToday(-3)], [4, dayFromToday(40)]) };
  if (path === "/movie/20") return { ...movieRow(20, "Opened Abroad Earlier"), release_dates: releases([3, dayFromToday(-60)], [3, today()]) };
  if (path === "/tv/18") return { ...tvRow(18, "Coming Show"), first_air_date: dayFromToday(5), videos: trailerVideos("show1") };
  if (path === "/search/multi") return page([{ ...movieRow(7, "Found Movie"), media_type: "movie" }, { ...tvRow(8, "Found Show"), media_type: "tv" }, { id: 287, name: "Found Person", media_type: "person", profile_path: "/p.jpg", known_for_department: "Acting" }]);
  if (path === "/movie/550") {
    return {
      ...movieRow(550, "Fight Club"), imdb_id: "tt0137523", genres: [{ id: 18, name: "Drama" }], tagline: "Mischief.", runtime: 139, vote_count: 30000,
      credits: { cast: [{ id: 287, name: "Brad Pitt", character: "Tyler", profile_path: "/brad.jpg" }], crew: [{ job: "Director", name: "David Fincher" }] },
      videos: { results: [{ site: "YouTube", type: "Teaser", key: "teaser1" }, { site: "YouTube", type: "Trailer", official: true, key: "trailer1", name: "Official Trailer" }] },
      recommendations: { results: [movieRow(13, "Se7en")] },
      "watch/providers": { results: { RW: { link: "https://tmdb.test/watch", flatrate: [{ provider_name: "Netflix", logo_path: "/n.png" }] } } },
    };
  }
  if (path === "/tv/1399") {
    return {
      ...tvRow(1399, "Game of Thrones"), genres: [{ id: 18, name: "Drama" }], status: "Ended", number_of_seasons: 1, number_of_episodes: 10,
      // dated today but not yet aired in its own country: TMDB still calls it "next"
      next_episode_to_air: { air_date: today(), season_number: 1, episode_number: 10, name: "Fire and Blood" },
      seasons: [{ season_number: 0, name: "Specials", episode_count: 3 }, { season_number: 1, name: "Season 1", episode_count: 10, air_date: "2011-04-17" }],
      created_by: [{ name: "D. B. Weiss" }], external_ids: { imdb_id: "tt0944947" }, credits: { cast: [] }, videos: { results: [] }, recommendations: { results: [] }, "watch/providers": { results: {} },
    };
  }
  if (path === "/tv/1399/season/1") {
    return { season_number: 1, name: "Season 1", episodes: [{ episode_number: 1, name: "Winter Is Coming", still_path: "/s1.jpg", vote_average: 8.1 }] };
  }
  return null;
}

function animeAnswer(query, variables) {
  if (query.includes("Staff(id:")) {
    if (variables.id === 404) return { Staff: null };
    return {
      Staff: {
        id: 95075, name: { full: "Mayumi Tanaka", native: "田中真弓" }, image: { large: "https://img.test/mt.jpg" }, description: "A __voice__ actor.<br>From Tokyo.",
        primaryOccupations: ["Voice Actor"], homeTown: "Tokyo", dateOfBirth: { year: 1955, month: 1, day: 15 }, dateOfDeath: {},
        characterMedia: { edges: [
          { characterRole: "MAIN", characters: [{ name: { full: "Luffy" } }], node: { ...animeRow(21, "One Piece"), isAdult: false, type: "ANIME" } },
          { characterRole: "SUPPORTING", characters: [{ name: { full: "Kuririn" } }], node: { ...animeRow(50, "Dragon Ball"), isAdult: false, type: "ANIME" } },
          { characterRole: "MAIN", characters: [{ name: { full: "X" } }], node: { ...animeRow(51, "A Manga"), isAdult: false, type: "MANGA" } },
        ] },
        staffMedia: { edges: [{ staffRole: "Theme Song", node: { ...animeRow(21, "One Piece"), isAdult: false, type: "ANIME" } }] },
      },
    };
  }
  if (query.includes("airingSchedules")) {
    const at = variables.from + 3600;
    return {
      Page: {
        airingSchedules: [
          { episode: 9, airingAt: at, media: { ...animeRow(40, "Airing Today"), isAdult: false, countryOfOrigin: "JP", popularity: 500 } },
          { episode: 8, airingAt: at - 60, media: { ...animeRow(40, "Airing Today"), isAdult: false, countryOfOrigin: "JP", popularity: 500 } },
          { episode: 3, airingAt: at, media: { ...animeRow(41, "Korean Toon"), isAdult: false, countryOfOrigin: "KR", popularity: 100 } },
          { episode: 1, airingAt: at, media: { ...animeRow(42, "Adult Only"), isAdult: true, countryOfOrigin: "JP", popularity: 900 } },
        ],
      },
    };
  }
  if (query.includes("GenreCollection")) return { GenreCollection: ["Action", "Hentai", "Romance"] };
  if (query.includes("Media(id:")) {
    if (variables.id === 404) return { Media: null };
    return {
      Media: {
        ...animeRow(21, "One Piece", { status: "RELEASING", episodes: null, nextAiringEpisode: { episode: 5, airingAt: 1_900_000_000 } }),
        idMal: 21, isAdult: false, duration: 24, season: "FALL", studios: { nodes: [{ name: "Toei" }] }, trailer: { id: "op-trailer", site: "youtube" },
        streamingEpisodes: [{ title: "Episode 2 - The Great Swordsman", thumbnail: "https://img.test/e2.jpg" }],
        characters: { edges: [{ role: "MAIN", node: { name: { full: "Luffy" }, image: { medium: "https://img.test/luffy.jpg" } }, voiceActors: [{ id: 95075, name: { full: "Mayumi Tanaka" } }] }] },
        recommendations: { nodes: [{ mediaRecommendation: { ...animeRow(30, "Naruto"), isAdult: false } }, { mediaRecommendation: { ...animeRow(31, "Adult"), isAdult: true } }] },
      },
    };
  }
  const title = variables.search ? `Search ${variables.search}` : `Anime ${variables.sort?.[0]} ${variables.genre ?? ""}`.trim();
  return { Page: { pageInfo: { currentPage: variables.page ?? 1, lastPage: 3 }, media: [animeRow(21, title)] } };
}

/** A gzipped SRT file in Windows-1252 (as many older subtitles are), with OpenSubtitles' advert in it. */
export const SRT_FILE = gzipSync(Buffer.from(
  "1\r\n00:00:01,000 --> 00:00:03,500\r\nWinter is coming, caf\xe9.\r\n\r\n2\r\n00:00:05,000 --> 00:00:06,000\r\nSupport us and become VIP member\r\nto remove all ads from www.OpenSubtitles.org\r\n",
  "latin1",
));

/** What the fake introdb.app, AniSkip and OpenSubtitles answer: [status, body]. */
function extraAnswer(url) {
  const p = url.pathname;
  if (p === "/introdb/segments") {
    if (url.searchParams.get("imdb_id") !== "tt0944947") return [400, { error: "Invalid query params." }];
    if (url.searchParams.get("episode") === "9") return [503, { error: "down" }];
    if (url.searchParams.get("episode") !== "1") return [200, { intro: null, recap: null, outro: null }];
    return [200, { intro: { start_sec: 60, end_sec: 110.25 }, recap: { start_sec: 0, end_sec: 1 }, outro: { start_sec: 3300, end_sec: 3400 } }];
  }
  if (p === "/aniskip/v2/skip-times/21/1") {
    return [200, { found: true, results: [
      { interval: { startTime: 1310, endTime: 1400 }, skipType: "ed" },
      { interval: { startTime: 3.2, endTime: 93.2 }, skipType: "op" },
      { interval: { startTime: 5, endTime: 95 }, skipType: "mixed-op" },
    ] }];
  }
  if (p.startsWith("/aniskip/")) return [404, { found: false, results: [] }];
  const row = (file, name, extra = {}) => ({
    IDSubtitleFile: String(file), SubFileName: `${name}.srt`, SubFormat: "srt", SubEncoding: "CP1252", LanguageName: "English",
    SubHearingImpaired: "0", SubDownloadsCnt: "10", SubBad: "0", SeriesSeason: "1", SeriesEpisode: "1",
    SubDownloadLink: `https://dl.opensubtitles.org/en/download/src-api/vrf-19ec0c63/filead/${file}.gz`, ...extra,
  });
  if (p === "/opensubtitles/search/episode-1/imdbid-0944947/season-1/sublanguageid-eng") {
    return [200, [
      row(111, "GoT S01E01 HI", { SubHearingImpaired: "1", SubDownloadsCnt: "50" }),
      row(222, "GoT S01E01 WEB", { SubDownloadsCnt: "900" }),
      row(333, "GoT S01E01 ass", { SubFormat: "ass" }),
      row(444, "GoT S01E02 wrong episode", { SeriesEpisode: "2" }),
      row(111, "GoT S01E01 HI again"),
      row(666, "GoT.S01E01.720p-en-forced", { SubDownloadsCnt: "5000" }),
      row(777, "GoT S01E01 signs", { SubForeignPartsOnly: "1", SubDownloadsCnt: "4000" }),
    ]];
  }
  if (p === "/opensubtitles/search/imdbid-0137523/sublanguageid-fre") return [200, [row(555, "Fight Club FR", { LanguageName: "French" })]];
  if (p.startsWith("/opensubtitles/search/")) return [200, []];
  if (p === "/subdl/en/download/src-api/vrf-19ec0c63/filead/222.gz") return [200, SRT_FILE, "application/force-download"];
  if (p === "/subdl/en/download/src-api/vrf-19ec0c63/filead/999.gz") return [200, "<!DOCTYPE html><html>limit</html>", "text/html"];
  return null;
}

/** Starts the fake TMDB + AniList; sets the env before the app reads it. */
async function startFakeSources() {
  const requests = [];
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://fake");
    let body = "";
    for await (const chunk of req) body += chunk;
    requests.push({ method: req.method, url, headers: req.headers, body });
    const send = (status, data) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };
    if (url.pathname.startsWith("/tmdb")) {
      if (req.headers.authorization !== "Bearer test-token") return send(401, { status_message: "Invalid API key" });
      const answer = tmdbAnswer(url.pathname.slice(5), url);
      return answer ? send(200, answer) : send(404, { status_message: "not found" });
    }
    const extra = extraAnswer(url);
    if (extra) {
      const [status, data, type] = extra;
      res.writeHead(status, { "Content-Type": type ?? "application/json" });
      return res.end(Buffer.isBuffer(data) || typeof data === "string" ? data : JSON.stringify(data));
    }
    if (url.pathname === "/anilist") {
      const { query, variables } = JSON.parse(body);
      const data = animeAnswer(query, variables ?? {});
      return data.Media === null || data.Staff === null ? send(404, { data, errors: [{ status: 404 }] }) : send(200, { data });
    }
    send(404, {});
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { server, base, requests };
}

/**
 * Migrates and empties the test database, starts the fake sources and the
 * API on free ports. Call `stop()` in after().
 */
export async function startSuite({ tmdbToken = "test-token" } = {}) {
  const fake = await startFakeSources();
  process.env.TMDB_TOKEN = tmdbToken;
  process.env.TMDB_API_URL = `${fake.base}/tmdb`;
  process.env.TMDB_IMAGE_URL = "https://img.tmdb.test";
  process.env.ANILIST_URL = `${fake.base}/anilist`;

  const { env } = await import("../src/config/env.js");
  assert.match(env.db.name, /_test$/, "tests empty the users table: run them with npm test (DB_NAME=movienest_test)");
  // env was read when first imported: set what this suite needs
  Object.assign(env.tmdb, { token: tmdbToken, apiUrl: `${fake.base}/tmdb`, imageUrl: "https://img.tmdb.test", region: "RW" });
  env.anilistUrl = `${fake.base}/anilist`;
  Object.assign(env, {
    introDbUrl: `${fake.base}/introdb`,
    aniSkipUrl: `${fake.base}/aniskip`,
    openSubtitlesUrl: `${fake.base}/opensubtitles`,
    openSubtitlesDownloadUrl: `${fake.base}/subdl`,
  });

  const { migrate } = await import("../src/db/migrate.js");
  await migrate();
  const { pool } = await import("../src/db/pool.js");
  const { clearCache } = await import("../src/services/cache.js");
  const { default: app } = await import("../src/app.js");

  for (const table of ["watch_events", "watch_progress", "watchlist", "auth_sessions", "users", "app_settings"]) await pool.query(`DELETE FROM ${table}`);
  // the home router, as this computer sees it: tests change it to "leave home"
  const network = await import("../src/services/network.js");
  env.homeRouterMac = "aa:bb:cc:dd:ee:01";
  let router = "aa:bb:cc:dd:ee:01";
  network.setRouterMacReader(async () => router);
  clearCache();

  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  /**
   * fetch against the API: JSON in, { status, body, cookie } out. `from` is the
   * device's address as the website's proxy passes it on (this computer if left out).
   */
  async function call(method, path, { body, cookie, from } = {}) {
    const res = await fetch(baseUrl + path, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...(from ? { "X-Forwarded-For": from } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    const setCookie = res.headers.get("set-cookie");
    return { status: res.status, body: text ? JSON.parse(text) : null, cookie: setCookie ? setCookie.split(";")[0] : null };
  }

  /** Makes the owner (first run) and returns their session cookie. */
  async function owner() {
    const res = await call("POST", "/auth/setup", { body: OWNER });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    return res.cookie;
  }

  return {
    call,
    owner,
    baseUrl,
    pool,
    env,
    clearCache,
    fakeRequests: fake.requests,
    /** Moves this computer to another network (a café) or back home. */
    setRouter(mac) {
      router = mac;
      network.setRouterMacReader(async () => router);
    },
    async stop() {
      await new Promise((resolve) => server.close(resolve));
      await new Promise((resolve) => fake.server.close(resolve));
      await pool.end();
    },
  };
}
