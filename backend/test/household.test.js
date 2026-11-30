import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { OWNER, PASSWORD, startSuite } from "./helpers.js";

let s;
let owner;
before(async () => {
  s = await startSuite();
});
after(() => s.stop());

const PHONE = "192.168.1.40"; // a roommate's phone on the home Wi-Fi
const ROOMMATE = { fullName: "Roommate", email: "roommate@movienest.test", password: PASSWORD };

test("the owner's account can only be made on the computer itself", async () => {
  const fromPhone = await s.call("POST", "/auth/setup", { body: OWNER, from: PHONE });
  assert.equal(fromPhone.status, 403);
  assert.match(fromPhone.body.message, /computer it runs on/);
  assert.equal((await s.call("GET", "/auth/status", { from: PHONE })).body.onThisComputer, false);
  owner = await s.owner();
});

test("home Wi-Fi only: other devices get in at home, not from elsewhere", async () => {
  assert.equal((await s.call("GET", "/auth/status", { from: PHONE })).status, 200);
  // an address that is not a home network's
  const outside = await s.call("GET", "/auth/status", { from: "41.186.10.20" });
  assert.equal(outside.status, 403);
  assert.equal(outside.body.code, "not_home");

  // this computer joins a café's Wi-Fi: devices there are refused, the computer itself is not
  s.setRouter("11:22:33:44:55:66");
  assert.equal((await s.call("GET", "/auth/status", { from: PHONE })).status, 403);
  assert.equal((await s.call("GET", "/auth/status")).status, 200);
  s.setRouter("aa:bb:cc:dd:ee:01");
  assert.equal((await s.call("GET", "/auth/status", { from: PHONE })).status, 200);
});

test("the owner adds a roommate, who gets their own list", async () => {
  const add = await s.call("POST", "/household/members", { cookie: owner, body: ROOMMATE });
  assert.equal(add.status, 201);
  assert.equal((await s.call("POST", "/household/members", { cookie: owner, body: ROOMMATE })).status, 409, "same email twice");

  const login = await s.call("POST", "/auth/login", { body: { email: ROOMMATE.email, password: PASSWORD }, from: PHONE });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.role, "member");
  const mate = login.cookie;

  await s.call("POST", "/library/watchlist", { cookie: mate, from: PHONE, body: { kind: "movie", id: 550, title: "Fight Club" } });
  assert.equal((await s.call("GET", "/library/watchlist", { cookie: mate, from: PHONE })).body.items.length, 1);
  assert.equal((await s.call("GET", "/library/watchlist", { cookie: owner })).body.items.length, 0, "lists are each person's own");

  // a member cannot run the household
  assert.equal((await s.call("GET", "/household", { cookie: mate, from: PHONE })).status, 403);

  const overview = (await s.call("GET", "/household", { cookie: owner })).body;
  assert.deepEqual(overview.members.map((m) => m.email), [ROOMMATE.email]);
  assert.deepEqual(overview.homeNetwork, { configured: true, onHomeNow: true });

  // a new password signs them out; removing them deletes their list
  const id = overview.members[0].id;
  assert.equal((await s.call("PUT", `/household/members/${id}/password`, { cookie: owner, body: { password: "another-password-1" } })).status, 204);
  assert.equal((await s.call("GET", "/auth/me", { cookie: mate, from: PHONE })).status, 401);
  assert.equal((await s.call("DELETE", `/household/members/${id}`, { cookie: owner })).status, 204);
  const [[{ left }]] = await s.pool.query("SELECT COUNT(*) AS `left` FROM watchlist");
  assert.equal(Number(left), 0);
});

test("guests: only when switched on, keep nothing, and are sent out when it is switched off", async () => {
  const closed = await s.call("POST", "/auth/guest", { from: PHONE });
  assert.equal(closed.status, 403);
  assert.match(closed.body.message, /Guest access is off/);

  await s.call("PUT", "/household/guest-access", { cookie: owner, body: { enabled: true } });
  assert.equal((await s.call("GET", "/auth/status", { from: PHONE })).body.guestAccess, true);

  const visit = await s.call("POST", "/auth/guest", { from: PHONE });
  assert.equal(visit.status, 201);
  const guest = visit.cookie;
  const me = await s.call("GET", "/auth/me", { cookie: guest, from: PHONE });
  assert.deepEqual(me.body.user, { id: me.body.user.id, email: null, fullName: "Guest", role: "guest" });

  // they can browse and watch
  assert.equal((await s.call("GET", "/catalog/movie/550", { cookie: guest, from: PHONE })).status, 200);
  const play = await s.call("POST", "/library/progress", { cookie: guest, from: PHONE, body: { kind: "movie", id: 550, title: "Fight Club" } });
  assert.deepEqual(play.body, { counted: false });
  const add = await s.call("POST", "/library/watchlist", { cookie: guest, from: PHONE, body: { kind: "movie", id: 550, title: "Fight Club" } });
  assert.equal(add.status, 403);
  assert.equal((await s.call("GET", "/library/progress", { cookie: guest, from: PHONE })).body.items.length, 0);

  // the guest account can never sign in with a password, and is not a household member
  assert.equal((await s.call("POST", "/auth/login", { body: { email: "guest@movienest.local", password: PASSWORD } })).status, 401);
  assert.equal((await s.call("GET", "/household", { cookie: owner })).body.members.length, 0);

  await s.call("PUT", "/household/guest-access", { cookie: owner, body: { enabled: false } });
  assert.equal((await s.call("GET", "/auth/me", { cookie: guest, from: PHONE })).status, 401, "switching off sends guests out");
  assert.equal((await s.call("PUT", "/household/guest-access", { cookie: owner, body: { enabled: "yes" } })).status, 400);
});

