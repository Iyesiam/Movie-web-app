import crypto from "node:crypto";
import { pool } from "./pool.js";

export const GUEST_EMAIL = "guest@movienest.local";

/** Whether the owner's account still has to be made. */
export async function hasOwner() {
  const [[{ total }]] = await pool.query("SELECT COUNT(*) AS total FROM users WHERE role = 'owner'");
  return Number(total) > 0;
}

/** Owner and members only: the guest account never signs in with a password. */
export async function findUserByEmail(email) {
  const [rows] = await pool.execute(
    "SELECT id, email, full_name AS fullName, role, password_hash AS passwordHash FROM users WHERE email = ? AND role <> 'guest' LIMIT 1",
    [email],
  );
  return rows[0] || null;
}

/**
 * Makes the owner's account, but only while there is none: the check and the
 * insert happen under one lock, so two setup requests at once cannot both win.
 * Returns the new id, or null when an owner already exists.
 */
export async function createOwner({ email, fullName, passwordHash }) {
  const connection = await pool.getConnection();
  try {
    await connection.query("SELECT GET_LOCK('movienest_setup', 5)");
    const [[{ total }]] = await connection.query("SELECT COUNT(*) AS total FROM users WHERE role = 'owner'");
    if (Number(total) > 0) return null;
    const [result] = await connection.execute(
      "INSERT INTO users (email, full_name, role, password_hash) VALUES (?, ?, 'owner', ?)",
      [email, fullName, passwordHash],
    );
    return result.insertId;
  } finally {
    await connection.query("SELECT RELEASE_LOCK('movienest_setup')");
    connection.release();
  }
}

export async function listMembers() {
  const [rows] = await pool.query(
    `SELECT u.id, u.full_name AS fullName, u.email, u.created_at AS createdAt,
       (SELECT MAX(s.created_at) FROM auth_sessions s WHERE s.user_id = u.id) AS lastSignInAt
     FROM users u WHERE u.role = 'member' ORDER BY u.full_name`,
  );
  return rows;
}

export async function createMember({ email, fullName, passwordHash }) {
  const [result] = await pool.execute("INSERT INTO users (email, full_name, role, password_hash) VALUES (?, ?, 'member', ?)", [
    email,
    fullName,
    passwordHash,
  ]);
  return result.insertId;
}

/** Removes a member with their list, history and sessions. Never the owner or the guest account. */
export async function deleteMember(id) {
  const [result] = await pool.execute("DELETE FROM users WHERE id = ? AND role = 'member'", [id]);
  return result.affectedRows > 0;
}

/** A new password for the owner or a member (never the guest account). */
export async function setPassword(id, passwordHash) {
  await pool.execute("UPDATE users SET password_hash = ? WHERE id = ? AND role <> 'guest'", [passwordHash, id]);
}

export async function setMemberPassword(id, passwordHash) {
  const [result] = await pool.execute("UPDATE users SET password_hash = ? WHERE id = ? AND role = 'member'", [passwordHash, id]);
  return result.affectedRows > 0;
}

/** The one shared guest account, made the first time a visitor comes in. Its password can never match. */
export async function guestAccountId() {
  await pool.execute(
    `INSERT IGNORE INTO users (email, full_name, role, password_hash) VALUES (?, 'Guest', 'guest', ?)`,
    [GUEST_EMAIL, `!${crypto.randomBytes(24).toString("hex")}`],
  );
  const [[row]] = await pool.execute("SELECT id FROM users WHERE email = ? AND role = 'guest'", [GUEST_EMAIL]);
  return row.id;
}
