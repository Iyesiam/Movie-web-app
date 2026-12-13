import * as playback from "../services/playback.js";
import * as v from "../utils/validate.js";

/** The title and, for series and anime, the episode the watch page is on. */
function episodeOf(req) {
  const kind = v.kind(req.params.kind);
  const id = v.int(req.params.id, "Title");
  if (kind === "movie") return { kind, id, season: null, episode: null };
  return {
    kind,
    id,
    season: kind === "tv" ? v.int(req.query.season, "Season", { min: 0, max: 500 }) : null,
    episode: v.int(req.query.episode, "Episode", { max: 10_000 }),
  };
}

/** Where this episode's recap, intro and credits are, to skip them. */
export async function skips(req, res) {
  const { kind, id, season, episode } = episodeOf(req);
  res.json(await playback.skips(kind, id, season, episode));
}

/** Subtitle files for this film or episode in one language. */
export async function subtitles(req, res) {
  const { kind, id, season, episode } = episodeOf(req);
  res.json(await playback.findSubtitles(kind, id, season, episode, playback.subtitleLanguage(req.query.lang)));
}

/** One subtitle file, as text. */
export async function subtitleFile(req, res) {
  const text = await playback.subtitleFile(req.params.file);
  res.set("Cache-Control", "private, max-age=86400").type("text/plain; charset=utf-8").send(text);
}
