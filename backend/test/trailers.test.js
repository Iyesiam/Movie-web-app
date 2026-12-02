import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { dayFromToday, startSuite, today } from "./helpers.js";

let s;
let cookie;
before(async () => {
  s = await startSuite();
  cookie = await s.owner();
});
after(() => s.stop());

const get = (path) => s.call("GET", path, { cookie });

test("Trailers: coming soon (soonest first) and just out, only titles with a trailer", async () => {
  const res = await get("/catalog/trailers");
  assert.equal(res.status, 200);
  assert.equal(res.body.tmdbConfigured, true);
  assert.deepEqual(res.body.upcoming.map((t) => [t.kind, t.title, t.date]), [["tv", "Coming Show", dayFromToday(5)], ["movie", "Coming Film", dayFromToday(20)]]);
  assert.deepEqual(res.body.upcoming[1].trailer, { key: "coming1", name: "Official Trailer", published: dayFromToday(-3) });
  // newest first; a series without a trailer is left out; the film is still only in cinemas, the series is out
  assert.deepEqual(res.body.released.map((t) => t.title), ["In Cinemas Film", "Started Show"]);
  assert.deepEqual(res.body.released[0].home, { available: false, inCinemas: true, cinemaDate: dayFromToday(-10), homeDate: dayFromToday(30) });
  assert.equal(res.body.released[1].home.available, true);
  assert.equal(res.body.upcoming[0].home, null, "a series not started yet is not out");

  // just out reaches three months back, two pages of films (both pages ask for the same window)
  const recent = s.fakeRequests.filter((r) => r.url.pathname === "/tmdb/discover/movie" && r.url.searchParams.get("primary_release_date.gte") === dayFromToday(-90));
  assert.deepEqual(recent.map((r) => r.url.searchParams.get("page")).sort(), ["1", "2"]);

  const call = s.fakeRequests.findLast((r) => r.url.pathname === "/tmdb/discover/tv" && r.url.searchParams.get("first_air_date.gte") > today());
  assert.equal(call.url.searchParams.get("without_genres"), "10763,10767");
});

test("a film still only in cinemas is held back; one out at home is not", async () => {
  const cinema = await get("/catalog/movie/17");
  assert.equal(cinema.status, 200);
  assert.equal(cinema.body.home.available, false);
  assert.equal(cinema.body.home.inCinemas, true);
  assert.equal(cinema.body.home.homeDate, dayFromToday(30));
  // Fight Club streams somewhere: out
  assert.equal((await get("/catalog/movie/550")).body.home.available, true);
});

test("New films: out at home in the range, not out in cinemas; an old film on disc again is left out", async () => {
  const res = await get("/catalog/new");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.movies.map((t) => [t.title, t.release, t.homeDate]), [["Home Today", "hd", today()]]);
  assert.deepEqual(res.body.hdRange, { from: dayFromToday(-89), to: today() });
  const call = s.fakeRequests.findLast((r) => r.url.pathname === "/tmdb/discover/movie" && r.url.searchParams.get("with_release_type") === "4|5|6");
  assert.equal(call.url.searchParams.get("with_release_type"), "4|5|6");
  // out in HD looks three months back whatever the day asked for, three pages deep
  assert.equal(call.url.searchParams.get("release_date.gte"), dayFromToday(-89));
  assert.equal(call.url.searchParams.get("release_date.lte"), today());
  const pages = s.fakeRequests.filter((r) => r.url.pathname === "/tmdb/discover/movie" && r.url.searchParams.get("with_release_type") === "4|5|6");
  assert.deepEqual([...new Set(pages.map((r) => r.url.searchParams.get("page")))].sort(), ["1", "2", "3"]);
  assert.equal(call.url.searchParams.get("primary_release_date.lte"), null);
});

test("home release rules", async () => {
  const { homeRelease } = await import("../src/services/tmdb.js");
  const rel = (...rows) => ({ results: [{ release_dates: rows.map(([type, day]) => ({ type, release_date: `${day}T00:00:00.000Z` })) }] });
  // long out of cinemas with no digital date on record: out
  assert.equal(homeRelease({ release_date: dayFromToday(-200), release_dates: rel([3, dayFromToday(-200)]) }).available, true);
  // in cinemas for a month, digital date unknown: held back
  assert.deepEqual(homeRelease({ release_date: dayFromToday(-30), release_dates: rel([3, dayFromToday(-30)]) }), { available: false, inCinemas: true, cinemaDate: dayFromToday(-30), homeDate: null });
  // up for pre-order during the cinema run: still held back; to rent: out
  const inCinema = { release_date: dayFromToday(-10), release_dates: rel([3, dayFromToday(-10)]) };
  assert.equal(homeRelease({ ...inCinema, "watch/providers": { results: { CA: { buy: [{ provider_name: "Store" }] } } } }).available, false);
  assert.equal(homeRelease({ ...inCinema, "watch/providers": { results: { US: { rent: [{ provider_name: "Store" }] } } } }).available, true);
  // a streaming film with no cinema run: out
  assert.equal(homeRelease({ release_date: dayFromToday(-2), release_dates: rel([4, dayFromToday(-2)]) }).available, true);
  assert.equal(homeRelease({ release_date: dayFromToday(-2), release_dates: { results: [] } }).available, true);
  // not out anywhere yet
  assert.deepEqual(homeRelease({ release_date: dayFromToday(10), release_dates: rel([3, dayFromToday(10)]) }), { available: false, inCinemas: false, cinemaDate: dayFromToday(10), homeDate: null });
});

test("New, in cinemas: films that opened in cinemas in the range and aren't out at home", async () => {
  // opened 3 days ago: this week, not today; one opened 10 days ago and one that opened abroad two months ago: neither
  assert.deepEqual((await get("/catalog/new")).body.cinemas, []);
  const week = await get("/catalog/new?range=week");
  assert.deepEqual(week.body.cinemas.map((t) => [t.title, t.release, t.homeDate]), [["Opened This Week", "cinema", dayFromToday(40)]]);
  const call = s.fakeRequests.findLast((r) => r.url.pathname === "/tmdb/discover/movie" && r.url.searchParams.get("with_release_type") === "2|3");
  assert.equal(call.url.searchParams.get("release_date.lte"), today());
});