test("people make their own account with the household code, and only with it", async () => {
  const person = { fullName: "New Roommate", email: "new@movienest.test", password: PASSWORD };
  const off = await s.call("POST", "/auth/join", { from: PHONE, body: { ...person, code: "anything" } });
  assert.equal(off.status, 403);
  assert.match(off.body.message, /switched off/);
  assert.equal((await s.call("GET", "/auth/status", { from: PHONE })).body.selfSignup, false);

  assert.equal((await s.call("PUT", "/household/join-code", { cookie: owner, body: { code: "short" } })).status, 400);
  assert.equal((await s.call("PUT", "/household/join-code", { cookie: owner, body: { code: "home-wifi-pass" } })).status, 200);
  const status = (await s.call("GET", "/auth/status", { from: PHONE })).body;
  assert.equal(status.selfSignup, true);
  assert.equal(status.joinHint, "household code");
  // only a hash is stored
  const [[stored]] = await s.pool.query("SELECT value FROM app_settings WHERE name = 'join_code_hash'");
  assert.notEqual(stored.value, "home-wifi-pass");

  const wrong = await s.call("POST", "/auth/join", { from: PHONE, body: { ...person, code: "guess-guess" } });
  assert.equal(wrong.status, 403);
  assert.equal(wrong.body.message, "That isn't the household code.");

  const joined = await s.call("POST", "/auth/join", { from: PHONE, body: { ...person, code: "home-wifi-pass" } });
  assert.equal(joined.status, 201);
  assert.equal(joined.body.user.role, "member");
  assert.equal((await s.call("GET", "/auth/me", { cookie: joined.cookie, from: PHONE })).status, 200);
  assert.ok((await s.call("GET", "/household", { cookie: owner })).body.members.some((m) => m.email === person.email), "the owner sees them");
  assert.equal((await s.call("POST", "/auth/join", { from: PHONE, body: { ...person, code: "home-wifi-pass" } })).status, 409, "same email twice");

  // reading the Mac's Wi-Fi passwords is only for the owner, on the Mac
  assert.equal((await s.call("GET", "/household/networks", { cookie: joined.cookie, from: PHONE })).status, 403);
  assert.equal((await s.call("POST", "/household/join-code/wifi", { cookie: owner, from: PHONE, body: { network: "x" } })).status, 403);

  await s.call("DELETE", "/household/join-code", { cookie: owner });
  assert.equal((await s.call("POST", "/auth/join", { from: PHONE, body: { ...person, email: "later@movienest.test", code: "home-wifi-pass" } })).status, 403);
});

test("forgot password: the household code, two matching passwords, then signed in; other devices signed out", async () => {
  const mate = { fullName: "Reset Mate", email: "reset@movienest.test", password: PASSWORD };
  const off = await s.call("POST", "/auth/reset-password", { from: PHONE, body: { email: mate.email, code: "x", password: "brand-new-pass", confirm: "brand-new-pass" } });
  assert.equal(off.status, 403);
  assert.match(off.body.message, /Ask the owner/);

  await s.call("PUT", "/household/join-code", { cookie: owner, body: { code: "home-wifi-pass" } });
  await s.call("POST", "/household/members", { cookie: owner, body: mate });
  const oldSession = (await s.call("POST", "/auth/login", { from: PHONE, body: { email: mate.email, password: PASSWORD } })).cookie;

  const body = { email: mate.email, code: "home-wifi-pass", password: "brand-new-pass", confirm: "brand-new-pass" };
  assert.equal((await s.call("POST", "/auth/reset-password", { from: PHONE, body: { ...body, confirm: "something-else" } })).status, 400);
  assert.equal((await s.call("POST", "/auth/reset-password", { from: PHONE, body: { ...body, password: "short", confirm: "short" } })).status, 400);
  const wrongCode = await s.call("POST", "/auth/reset-password", { from: PHONE, body: { ...body, code: "nope-nope" } });
  const unknown = await s.call("POST", "/auth/reset-password", { from: PHONE, body: { ...body, email: "nobody@movienest.test" } });
  assert.equal(wrongCode.status, 403);
  assert.equal(unknown.body.message, wrongCode.body.message, "an unknown email and a wrong code answer the same");

  const done = await s.call("POST", "/auth/reset-password", { from: PHONE, body });
  assert.equal(done.status, 200);
  assert.equal(done.body.user.email, mate.email);
  assert.equal((await s.call("GET", "/auth/me", { cookie: done.cookie, from: PHONE })).status, 200, "signed in straight away");
  assert.equal((await s.call("GET", "/auth/me", { cookie: oldSession, from: PHONE })).status, 401, "other devices are signed out");
  assert.equal((await s.call("POST", "/auth/login", { from: PHONE, body: { email: mate.email, password: PASSWORD } })).status, 401, "the old password no longer works");
  assert.equal((await s.call("POST", "/auth/login", { from: PHONE, body: { email: mate.email, password: "brand-new-pass" } })).status, 200);

  // the owner: only on the computer itself
  const ownerBody = { email: "owner@movienest.test", code: "home-wifi-pass", password: "owner-new-pass", confirm: "owner-new-pass" };
  const fromPhone = await s.call("POST", "/auth/reset-password", { from: PHONE, body: ownerBody });
  assert.equal(fromPhone.status, 403);
  assert.match(fromPhone.body.message, /computer MovieNest runs on/);
  assert.equal((await s.call("POST", "/auth/reset-password", { body: ownerBody })).status, 200);
  owner = (await s.call("POST", "/auth/login", { body: { email: "owner@movienest.test", password: "owner-new-pass" } })).cookie;
  await s.call("DELETE", "/household/join-code", { cookie: owner });
});
