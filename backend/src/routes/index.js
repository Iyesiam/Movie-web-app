import { Router } from "express";
import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";
import { pingDb } from "../db/pool.js";
import { authenticate } from "../middleware/authMiddleware.js";
import { asyncHandler as h } from "../utils/http.js";
import * as auth from "../controllers/authController.js";
import * as catalog from "../controllers/catalogController.js";
import * as library from "../controllers/libraryController.js";

export const healthRoutes = Router().get(
  "/",
  h(async (req, res) => res.json({ ok: true, database: await pingDb() })),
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
  .post("/logout", authenticate, h(auth.logout))
  .get("/me", authenticate, h(auth.me));

// Everything below needs the owner signed in
export const catalogRoutes = Router()
  .use(authenticate)
  .get("/home", h(catalog.home))
  .get("/search", h(catalog.search))
  .get("/movies", h(catalog.browseMovies))
  .get("/series", h(catalog.browseSeries))
  .get("/anime", h(catalog.browseAnime))
  .get("/movie/:id", h(catalog.movie))
  .get("/tv/:id", h(catalog.series))
  .get("/tv/:id/season/:season", h(catalog.season))
  .get("/anime/:id", h(catalog.anime));

export const libraryRoutes = Router()
  .use(authenticate)
  .get("/watchlist", h(library.watchlist))
  .post("/watchlist", h(library.addToWatchlist))
  .delete("/watchlist/:kind/:id", h(library.removeFromWatchlist))
  .get("/progress", h(library.progress))
  .post("/progress", h(library.recordPlay))
  .delete("/progress/:kind/:id", h(library.hideProgress))
  .get("/title/:kind/:id", h(library.titleState))
  .get("/stats", h(library.stats));
