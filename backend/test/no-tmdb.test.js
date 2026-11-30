import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { startSuite } from "./helpers.js";

// Before the TMDB key is added: anime still works, movies and series say what is missing
let s;
let cookie;
before(async () => {
  s = await startSuite({ tmdbToken: "" });
  cookie = await s.owner();
});
after(() => s.stop());

test("home shows anime only, and says TMDB is not set up", async () => {
  const res = await s.call("GET", "/catalog/home", { cookie });
  assert.equal(res.status, 200);
  assert.equal(res.body.tmdbConfigured, false);
  assert.deepEqual(res.body.rows.map((r) => r.key), ["anime", "top-anime"]);
  assert.ok(res.body.hero.length > 0, "anime fills the slides");
});

test("movies answer 503 with what to do; search still finds anime", async () => {
  const res = await s.call("GET", "/catalog/movie/550", { cookie });
  assert.equal(res.status, 503);
  assert.match(res.body.message, /TMDB_TOKEN/);
  const search = await s.call("GET", "/catalog/search?q=luffy", { cookie });
  assert.equal(search.status, 200);
  assert.equal(search.body.anime.length, 1);
  assert.equal(search.body.movies.length, 0);
});

test("a wrong key is reported as such", async () => {
  s.env.tmdb.token = "wrong-token";
  s.clearCache();
  const res = await s.call("GET", "/catalog/movie/550", { cookie });
  assert.equal(res.status, 503);
  assert.match(res.body.message, /refused the key/);
});
