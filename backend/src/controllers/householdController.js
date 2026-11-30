import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { createMember, deleteMember, listMembers, setMemberPassword } from "../db/users.js";
import { guestAccessOn, setSetting } from "../db/settings.js";
import { revokeGuestSessions, revokeUserSessions } from "../db/sessions.js";
import { lanAddress, onHomeNetwork } from "../services/network.js";
import { HttpError } from "../utils/http.js";
import * as v from "../utils/validate.js";

/** Everything the owner's Household card shows. */
export async function overview(req, res) {
  const ip = lanAddress();
  res.json({
    members: await listMembers(),
    guestAccess: await guestAccessOn(),
    address: ip ? `http://${ip}:${env.webPort}` : null,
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

export async function setGuestAccess(req, res) {
  if (typeof req.body?.enabled !== "boolean") throw new HttpError(400, "Say whether guest access is on (true) or off (false)");
  await setSetting("guest_access", req.body.enabled ? "1" : "0");
  // switching off sends every visitor out at once
  if (!req.body.enabled) await revokeGuestSessions();
  res.json({ guestAccess: req.body.enabled });
}
