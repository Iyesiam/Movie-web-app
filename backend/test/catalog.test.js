import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { startSuite } from "./helpers.js";

let s;
let cookie;
before(async () => {
  s = await startSuite();
  cookie = await s.owner();
});
after(() => s.stop());

const get = (path) => s.call("GET", path, { cookie });

test("home: slides and rows from both sources, people left out", async () => {
  const res = await get("/catalog/home");
  assert.equal(res.status, 200);
  assert.equal(res.body.tmdbConfigured, true);
  const keys = res.body.rows.map((r) => r.key);
  assert.deepEqual(keys, ["trending", "anime", "popular-movies", "popular-series", "top-movies", "top-series", "top-anime"]);
  const trending = res.body.rows[0].items;
  assert.deepEqual(trending.map((t) => [t.kind, t.id]), [["movie", 1], ["tv", 2]]);
  assert.deepEqual(trending[0], {
    kind: "movie", id: 1, title: "Trend Movie", overview: "Trend Movie overview",
    poster: "https://img.tmdb.test/w500/p1.jpg", backdrop: "https://img.tmdb.test/w1280/b1.jpg",
    year: 2024, rating: 7.8, genres: ["Action"],
  });
  assert.equal(res.body.hero.length, 2);
  // the token goes in the Authorization header, never in the address
  const tmdbCall = s.fakeRequests.find((r) => r.url.pathname.startsWith("/tmdb"));
  assert.equal(tmdbCall.url.searchParams.has("api_key"), false);
});

test("answers are reused instead of asked again", async () => {
  const before = s.fakeRequests.length;
  await get("/catalog/home");
  assert.equal(s.fakeRequests.length, before);
});

test("browse movies, series and anime with filters", async () => {
  const movies = await get("/catalog/movies?genre=35&sort=rating&page=2");
  assert.equal(movies.status, 200);
  assert.equal(movies.body.items[0].title, "Discovered 35");
  assert.equal(movies.body.pages, 500, "TMDB serves no page past 500");
  assert.deepEqual(movies.body.genres.map((g) => g.name), ["Action", "Comedy"]);
  const call = s.fakeRequests.findLast((r) => r.url.pathname === "/tmdb/discover/movie");
  assert.equal(call.url.searchParams.get("sort_by"), "vote_average.desc");
  assert.equal(call.url.searchParams.get("page"), "2");

  const series = await get("/catalog/series?year=2022");
  assert.equal(series.body.items[0].kind, "tv");

  const anime = await get("/catalog/anime?genre=Romance&sort=newest");
  assert.equal(anime.body.items[0].title, "Anime START_DATE_DESC Romance");
  assert.equal(anime.body.items[0].overview, "One Piece is\ngreat & fun".replace("One Piece", "Anime START_DATE_DESC Romance"));
  assert.ok(!anime.body.genres.some((g) => g.name === "Hentai"), "adult genres are never offered");

  assert.equal((await get("/catalog/movies?page=0")).status, 400);
  assert.equal((await get("/catalog/movies?year=1700")).status, 400);
});

test("search covers movies, series, anime and people", async () => {
  const res = await get("/catalog/search?q=found");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.movies.map((t) => t.title), ["Found Movie"]);
  assert.deepEqual(res.body.series.map((t) => t.title), ["Found Show"]);
  assert.deepEqual(res.body.anime.map((t) => t.title), ["Search found"]);
  assert.deepEqual(res.body.people, [{ source: "tmdb", id: 287, name: "Found Person", photo: "https://img.tmdb.test/w185/p.jpg", knownFor: "Acting" }]);
  assert.equal((await get("/catalog/search?q=")).status, 400);
});

test("a movie's page: trailer, cast, director, where to watch, similar", async () => {
  const res = await get("/catalog/movie/550");
  assert.equal(res.status, 200);
  const m = res.body;
  assert.equal(m.title, "Fight Club");
  assert.deepEqual(m.genres, ["Drama"]);
  assert.equal(m.runtime, 139);
  assert.deepEqual(m.directors, ["David Fincher"]);
  assert.deepEqual(m.trailer, { key: "trailer1", name: "Official Trailer", published: null }, "the official trailer beats a teaser");
  assert.equal(m.cast[0].photo, "https://img.tmdb.test/w185/brad.jpg");
  assert.deepEqual(m.providers.stream, [{ name: "Netflix", logo: "https://img.tmdb.test/w92/n.png" }]);
  assert.equal(m.similar[0].title, "Se7en");

  assert.equal((await get("/catalog/movie/999")).status, 404);
  assert.equal((await get("/catalog/movie/abc")).status, 400);
});

test("a series: seasons with specials last, and a season's episodes", async () => {
  const res = await get("/catalog/tv/1399");
  assert.deepEqual(res.body.seasons.map((x) => x.number), [1, 0]);
  const season = await get("/catalog/tv/1399/season/1");
  assert.equal(season.body.episodes[0].name, "Winter Is Coming");
  assert.equal(season.body.episodes[0].still, "https://img.tmdb.test/w300/s1.jpg");
});

test("an anime: episodes out so far, names where known, no adult recommendations", async () => {
  const res = await get("/catalog/anime/21");
  assert.equal(res.status, 200);
  const a = res.body;
  assert.equal(a.kind, "anime");
  assert.equal(a.episodes, 4, "episode 5 airs next, so 4 are out");
  assert.equal(a.episodeList.length, 4);
  assert.equal(a.episodeList[1].name, "The Great Swordsman");
  assert.equal(a.episodeList[0].name, "Episode 1");
  assert.equal(a.rating, 8.6);
  assert.deepEqual(a.trailer, { key: "op-trailer", name: "Trailer" });
  assert.deepEqual(a.similar.map((t) => t.title), ["Naruto"]);
  assert.equal((await get("/catalog/anime/404")).status, 404);
});

test("an actor's page: known roles first, cameos last, one row per title, nothing adult", async () => {
  const film = await get("/catalog/movie/550");
  assert.deepEqual(film.body.cast[0].person, { source: "tmdb", id: 287 }, "the cast can be clicked");
  const res = await get("/catalog/person/287");
  assert.equal(res.status, 200);
  assert.equal(res.body.name, "Brad Pitt");
  assert.equal(res.body.photo, "https://img.tmdb.test/h632/brad.jpg");
  assert.deepEqual(
    res.body.credits.map((c) => [c.title, c.role]),
    [["Fight Club", "Tyler"], ["Friends", "Will, Will (again)"], ["Late Show", "Self"]],
    "an actor's crew jobs are left out; the talk show goes last",
  );
  assert.equal((await get("/catalog/person/abc")).status, 400);
});

test("a voice actor's page from an anime's characters", async () => {
  const op = await get("/catalog/anime/21");
  assert.deepEqual(op.body.cast[0], { name: "Luffy", role: "Main · voiced by Mayumi Tanaka", photo: "https://img.test/luffy.jpg", person: { source: "anilist", id: 95075 } });
  const res = await get("/catalog/staff/95075");
  assert.equal(res.status, 200);
  assert.equal(res.body.biography, "A voice actor.\nFrom Tokyo.");
  assert.equal(res.body.birthday, "1955-01-15");
  assert.deepEqual(res.body.credits.map((c) => [c.title, c.role]), [["One Piece", "Luffy, Theme Song"], ["Dragon Ball", "Kuririn"]], "anime only, one row each");
  assert.equal((await get("/catalog/staff/404")).status, 404);
});
