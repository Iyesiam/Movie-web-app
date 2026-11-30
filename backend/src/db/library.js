import { pool } from "./pool.js";

const TITLE_COLUMNS = `kind, title_id AS id, title, poster_url AS poster, backdrop_url AS backdrop`;

export async function listWatchlist(userId) {
  const [rows] = await pool.execute(
    `SELECT ${TITLE_COLUMNS}, year, rating, added_at AS addedAt FROM watchlist WHERE user_id = ? ORDER BY added_at DESC, id DESC`,
    [userId],
  );
  return rows;
}

/** Adds a title (again adding it only refreshes its details). */
export async function addToWatchlist(userId, t) {
  await pool.execute(
    `INSERT INTO watchlist (user_id, kind, title_id, title, poster_url, backdrop_url, year, rating)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE title = VALUES(title), poster_url = VALUES(poster_url), backdrop_url = VALUES(backdrop_url),
       year = VALUES(year), rating = VALUES(rating)`,
    [userId, t.kind, t.id, t.title, t.poster, t.backdrop, t.year, t.rating],
  );
}

export async function removeFromWatchlist(userId, kind, id) {
  const [result] = await pool.execute("DELETE FROM watchlist WHERE user_id = ? AND kind = ? AND title_id = ?", [userId, kind, id]);
  return result.affectedRows > 0;
}

/**
 * A play: where you are in the title becomes this episode, and the play is
 * counted, unless the same episode was already counted in the last 30 minutes
 * (a reload or a second visit to the same player is not a second watch).
 */
export async function recordPlay(userId, t) {
  await pool.execute(
    `INSERT INTO watch_progress (user_id, kind, title_id, title, poster_url, backdrop_url, season, episode, episode_count, hidden, last_watched_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, UTC_TIMESTAMP())
     ON DUPLICATE KEY UPDATE title = VALUES(title), poster_url = VALUES(poster_url), backdrop_url = VALUES(backdrop_url),
       season = VALUES(season), episode = VALUES(episode), episode_count = VALUES(episode_count), hidden = 0, last_watched_at = UTC_TIMESTAMP()`,
    [userId, t.kind, t.id, t.title, t.poster, t.backdrop, t.season, t.episode, t.episodeCount],
  );
  const [recent] = await pool.execute(
    `SELECT id FROM watch_events
     WHERE user_id = ? AND kind = ? AND title_id = ? AND season <=> ? AND episode <=> ?
       AND watched_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 MINUTE)
     LIMIT 1`,
    [userId, t.kind, t.id, t.season, t.episode],
  );
  if (recent.length) return false;
  await pool.execute(
    "INSERT INTO watch_events (user_id, kind, title_id, season, episode, genres) VALUES (?, ?, ?, ?, ?, ?)",
    [userId, t.kind, t.id, t.season, t.episode, t.genres.length ? t.genres.join(",").slice(0, 255) : null],
  );
  return true;
}

/** "Continue watching": newest first, without the ones taken off the row. */
export async function listProgress(userId, { limit = 20 } = {}) {
  const [rows] = await pool.query(
    `SELECT ${TITLE_COLUMNS}, season, episode, episode_count AS episodeCount, last_watched_at AS lastWatchedAt
     FROM watch_progress WHERE user_id = ? AND hidden = 0 ORDER BY last_watched_at DESC LIMIT ?`,
    [userId, limit],
  );
  return rows;
}

/** Takes a title off "Continue watching"; watching it again brings it back. */
export async function hideProgress(userId, kind, id) {
  const [result] = await pool.execute("UPDATE watch_progress SET hidden = 1 WHERE user_id = ? AND kind = ? AND title_id = ?", [userId, kind, id]);
  return result.affectedRows > 0;
}

/** Whether a title is on your list, and where you are in it. */
export async function titleState(userId, kind, id) {
  const [[listed]] = await pool.execute("SELECT 1 AS yes FROM watchlist WHERE user_id = ? AND kind = ? AND title_id = ?", [userId, kind, id]);
  const [[progress]] = await pool.execute(
    `SELECT season, episode, episode_count AS episodeCount, last_watched_at AS lastWatchedAt
     FROM watch_progress WHERE user_id = ? AND kind = ? AND title_id = ?`,
    [userId, kind, id],
  );
  return { inList: Boolean(listed), progress: progress ?? null };
}

/** The dashboard's numbers. Months run on UTC. */
export async function stats(userId) {
  const [[totals]] = await pool.execute(
    `SELECT COUNT(*) AS plays, COUNT(DISTINCT kind, title_id) AS titles,
       SUM(watched_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY)) AS lastWeek
     FROM watch_events WHERE user_id = ?`,
    [userId],
  );
  const [byKind] = await pool.execute(
    "SELECT kind, COUNT(*) AS plays, COUNT(DISTINCT title_id) AS titles FROM watch_events WHERE user_id = ? GROUP BY kind",
    [userId],
  );
  const [byMonth] = await pool.execute(
    `SELECT DATE_FORMAT(watched_at, '%Y-%m') AS month, kind, COUNT(*) AS plays
     FROM watch_events WHERE user_id = ? AND watched_at >= DATE_SUB(DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-01'), INTERVAL 11 MONTH)
     GROUP BY month, kind ORDER BY month`,
    [userId],
  );
  const [genreRows] = await pool.execute("SELECT genres FROM watch_events WHERE user_id = ? AND genres IS NOT NULL", [userId]);
  const genreCounts = new Map();
  for (const row of genreRows) for (const g of row.genres.split(",")) genreCounts.set(g, (genreCounts.get(g) ?? 0) + 1);
  const [[{ listed }]] = await pool.execute("SELECT COUNT(*) AS listed FROM watchlist WHERE user_id = ?", [userId]);

  // all twelve months, with zeros, so the chart has no gaps
  const months = [];
  const now = new Date();
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    const count = (k) => Number(byMonth.find((r) => r.month === key && r.kind === k)?.plays ?? 0);
    months.push({ month: key, movie: count("movie"), tv: count("tv"), anime: count("anime") });
  }

  return {
    plays: Number(totals.plays),
    titles: Number(totals.titles),
    lastWeek: Number(totals.lastWeek ?? 0),
    listed: Number(listed),
    byKind: ["movie", "tv", "anime"].map((k) => {
      const row = byKind.find((r) => r.kind === k);
      return { kind: k, plays: Number(row?.plays ?? 0), titles: Number(row?.titles ?? 0) };
    }),
    months,
    genres: [...genreCounts].map(([name, plays]) => ({ name, plays })).sort((a, b) => b.plays - a.plays).slice(0, 8),
  };
}
