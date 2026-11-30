import bcrypt from "bcryptjs";
import { env, isProd } from "../config/env.js";
import { createOwner, findUserByEmail, guestAccountId, hasOwner } from "../db/users.js";
import { guestAccessOn } from "../db/settings.js";
import { createSession, revokeSession, sessionHours } from "../db/sessions.js";
import { AUTH_COOKIE } from "../middleware/authMiddleware.js";
import { isLoopback } from "../services/network.js";
import { HttpError } from "../utils/http.js";
import * as v from "../utils/validate.js";

// Compared against when the email is unknown, so a wrong email takes as long as a wrong password
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);
// A visitor's session ends after this many hours
const GUEST_HOURS = 12;

async function signIn(req, res, user, { remember = false, hours = null } = {}) {
  const token = await createSession(user.id, { userAgent: req.get("user-agent"), ip: req.ip, remember, hours });
  res.cookie(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    // without "Keep me signed in" the cookie ends with the browser
    ...(remember ? { maxAge: sessionHours({ remember }) * 3600 * 1000 } : {}),
  });
  return { id: user.id, email: user.email, fullName: user.fullName, role: user.role };
}

/** What the sign-in page needs to know before anyone is signed in. */
export async function status(req, res) {
  res.json({
    needsSetup: !(await hasOwner()),
    tmdbConfigured: Boolean(env.tmdb.token),
    guestAccess: await guestAccessOn(),
    onThisComputer: isLoopback(req.ip),
  });
}

/** The owner's account: made once, and only on the computer MovieNest runs on (not from a roommate's phone). */
export async function setup(req, res) {
  if (!isLoopback(req.ip)) throw new HttpError(403, "Set up MovieNest on the computer it runs on.");
  const fullName = v.text(req.body?.fullName, "Name", { max: 120 });
  const email = v.email(req.body?.email);
  const password = v.text(req.body?.password, "Password", { min: 10, max: 200 });
  const id = await createOwner({ email, fullName, passwordHash: await bcrypt.hash(password, 12) });
  if (!id) throw new HttpError(403, "This app already has its owner. Sign in instead.");
  res.status(201).json({ user: await signIn(req, res, { id, email, fullName, role: "owner" }, { remember: true }) });
}

export async function login(req, res) {
  const email = v.email(req.body?.email);
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const user = await findUserByEmail(email);
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, "Wrong email or password");
  res.json({ user: await signIn(req, res, user, { remember: Boolean(req.body?.remember) }) });
}

/** A visitor comes in without an account, when the owner has switched guest access on. */
export async function guest(req, res) {
  if (!(await guestAccessOn())) throw new HttpError(403, "Guest access is off. Ask the owner to switch it on in Settings.");
  const id = await guestAccountId();
  res.status(201).json({ user: await signIn(req, res, { id, email: null, fullName: "Guest", role: "guest" }, { hours: GUEST_HOURS }) });
}

export async function logout(req, res) {
  await revokeSession(req.user.sessionId);
  res.clearCookie(AUTH_COOKIE, { path: "/" });
  res.status(204).end();
}

export function me(req, res) {
  const { id, email, fullName, role } = req.user;
  res.json({ user: { id, email: role === "guest" ? null : email, fullName, role }, tmdbConfigured: Boolean(env.tmdb.token) });
}
