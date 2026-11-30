import { pool } from "./pool.js";

export async function getSetting(name, fallback = null) {
  const [[row]] = await pool.execute("SELECT value FROM app_settings WHERE name = ?", [name]);
  return row ? row.value : fallback;
}

export async function setSetting(name, value) {
  await pool.execute("INSERT INTO app_settings (name, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)", [name, String(value)]);
}

export async function deleteSetting(name) {
  await pool.execute("DELETE FROM app_settings WHERE name = ?", [name]);
}

export async function guestAccessOn() {
  return (await getSetting("guest_access", "0")) === "1";
}
