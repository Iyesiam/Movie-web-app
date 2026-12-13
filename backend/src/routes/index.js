import { Router } from "express";
import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";
import { pingDb } from "../db/pool.js";
import { onHomeNetwork } from "../services/network.js";
import { authenticate, noGuests, ownerOnly } from "../middleware/authMiddleware.js";
import { asyncHandler as h } from "../utils/http.js";
import * as auth from "../controllers/authController.js";
import * as catalog from "../controllers/catalogController.js";
import * as library from "../controllers/libraryController.js";
import * as household from "../controllers/householdController.js";
import * as playback from "../controllers/playbackController.js";

export const healthRoutes = Router()
  .get(
    "/",
    h(async (req, res) => res.json({ ok: true, database: await pingDb() })),
  )
  // For the website's front server: is this computer on the home Wi-Fi right now?
  .get(
    "/network",
    h(async (req, res) => res.json({ home: await onHomeNetwork() })),
  );

const authLimit = rateLimit({
  windowMs: 15 * 60_000,
  limit: env.authRateLimit,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many attempts. Wait 15 minutes and try again." },
});

export const authRoutes = Router()
  .get("/status", h(auth.status))
  .post("/setup", authLimit, h(auth.setup))
  .post("/login", authLimit, h(auth.login))
  .post("/guest", authLimit, h(auth.guest))
  .post("/join", authLimit, h(auth.join))
  .post("/reset-password", authLimit, h(auth.resetPassword))
  .post("/logout", authenticate, h(auth.logout))
  .get("/me", authenticate, h(auth.me));

// Everything below needs the owner signed in
export const catalogRoutes = Router()
  .use(authenticate)
  .get("/home", h(catalog.home))
  .get("/search", h(catalog.search))
  .get("/new", h(catalog.newReleases))
  .get("/trailers", h(catalog.trailers))
  .get("/movies", h(catalog.browseMovies))
  .get("/series", h(catalog.browseSeries))
  .get("/anime", h(catalog.browseAnime))
  .get("/movie/:id", h(catalog.movie))
  .get("/tv/:id", h(catalog.series))
  .get("/tv/:id/season/:season", h(catalog.season))
  .get("/anime/:id", h(catalog.anime))
  .get("/person/:id", h(catalog.person))
  .get("/staff/:id", h(catalog.staff));

// What the watch page adds to the player: skip times and subtitles
export const playbackRoutes = Router()
  .use(authenticate)
  .get("/skips/:kind/:id", h(playback.skips))
  .get("/subtitles/file/:file", h(playback.subtitleFile))
  .get("/subtitles/:kind/:id", h(playback.subtitles));

export const libraryRoutes = Router()
  .use(authenticate)
  .get("/watchlist", h(library.watchlist))
  .post("/watchlist", noGuests, h(library.addToWatchlist))
  .delete("/watchlist/:kind/:id", noGuests, h(library.removeFromWatchlist))
  .get("/progress", h(library.progress))
  .post("/progress", h(library.recordPlay))
  .delete("/progress/:kind/:id", h(library.hideProgress))
  .get("/title/:kind/:id", h(library.titleState))
  .get("/stats", h(library.stats));

// The owner's household: accounts for the people they live with, and guest access
export const householdRoutes = Router()
  .use(authenticate, ownerOnly)
  .get("/", h(household.overview))
  .post("/members", h(household.addMember))
  .delete("/members/:id", h(household.removeMember))
  .put("/members/:id/password", h(household.resetPassword))
  .put("/guest-access", h(household.setGuestAccess))
  .get("/networks", h(household.networks))
  .post("/join-code/wifi", h(household.joinCodeFromWifi))
  .put("/join-code", h(household.setJoinCode))
  .delete("/join-code", h(household.clearJoinCode));
