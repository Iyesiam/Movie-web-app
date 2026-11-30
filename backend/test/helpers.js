// Shared setup for the integration tests. `npm test` points them at a separate
// database (DB_NAME=movienest_test), which is created, migrated and emptied
// here. TMDB and AniList are replaced by a small fake server on this machine,
// so the tests need neither the internet nor a real key.
import assert from "node:assert/strict";
import http from "node:http";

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

/** What the fake TMDB answers, by path. `requests` records every call. */
function tmdbAnswer(path, url) {
  if (path === "/genre/movie/list") return { genres: [{ id: 28, name: "Action" }, { id: 35, name: "Comedy" }] };
  if (path === "/genre/tv/list") return { genres: [{ id: 18, name: "Drama" }] };
  if (path === "/trending/all/week") return page([{ ...movieRow(1, "Trend Movie"), media_type: "movie" }, { ...tvRow(2, "Trend Show"), media_type: "tv" }, { id: 9, media_type: "person", name: "Someone" }]);
  if (path === "/movie/popular" || path === "/movie/top_rated") return page([movieRow(3, "Popular Movie")]);
  if (path === "/tv/popular" || path === "/tv/top_rated") return page([tvRow(4, "Popular Show")]);
  if (path === "/discover/movie") return page([movieRow(5, `Discovered ${url.searchParams.get("with_genres") ?? "any"}`)]);
  if (path === "/discover/tv") return page([tvRow(6, "Discovered Show")]);
  if (path === "/search/multi") return page([{ ...movieRow(7, "Found Movie"), media_type: "movie" }, { ...tvRow(8, "Found Show"), media_type: "tv" }]);
  if (path === "/movie/550") {
    return {
      ...movieRow(550, "Fight Club"), genres: [{ id: 18, name: "Drama" }], tagline: "Mischief.", runtime: 139, vote_count: 30000,
      credits: { cast: [{ name: "Brad Pitt", character: "Tyler", profile_path: "/brad.jpg" }], crew: [{ job: "Director", name: "David Fincher" }] },
      videos: { results: [{ site: "YouTube", type: "Teaser", key: "teaser1" }, { site: "YouTube", type: "Trailer", official: true, key: "trailer1", name: "Official Trailer" }] },
      recommendations: { results: [movieRow(13, "Se7en")] },
      "watch/providers": { results: { RW: { link: "https://tmdb.test/watch", flatrate: [{ provider_name: "Netflix", logo_path: "/n.png" }] } } },
    };
  }
  if (path === "/tv/1399") {
    return {
      ...tvRow(1399, "Game of Thrones"), genres: [{ id: 18, name: "Drama" }], status: "Ended", number_of_seasons: 1, number_of_episodes: 10,
      seasons: [{ season_number: 0, name: "Specials", episode_count: 3 }, { season_number: 1, name: "Season 1", episode_count: 10, air_date: "2011-04-17" }],
      created_by: [{ name: "D. B. Weiss" }], credits: { cast: [] }, videos: { results: [] }, recommendations: { results: [] }, "watch/providers": { results: {} },
    };
  }
  if (path === "/tv/1399/season/1") {
    return { season_number: 1, name: "Season 1", episodes: [{ episode_number: 1, name: "Winter Is Coming", still_path: "/s1.jpg", vote_average: 8.1 }] };
  }
  return null;
}

function animeAnswer(query, variables) {
  if (query.includes("GenreCollection")) return { GenreCollection: ["Action", "Hentai", "Romance"] };
  if (query.includes("Media(id:")) {
    if (variables.id === 404) return { Media: null };
    return {
      Media: {
        ...animeRow(21, "One Piece", { status: "RELEASING", episodes: null, nextAiringEpisode: { episode: 5, airingAt: 1_900_000_000 } }),
        isAdult: false, duration: 24, season: "FALL", studios: { nodes: [{ name: "Toei" }] }, trailer: { id: "op-trailer", site: "youtube" },
        streamingEpisodes: [{ title: "Episode 2 - The Great Swordsman", thumbnail: "https://img.test/e2.jpg" }],
        characters: { edges: [{ role: "MAIN", node: { name: { full: "Luffy" }, image: { medium: "https://img.test/luffy.jpg" } } }] },
        recommendations: { nodes: [{ mediaRecommendation: { ...animeRow(30, "Naruto"), isAdult: false } }, { mediaRecommendation: { ...animeRow(31, "Adult"), isAdult: true } }] },
      },
    };
  }
  const title = variables.search ? `Search ${variables.search}` : `Anime ${variables.sort?.[0]} ${variables.genre ?? ""}`.trim();
  return { Page: { pageInfo: { currentPage: variables.page ?? 1, lastPage: 3 }, media: [animeRow(21, title)] } };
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
    if (url.pathname === "/anilist") {
      const { query, variables } = JSON.parse(body);
      const data = animeAnswer(query, variables ?? {});
      return data.Media === null ? send(404, { data: { Media: null }, errors: [{ status: 404 }] }) : send(200, { data });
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
