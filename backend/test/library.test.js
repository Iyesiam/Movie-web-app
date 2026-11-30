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

const call = (method, path, body) => s.call(method, path, { cookie, body });
const fightClub = { kind: "movie", id: 550, title: "Fight Club", poster: "https://img.test/p.jpg", backdrop: "https://img.test/b.jpg", year: 1999, rating: 8.4 };
const onePiece = { kind: "anime", id: 21, title: "One Piece", poster: "https://img.test/op.jpg", year: 1999, rating: 8.7 };

test("my list: add, add again, list, remove", async () => {
  assert.equal((await call("POST", "/library/watchlist", fightClub)).status, 201);
  assert.equal((await call("POST", "/library/watchlist", { ...fightClub, title: "Fight Club (1999)" })).status, 201);
  await call("POST", "/library/watchlist", onePiece);

  const list = await call("GET", "/library/watchlist");
  assert.equal(list.body.items.length, 2, "adding twice keeps one row");
  assert.equal(list.body.items.find((t) => t.id === 550).title, "Fight Club (1999)");

  assert.deepEqual((await call("GET", "/library/title/movie/550")).body, { inList: true, progress: null });
  assert.equal((await call("DELETE", "/library/watchlist/movie/550")).status, 200);
  assert.equal((await call("DELETE", "/library/watchlist/movie/550")).status, 404);
  assert.equal((await call("GET", "/library/title/movie/550")).body.inList, false);
});

test("bad titles are refused", async () => {
  assert.equal((await call("POST", "/library/watchlist", { ...fightClub, kind: "book" })).status, 400);
  assert.equal((await call("POST", "/library/watchlist", { ...fightClub, title: "" })).status, 400);
  // a picture address that is not https is dropped, not stored
  await call("POST", "/library/watchlist", { ...fightClub, poster: "javascript:alert(1)" });
  const saved = (await call("GET", "/library/watchlist")).body.items.find((t) => t.id === 550);
  assert.equal(saved.poster, null);
});

test("plays: continue watching keeps the last episode, reloads are not counted twice", async () => {
  const play = (episode) => call("POST", "/library/progress", { ...onePiece, episode, episodeCount: 1100, genres: ["Action", "Adventure"] });
  assert.equal((await play(1)).body.counted, true);
  assert.equal((await play(1)).body.counted, false, "same episode again within 30 minutes");
  assert.equal((await play(2)).body.counted, true);
  await call("POST", "/library/progress", { ...fightClub, genres: ["Drama"] });

  const series = { kind: "tv", id: 1399, title: "Game of Thrones", season: 1, episode: 3, genres: ["Drama"] };
  assert.equal((await call("POST", "/library/progress", { ...series, season: undefined })).status, 400, "a series needs a season");
  await call("POST", "/library/progress", series);

  const progress = (await call("GET", "/library/progress")).body.items;
  assert.deepEqual(progress.map((p) => p.id).sort((a, b) => a - b), [21, 550, 1399]);
  const op = progress.find((p) => p.id === 21);
  assert.equal(op.episode, 2);
  assert.equal(op.season, null);
  assert.equal(progress.find((p) => p.id === 550).episode, null, "a movie has no episode");

  assert.equal((await call("DELETE", "/library/progress/anime/21")).status, 204);
  assert.ok(!(await call("GET", "/library/progress")).body.items.some((p) => p.id === 21));
  await play(3);
  assert.ok((await call("GET", "/library/progress")).body.items.some((p) => p.id === 21), "watching again brings it back");
  assert.equal((await call("GET", "/library/title/anime/21")).body.progress.episode, 3);
});

test("dashboard numbers", async () => {
  const stats = (await call("GET", "/library/stats")).body;
  assert.equal(stats.plays, 5);
  assert.equal(stats.titles, 3);
  assert.equal(stats.lastWeek, 5);
  assert.deepEqual(stats.byKind, [
    { kind: "movie", plays: 1, titles: 1 },
    { kind: "tv", plays: 1, titles: 1 },
    { kind: "anime", plays: 3, titles: 1 },
  ]);
  assert.equal(stats.months.length, 12);
  assert.deepEqual(stats.months.at(-1).anime, 3);
  assert.deepEqual(stats.genres.slice(0, 2), [{ name: "Action", plays: 3 }, { name: "Adventure", plays: 3 }]);
  assert.equal(stats.listed, 2);
});
