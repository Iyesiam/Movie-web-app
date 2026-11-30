import bcrypt from "bcryptjs";
import { env, isProd } from "../config/env.js";
import { countUsers, createOwner, findUserByEmail } from "../db/users.js";
import { createSession, revokeSession, sessionHours } from "../db/sessions.js";
import { AUTH_COOKIE } from "../middleware/authMiddleware.js";
import { HttpError } from "../utils/http.js";
import * as v from "../utils/validate.js";

// Compared against when the email is unknown, so a wrong email takes as long as a wrong password
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

async function signIn(req, res, user, remember) {
  const token = await createSession(user.id, { userAgent: req.get("user-agent"), ip: req.ip, remember });
  res.cookie(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    // without "Keep me signed in" the cookie ends with the browser
    ...(remember ? { maxAge: sessionHours({ remember }) * 3600 * 1000 } : {}),
  });
  return { id: user.id, email: user.email, fullName: user.fullName };
}

/** Whether the owner's account still has to be made, and whether TMDB is set up. */
export async function status(req, res) {
  res.json({ needsSetup: (await countUsers()) === 0, tmdbConfigured: Boolean(env.tmdb.token) });
}

/** The first and only account. After that, setup answers 403. */
export async function setup(req, res) {
  const fullName = v.text(req.body?.fullName, "Name", { max: 120 });
  const email = v.email(req.body?.email);
  const password = v.text(req.body?.password, "Password", { min: 10, max: 200 });
  const id = await createOwner({ email, fullName, passwordHash: await bcrypt.hash(password, 12) });
  if (!id) throw new HttpError(403, "This app already has its owner. Sign in instead.");
  res.status(201).json({ user: await signIn(req, res, { id, email, fullName }, true) });
}

export async function login(req, res) {
  const email = v.email(req.body?.email);
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const user = await findUserByEmail(email);
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, "Wrong email or password");
  res.json({ user: await signIn(req, res, user, Boolean(req.body?.remember)) });
}

export async function logout(req, res) {
  await revokeSession(req.user.sessionId);
  res.clearCookie(AUTH_COOKIE, { path: "/" });
  res.status(204).end();
}

export function me(req, res) {
  const { id, email, fullName } = req.user;
  res.json({ user: { id, email, fullName }, tmdbConfigured: Boolean(env.tmdb.token) });
}
