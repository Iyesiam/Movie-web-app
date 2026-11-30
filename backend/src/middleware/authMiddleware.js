import { findActiveSession } from "../db/sessions.js";

export const AUTH_COOKIE = "authToken";

export function readToken(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice(7).trim();
  return req.cookies?.[AUTH_COOKIE] || null;
}

/** Every route but sign-in needs the owner signed in: the catalogue spends their TMDB key. */
export async function authenticate(req, res, next) {
  try {
    const token = readToken(req);
    if (!token) return res.status(401).json({ message: "Unauthorized" });
    const session = await findActiveSession(token);
    if (!session) return res.status(401).json({ message: "Session expired or invalid" });
    req.user = { id: session.id, email: session.email, fullName: session.fullName, sessionId: session.sessionId };
    next();
  } catch (err) {
    next(err);
  }
}
