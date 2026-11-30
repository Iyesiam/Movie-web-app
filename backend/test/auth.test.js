import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { OWNER, PASSWORD, startSuite } from "./helpers.js";

let s;
before(async () => (s = await startSuite()));
after(() => s.stop());

test("a fresh install asks for setup, and only the first account can be made", async () => {
  assert.deepEqual((await s.call("GET", "/auth/status")).body, { needsSetup: true, tmdbConfigured: true, guestAccess: false, selfSignup: false, joinHint: null, onThisComputer: true });

  const weak = await s.call("POST", "/auth/setup", { body: { ...OWNER, password: "short" } });
  assert.equal(weak.status, 400);
  assert.match(weak.body.message, /at least 10/);

  const cookie = await s.owner();
  assert.ok(cookie.startsWith("authToken="));
  assert.equal((await s.call("GET", "/auth/status")).body.needsSetup, false);

  const second = await s.call("POST", "/auth/setup", { body: { ...OWNER, email: "intruder@movienest.test" } });
  assert.equal(second.status, 403);

  const me = await s.call("GET", "/auth/me", { cookie });
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, OWNER.email);
  // the password hash never leaves the server
  assert.equal(JSON.stringify(me.body).includes("passwordHash"), false);
});

test("sign in, wrong password, sign out", async () => {
  const wrong = await s.call("POST", "/auth/login", { body: { email: OWNER.email, password: "not-the-password" } });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.message, "Wrong email or password");
  const unknown = await s.call("POST", "/auth/login", { body: { email: "nobody@movienest.test", password: PASSWORD } });
  assert.equal(unknown.status, 401);

  const ok = await s.call("POST", "/auth/login", { body: { email: OWNER.email.toUpperCase(), password: PASSWORD } });
  assert.equal(ok.status, 200);
  assert.equal((await s.call("GET", "/auth/me", { cookie: ok.cookie })).status, 200);

  assert.equal((await s.call("POST", "/auth/logout", { cookie: ok.cookie })).status, 204);
  assert.equal((await s.call("GET", "/auth/me", { cookie: ok.cookie })).status, 401);
});

test("the catalogue and the library need a session", async () => {
  for (const path of ["/catalog/home", "/catalog/movie/550", "/catalog/anime/21", "/library/watchlist", "/library/stats"]) {
    assert.equal((await s.call("GET", path)).status, 401, path);
  }
});
