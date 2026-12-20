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

test("details carry the ids the skip times and second player go by", async () => {
  assert.equal((await get("/catalog/movie/550")).body.imdbId, "tt0137523");
  assert.equal((await get("/catalog/tv/1399")).body.imdbId, "tt0944947");
  assert.equal((await get("/catalog/anime/21")).body.malId, 21);
});

test("series skips: recap, intro and credits from introdb.app by IMDb id, too-short parts left out", async () => {
  const res = await get("/playback/skips/tv/1399?season=1&episode=1");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, {
    status: "found",
    segments: [
      { type: "intro", start: 60, end: 110.3 },
      { type: "credits", start: 3300, end: 3400 },
    ],
  });
  const call = s.fakeRequests.findLast((r) => r.url.pathname === "/introdb/segments");
  assert.equal(call.url.searchParams.get("imdb_id"), "tt0944947");
  assert.equal(call.url.searchParams.get("season"), "1");

  const none = await get("/playback/skips/tv/1399?season=1&episode=2");
  assert.deepEqual(none.body, { status: "none", segments: [] });
});

test("series skips: a service that is down says so and is asked again next time", async () => {
  const first = await get("/playback/skips/tv/1399?season=1&episode=9");
  assert.deepEqual(first.body, { status: "unavailable", segments: [] });
  const asked = s.fakeRequests.length;
  await get("/playback/skips/tv/1399?season=1&episode=9");
  assert.ok(s.fakeRequests.length > asked);
});

test("anime skips: AniSkip by MyAnimeList id, one intro, in playing order", async () => {
  const res = await get("/playback/skips/anime/21?episode=1");
  assert.deepEqual(res.body, {
    status: "found",
    segments: [
      { type: "intro", start: 3.2, end: 93.2 },
      { type: "credits", start: 1310, end: 1400 },
    ],
  });
  // AniSkip answers 404 for an episode nobody marked
  assert.deepEqual((await get("/playback/skips/anime/21?episode=2")).body, { status: "none", segments: [] });
});

test("skips: films have none; a missing episode is refused", async () => {
  assert.deepEqual((await get("/playback/skips/movie/550")).body, { status: "none", segments: [] });
  assert.equal((await get("/playback/skips/tv/1399?season=1")).status, 400);
  assert.equal((await get("/playback/skips/book/1?episode=1")).status, 400);
});

test("subtitles: this episode's SRT files only, one each, whole-dialogue files first, then most downloaded", async () => {
  const res = await get("/playback/subtitles/tv/1399?season=1&episode=1&lang=eng");
  assert.equal(res.status, 200);
  assert.equal(res.body.supported, true);
  assert.deepEqual(res.body.files, [
    { id: "19ec0c63.222.CP1252", name: "GoT S01E01 WEB", language: "English", hearingImpaired: false, forced: false, downloads: 900 },
    { id: "19ec0c63.111.CP1252", name: "GoT S01E01 HI", language: "English", hearingImpaired: true, forced: false, downloads: 50 },
    // signs-only files last, however popular
    { id: "19ec0c63.666.CP1252", name: "GoT.S01E01.720p-en-forced", language: "English", hearingImpaired: false, forced: true, downloads: 5000 },
    { id: "19ec0c63.777.CP1252", name: "GoT S01E01 signs", language: "English", hearingImpaired: false, forced: true, downloads: 4000 },
  ]);
  const search = s.fakeRequests.findLast((r) => r.url.pathname.startsWith("/opensubtitles/"));
  assert.equal(search.headers["user-agent"], "TemporaryUserAgent");

  const film = await get("/playback/subtitles/movie/550?lang=fre");
  assert.deepEqual(film.body.files.map((f) => f.language), ["French"]);
  assert.deepEqual((await get("/playback/subtitles/movie/550?lang=xx")).status, 400);
});

test("subtitles: anime aren't searched (a file from the computer is used instead)", async () => {
  assert.deepEqual((await get("/playback/subtitles/anime/21?episode=1")).body, { supported: false, files: [] });
});

test("subtitle file: unpacked and turned into UTF-8 text", async () => {
  const res = await fetch(`${s.baseUrl}/playback/subtitles/file/19ec0c63.222.CP1252`, { headers: { Cookie: cookie } });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /^text\/plain; charset=utf-8/);
  const text = await res.text();
  assert.match(text, /Winter is coming, café\./);
  assert.match(text, /00:00:01,000 --> 00:00:03,500/);
});

test("subtitle file: a forged id, a download limit page and signed-out use are refused", async () => {
  assert.equal((await get("/playback/subtitles/file/..%2F..%2Fetc.1.UTF-8")).status, 400);
  assert.equal((await get("/playback/subtitles/file/19ec0c63.999.UTF-8")).status, 503);
  assert.equal((await s.call("GET", "/playback/skips/anime/21?episode=1")).status, 401);
});
