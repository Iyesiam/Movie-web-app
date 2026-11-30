import { isLoopback, isPrivate, onHomeNetwork } from "../services/network.js";

export const NOT_HOME = "MovieNest only opens on the home Wi-Fi.";

/**
 * This computer always gets in. Another device only from a home-network address,
 * and only while this computer is on the home router's network (not a café's).
 * req.ip is the device's address: the website's proxy on this computer passes it on.
 */
export async function homeOnly(req, res, next) {
  try {
    if (isLoopback(req.ip)) return next();
    if (isPrivate(req.ip) && (await onHomeNetwork())) return next();
    res.status(403).json({ message: NOT_HOME, code: "not_home" });
  } catch (err) {
    next(err);
  }
}
