import dotenv from "dotenv";

dotenv.config({ quiet: true });

// No fallbacks for anything that identifies or unlocks the database
function required(name) {
  const value = process.env[name];
  if (value === undefined || value === "") {
    throw new Error(`Missing required environment variable ${name} (see backend/.env.example)`);
  }
  return value;
}

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 5080),
  frontendOrigin: process.env.FRONTEND_ORIGIN || "http://localhost:3020",
  // Sessions end after this many hours, or SESSION_REMEMBER_DAYS with "Keep me signed in"
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS || 12),
  sessionRememberDays: Number(process.env.SESSION_REMEMBER_DAYS || 30),
  // Other devices (phones, TVs, roommates' laptops) may only use the app while
  // this computer is on the network of this router: its hardware (MAC) address,
  // as `arp` shows it. Empty: only this computer can use the app.
  homeRouterMac: (process.env.HOME_ROUTER_MAC || "").trim().toLowerCase(),
  // Where the website listens, to tell the household which address to open
  webPort: Number(process.env.WEB_PORT || 80),
  // The name other devices type: <LOCAL_NAME>.local, announced on the home Wi-Fi (ops/run-name.sh)
  localName: process.env.LOCAL_NAME || "movienest",
  // Sign-in attempts allowed per IP address every 15 minutes
  authRateLimit: Number(process.env.AUTH_RATE_LIMIT || 20),
  tmdb: {
    // TMDB's "API Read Access Token" (long) or the older "API Key" (32 characters).
    // Without it, movies and series answer 503 with a message saying so.
    token: process.env.TMDB_TOKEN || "",
    apiUrl: process.env.TMDB_API_URL || "https://api.themoviedb.org/3",
    imageUrl: process.env.TMDB_IMAGE_URL || "https://image.tmdb.org/t/p",
    // Titles, overviews and genre names in this language; "where to watch" for this country
    language: process.env.TMDB_LANGUAGE || "en-US",
    region: process.env.TMDB_REGION || "RW",
  },
  // AniList's public GraphQL API needs no key
  anilistUrl: process.env.ANILIST_URL || "https://graphql.anilist.co",
  // Where intros, recaps and credits start and end (no keys): introdb.app for
  // series episodes (by IMDb id), AniSkip for anime (by MyAnimeList id)
  introDbUrl: process.env.INTRODB_URL || "https://api.introdb.app",
  aniSkipUrl: process.env.ANISKIP_URL || "https://api.aniskip.com",
  // Subtitles: OpenSubtitles' public search (no key) and its download server
  openSubtitlesUrl: process.env.OPENSUBTITLES_URL || "https://rest.opensubtitles.org",
  openSubtitlesDownloadUrl: process.env.OPENSUBTITLES_DOWNLOAD_URL || "https://dl.opensubtitles.org",
  // How long an answer from TMDB or AniList is reused, in minutes
  cacheMinutes: Number(process.env.CACHE_MINUTES || 30),
  db: {
    host: required("DB_HOST"),
    port: Number(process.env.DB_PORT || 3306),
    user: required("DB_USER"),
    password: process.env.DB_PASSWORD ?? "",
    name: required("DB_NAME"),
  },
};

export const isProd = env.nodeEnv === "production";
