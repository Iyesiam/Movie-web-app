import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { startSuite, today } from "./helpers.js";

let s;
let cookie;
before(async () => {
  s = await startSuite();
  cookie = await s.owner();
});
after(() => s.stop());

const get = (path, c = cookie) => s.call("GET", path, { cookie: c });

test("New: today's episodes and films, followed titles first", async () => {
  // Game of Thrones is on the list; its episode dated today is still "next" at TMDB
  await s.call("POST", "/library/watchlist", { cookie, body: { kind: "tv", id: 1399, title: "Game of Thrones" } });
  const res = await get("/catalog/new");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.range, { name: "today", from: today(), to: today() });

  assert.deepEqual(res.body.following.map((t) => [t.kind, t.id, t.episode?.number]), [["tv", 1399, 10]]);
  assert.deepEqual(res.body.series.map((t) => t.title), ["Discovered Show"]);
  assert.deepEqual(res.body.series[0].episode, { season: 2, number: 5, name: "Out Today", still: "https://img.tmdb.test/w300/e.jpg", date: today() });
  // each anime once, its newest episode; adult titles never
  assert.deepEqual(res.body.anime.map((t) => [t.title, t.episode.number]), [["Airing Today", 9], ["Korean Toon", 3]]);
  assert.equal(res.body.movies.length, 1);

  // news and talk shows are left out of series
  const call = s.fakeRequests.findLast((r) => r.url.pathname === "/tmdb/discover/tv");
  assert.equal(call.url.searchParams.get("air_date.gte"), today());
  assert.equal(call.url.searchParams.get("without_genres"), "10763,10767");
});

test("New: yesterday and this week, by country; guests get no 'from your list'", async () => {
  const week = await get("/catalog/new?range=week&country=kr");
  assert.equal(week.status, 200);
  assert.deepEqual(week.body.anime.map((t) => t.title), ["Korean Toon"]);
  const call = s.fakeRequests.findLast((r) => r.url.pathname === "/tmdb/discover/movie");
  assert.equal(call.url.searchParams.get("with_origin_country"), "KR");
  assert.notEqual(week.body.range.from, week.body.range.to);

  assert.equal((await get("/catalog/new?range=month")).status, 400);
  assert.equal((await get("/catalog/new?country=Korea")).status, 400);

  await s.call("PUT", "/household/guest-access", { cookie, body: { enabled: true } });
  const guest = (await s.call("POST", "/auth/guest")).cookie;
  const asGuest = await get("/catalog/new", guest);
  assert.equal(asGuest.status, 200);
  assert.deepEqual(asGuest.body.following, []);
});

test("browse by country of origin", async () => {
  const movies = await get("/catalog/movies?country=KR");
  assert.equal(movies.status, 200);
  assert.deepEqual(movies.body.countries.map((c) => c.id), ["KR", "US"], "sorted by name");
  assert.equal(s.fakeRequests.findLast((r) => r.url.pathname === "/tmdb/discover/movie").url.searchParams.get("with_origin_country"), "KR");
  const anime = await get("/catalog/anime?country=KR");
  assert.deepEqual(anime.body.countries.map((c) => c.id), ["JP", "KR", "CN", "TW"]);
  const sent = JSON.parse(s.fakeRequests.findLast((r) => r.url.pathname === "/anilist" && r.body.includes("countryOfOrigin")).body);
  assert.equal(sent.variables.country, "KR");
});
