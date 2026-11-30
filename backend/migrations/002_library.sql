-- My list and what was watched. A title is named by where it comes from:
-- kind 'movie' or 'tv' (a TMDB id) or 'anime' (an AniList id). Its name and
-- pictures are copied in, so the lists show without asking TMDB again.

CREATE TABLE watchlist (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  kind ENUM('movie', 'tv', 'anime') NOT NULL,
  title_id INT UNSIGNED NOT NULL,
  title VARCHAR(255) NOT NULL,
  poster_url VARCHAR(500) NULL,
  backdrop_url VARCHAR(500) NULL,
  year SMALLINT UNSIGNED NULL,
  rating DECIMAL(3,1) NULL,
  added_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_watchlist_title (user_id, kind, title_id),
  KEY idx_watchlist_added (user_id, added_at),
  CONSTRAINT fk_watchlist_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One row per title: where you are in it (the last episode opened) and how
-- often you came back. Each play is also counted in watch_events for the dashboard.
CREATE TABLE watch_progress (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  kind ENUM('movie', 'tv', 'anime') NOT NULL,
  title_id INT UNSIGNED NOT NULL,
  title VARCHAR(255) NOT NULL,
  poster_url VARCHAR(500) NULL,
  backdrop_url VARCHAR(500) NULL,
  season SMALLINT UNSIGNED NULL,
  episode SMALLINT UNSIGNED NULL,
  episode_count SMALLINT UNSIGNED NULL,
  hidden TINYINT(1) NOT NULL DEFAULT 0,
  first_watched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_watched_at DATETIME NOT NULL,
  UNIQUE KEY uq_watch_progress_title (user_id, kind, title_id),
  KEY idx_watch_progress_recent (user_id, hidden, last_watched_at),
  CONSTRAINT fk_watch_progress_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE watch_events (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  kind ENUM('movie', 'tv', 'anime') NOT NULL,
  title_id INT UNSIGNED NOT NULL,
  season SMALLINT UNSIGNED NULL,
  episode SMALLINT UNSIGNED NULL,
  -- genre names at the time, comma separated, for "what you watch most"
  genres VARCHAR(255) NULL,
  watched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_watch_events_user (user_id, watched_at),
  CONSTRAINT fk_watch_events_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
