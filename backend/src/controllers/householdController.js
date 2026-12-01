import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { createMember, deleteMember, listMembers, setMemberPassword } from "../db/users.js";
import { deleteSetting, getSetting, guestAccessOn, setSetting } from "../db/settings.js";
import { revokeGuestSessions, revokeUserSessions } from "../db/sessions.js";
import { isLoopback, lanAddress, onHomeNetwork } from "../services/network.js";
import { savedNetworks, wifiPassword } from "../services/wifi.js";
import { HttpError } from "../utils/http.js";
import * as v from "../utils/validate.js";

/** Everything the owner's Household card shows. */
export async function overview(req, res) {
  const ip = lanAddress();
  const port = env.webPort === 80 ? "" : `:${env.webPort}`;
  res.json({
    // the name to type, and the number address for devices that don't know .local names
    name: `http://${env.localName}.local${port}`,
    members: await listMembers(),
    guestAccess: await guestAccessOn(),
    selfSignup: { on: Boolean(await getSetting("join_code_hash")), hint: await getSetting("join_code_hint") },
    address: ip ? `http://${ip}${port}` : null,
    homeNetwork: { configured: Boolean(env.homeRouterMac), onHomeNow: await onHomeNetwork() },
  });
}

export async function addMember(req, res) {
  const fullName = v.text(req.body?.fullName, "Name", { max: 120 });
  const email = v.email(req.body?.email);
  const password = v.text(req.body?.password, "Password", { min: 10, max: 200 });
  const id = await createMember({ email, fullName, passwordHash: await bcrypt.hash(password, 12) });
  res.status(201).json({ member: { id, fullName, email } });
}

export async function removeMember(req, res) {
  const id = v.int(req.params.id, "Member");
  if (!(await deleteMember(id))) throw new HttpError(404, "That member was not found");
  res.status(204).end();
}

/** A new password for a member who forgot theirs; signs them out everywhere. */
export async function resetPassword(req, res) {
  const id = v.int(req.params.id, "Member");
  const password = v.text(req.body?.password, "Password", { min: 10, max: 200 });
  if (!(await setMemberPassword(id, await bcrypt.hash(password, 12)))) throw new HttpError(404, "That member was not found");
  await revokeUserSessions(id);
  res.status(204).end();
}

async function saveJoinCode(code, hint) {
  await setSetting("join_code_hash", await bcrypt.hash(code, 12));
  await setSetting("join_code_hint", hint);
}

/** The Wi-Fi networks this Mac has saved (names only), the home router's first. Owner, on this computer. */
export async function networks(req, res) {
  if (!isLoopback(req.ip)) throw new HttpError(403, "Do this on the computer MovieNest runs on.");
  res.json(await savedNetworks());
}

/**
 * Uses a saved network's Wi-Fi password as the join code. macOS asks the owner,
 * on this computer's screen, to allow it; the password is hashed straight away
 * and never stored or sent anywhere.
 */
export async function joinCodeFromWifi(req, res) {
  if (!isLoopback(req.ip)) throw new HttpError(403, "Do this on the computer MovieNest runs on.");
  const network = v.text(req.body?.network, "Network", { max: 64 });
  let password;
  try {
    password = await wifiPassword(network);
  } catch {
    throw new HttpError(409, `The password of ${network} couldn't be read: the Mac's prompt was refused, or the network isn't saved on it.`);
  }
  if (!password) throw new HttpError(409, `${network} has no saved password.`);
  await saveJoinCode(password, `Wi-Fi password of ${network}`);
  res.json({ on: true, hint: `Wi-Fi password of ${network}` });
}

/** A code of the owner's choosing instead. */
export async function setJoinCode(req, res) {
  const code = v.text(req.body?.code, "Code", { min: 8, max: 100 });
  await saveJoinCode(code, "household code");
  res.json({ on: true, hint: "household code" });
}

export async function clearJoinCode(req, res) {
  await deleteSetting("join_code_hash");
  await deleteSetting("join_code_hint");
  res.json({ on: false, hint: null });
}

export async function setGuestAccess(req, res) {
  if (typeof req.body?.enabled !== "boolean") throw new HttpError(400, "Say whether guest access is on (true) or off (false)");
  await setSetting("guest_access", req.body.enabled ? "1" : "0");
  // switching off sends every visitor out at once
  if (!req.body.enabled) await revokeGuestSessions();
  res.json({ guestAccess: req.body.enabled });
}
