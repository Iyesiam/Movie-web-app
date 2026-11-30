import { pool } from "./pool.js";

export async function countUsers() {
  const [[{ total }]] = await pool.query("SELECT COUNT(*) AS total FROM users");
  return Number(total);
}

export async function findUserByEmail(email) {
  const [rows] = await pool.execute(
    "SELECT id, email, full_name AS fullName, password_hash AS passwordHash FROM users WHERE email = ? LIMIT 1",
    [email],
  );
  return rows[0] || null;
}

/**
 * Makes the owner's account, but only while there is none: the check and the
 * insert happen under one lock, so two setup requests at once cannot both win.
 * Returns the new id, or null when an account already exists.
 */
export async function createOwner({ email, fullName, passwordHash }) {
  const connection = await pool.getConnection();
  try {
    await connection.query("SELECT GET_LOCK('movienest_setup', 5)");
    const [[{ total }]] = await connection.query("SELECT COUNT(*) AS total FROM users");
    if (Number(total) > 0) return null;
    const [result] = await connection.execute(
      "INSERT INTO users (email, full_name, password_hash) VALUES (?, ?, ?)",
      [email, fullName, passwordHash],
    );
    return result.insertId;
  } finally {
    await connection.query("SELECT RELEASE_LOCK('movienest_setup')");
    connection.release();
  }
}
