-- Household: the owner (made at /setup) adds accounts for the people they live
-- with, and can let visitors in as guests. Guests share one built-in account
-- that keeps nothing: no list, no history.

ALTER TABLE users
  ADD COLUMN role ENUM('owner', 'member', 'guest') NOT NULL DEFAULT 'member' AFTER full_name;

-- Before this migration the only account was the owner's
UPDATE users SET role = 'owner';

CREATE TABLE app_settings (
  name VARCHAR(64) NOT NULL PRIMARY KEY,
  value VARCHAR(255) NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
