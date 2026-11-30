import { env } from "../config/env.js";

// Answers from TMDB and AniList, reused for CACHE_MINUTES. The promise itself
// is kept, so ten pages asking for the same thing at once make one request.
const MAX_ENTRIES = 1000;
const entries = new Map();

export async function cached(key, load, { minutes = env.cacheMinutes } = {}) {
  const hit = entries.get(key);
  if (hit && hit.expires > Date.now()) return hit.promise;

  const promise = load();
  entries.set(key, { promise, expires: Date.now() + minutes * 60_000 });
  // a failure is not remembered: the next request tries again
  promise.catch(() => entries.delete(key));

  if (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value);
  return promise;
}

/** Tests only: forget everything. */
export function clearCache() {
  entries.clear();
}
