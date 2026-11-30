import bcrypt from "bcryptjs";
import { env, isProd } from "../config/env.js";
import { createMember, createOwner, findUserByEmail, guestAccountId, hasOwner, setPassword } from "../db/users.js";
import { getSetting, guestAccessOn } from "../db/settings.js";
import { createSession, revokeSession, revokeUserSessions, sessionHours } from "../db/sessions.js";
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
    // "Create an account" with the household's join code (the home Wi-Fi password)
    selfSignup: Boolean(await getSetting("join_code_hash")),
    joinHint: await getSetting("join_code_hint"),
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

/**
 * Someone at home makes their own account by giving the household's join code
 * (the owner sets it, usually the home Wi-Fi password). They become a member:
 * their own list, the owner can remove them. Only a hash of the code is kept.
 */
export async function join(req, res) {
  const hash = await getSetting("join_code_hash");
  if (!hash) throw new HttpError(403, "Making your own account is switched off. Ask the owner to add you.");
  const fullName = v.text(req.body?.fullName, "Name", { max: 120 });
  const email = v.email(req.body?.email);
  const password = v.text(req.body?.password, "Password", { min: 10, max: 200 });
  const code = typeof req.body?.code === "string" ? req.body.code : "";
  if (!(await bcrypt.compare(code, hash))) throw new HttpError(403, `That isn't the ${(await getSetting("join_code_hint")) ?? "household code"}.`);
  const id = await createMember({ email, fullName, passwordHash: await bcrypt.hash(password, 12) });
  res.status(201).json({ user: await signIn(req, res, { id, email, fullName, role: "member" }, { remember: true }) });
}

/**
 * "Forgot password?": with no email to send a link to, people prove they live
 * here with the household code (the home Wi-Fi password), choose a new
 * password, and are signed in. Every other session of theirs ends. The owner can
 * only do this on the computer itself; a forgotten owner password with the code
 * switched off is reset with `npm run reset-password`.
 */
export async function resetPassword(req, res) {
  const hash = await getSetting("join_code_hash");
  if (!hash) throw new HttpError(403, "Resetting your own password is off. Ask the owner to set a new one for you in Settings.");
  const email = v.email(req.body?.email);
  const code = typeof req.body?.code === "string" ? req.body.code : "";
  const password = v.text(req.body?.password, "New password", { min: 10, max: 200 });
  if (req.body?.confirm !== password) throw new HttpError(400, "The two passwords don't match");

  const user = await findUserByEmail(email);
  const codeOk = await bcrypt.compare(code, hash);
  // one answer for an unknown email and a wrong code, so nobody can probe who has an account
  if (!user || !codeOk) throw new HttpError(403, `That email and ${(await getSetting("join_code_hint")) ?? "household code"} don't match.`);
  if (user.role === "owner" && !isLoopback(req.ip)) throw new HttpError(403, "The owner's password can only be reset on the computer MovieNest runs on.");

  await setPassword(user.id, await bcrypt.hash(password, 12));
  await revokeUserSessions(user.id);
  res.json({ user: await signIn(req, res, user, { remember: true }) });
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
