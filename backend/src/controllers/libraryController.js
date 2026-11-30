import * as library from "../db/library.js";
import { HttpError } from "../utils/http.js";
import * as v from "../utils/validate.js";

const urlOrNull = (value) => (typeof value === "string" && /^https:\/\//.test(value) && value.length <= 500 ? value : null);

/** The title's details as the website sends them, checked. */
function titleFrom(body) {
  return {
    kind: v.kind(body?.kind),
    id: v.int(body?.id, "Title"),
    title: v.text(body?.title, "Title name"),
    poster: urlOrNull(body?.poster),
    backdrop: urlOrNull(body?.backdrop),
    year: v.int(body?.year, "Year", { min: 1800, max: 3000, fallback: null }),
    rating: typeof body?.rating === "number" && body.rating >= 0 && body.rating <= 10 ? Math.round(body.rating * 10) / 10 : null,
  };
}

const params = (req) => ({ kind: v.kind(req.params.kind), id: v.int(req.params.id, "Title") });

export async function watchlist(req, res) {
  res.json({ items: await library.listWatchlist(req.user.id) });
}

export async function addToWatchlist(req, res) {
  await library.addToWatchlist(req.user.id, titleFrom(req.body));
  res.status(201).json({ inList: true });
}

export async function removeFromWatchlist(req, res) {
  const { kind, id } = params(req);
  if (!(await library.removeFromWatchlist(req.user.id, kind, id))) throw new HttpError(404, "That title is not on your list");
  res.json({ inList: false });
}

export async function recordPlay(req, res) {
  // a guest's plays are not kept: nothing to continue, nothing on a dashboard
  if (req.user.role === "guest") return res.status(200).json({ counted: false });
  const t = titleFrom(req.body);
  const episodic = t.kind !== "movie";
  const play = {
    ...t,
    // a movie has no episodes; a series needs a season, anime only an episode
    season: t.kind === "tv" ? v.int(req.body.season, "Season", { min: 0, max: 500 }) : null,
    episode: episodic ? v.int(req.body.episode, "Episode", { max: 5000 }) : null,
    episodeCount: episodic ? v.int(req.body.episodeCount, "Episode count", { min: 0, max: 5000, fallback: null }) : null,
    genres: Array.isArray(req.body.genres) ? req.body.genres.filter((g) => typeof g === "string" && g.length <= 40 && !g.includes(",")).slice(0, 6) : [],
  };
  const counted = await library.recordPlay(req.user.id, play);
  res.status(201).json({ counted });
}

export async function progress(req, res) {
  res.json({ items: await library.listProgress(req.user.id) });
}

export async function hideProgress(req, res) {
  const { kind, id } = params(req);
  if (!(await library.hideProgress(req.user.id, kind, id))) throw new HttpError(404, "That title is not in Continue watching");
  res.status(204).end();
}

export async function titleState(req, res) {
  const { kind, id } = params(req);
  res.json(await library.titleState(req.user.id, kind, id));
}

export async function stats(req, res) {
  res.json(await library.stats(req.user.id));
}
