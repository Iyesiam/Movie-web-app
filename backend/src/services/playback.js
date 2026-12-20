import { gunzipSync } from "node:zlib";
import { env } from "../config/env.js";
import { HttpError } from "../utils/http.js";
import { cached } from "./cache.js";
import * as tmdb from "./tmdb.js";
import * as anilist from "./anilist.js";

// What the watch page needs besides the player itself: where an episode's intro,
// recap and credits are (to skip them), and subtitles that MovieNest draws over
// the player, so they can be moved earlier or later to match the voices.

const DAY = 24 * 60;

/** GET a JSON answer from an outside service: { status, body }, or null when it can't be reached. */
async function getJson(url, headers = {}) {
  try {
    const res = await fetch(url, { headers: { Accept: "application/json", ...headers }, signal: AbortSignal.timeout(10_000) });
    return { status: res.status, body: await res.json().catch(() => null) };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Skip times

/** A part of an episode that can be skipped: "intro", "recap" or "credits", in seconds. */
function segment(type, start, end) {
  const s = Number(start);
  const e = Number(end);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e - s < 3 || s < 0) return null;
  return { type, start: Math.round(s * 10) / 10, end: Math.round(e * 10) / 10 };
}

/** introdb.app: series episodes by IMDb id. */
async function seriesSkips(imdbId, season, episode) {
  const url = new URL(`${env.introDbUrl}/segments`);
  url.searchParams.set("imdb_id", imdbId);
  url.searchParams.set("season", season);
  url.searchParams.set("episode", episode);
  const answer = await getJson(url);
  if (!answer || answer.status >= 500 || answer.status === 429) return null;
  if (answer.status !== 200 || !answer.body) return [];
  const b = answer.body;
  return [
    segment("recap", b.recap?.start_sec, b.recap?.end_sec),
    segment("intro", b.intro?.start_sec, b.intro?.end_sec),
    segment("credits", b.outro?.start_sec, b.outro?.end_sec),
  ].filter(Boolean);
}

const ANISKIP_TYPES = { op: "intro", "mixed-op": "intro", recap: "recap", ed: "credits", "mixed-ed": "credits" };

/** AniSkip: anime episodes by MyAnimeList id. It answers 404 when it knows no times. */
async function animeSkips(malId, episode) {
  const types = Object.keys(ANISKIP_TYPES).map((t) => `types=${t}`).join("&");
  const answer = await getJson(`${env.aniSkipUrl}/v2/skip-times/${malId}/${episode}?${types}&episodeLength=0`);
  if (!answer || answer.status >= 500 || answer.status === 429) return null;
  if (answer.status !== 200 || !answer.body?.found) return [];
  const seen = new Set();
  return (answer.body.results ?? [])
    .map((r) => segment(ANISKIP_TYPES[r.skipType], r.interval?.startTime, r.interval?.endTime))
    .filter((s) => s && !seen.has(s.type) && seen.add(s.type));
}

/**
 * The parts of an episode to skip, in playing order. `status` is "found",
 * "none" (nobody has marked this episode) or "unavailable" (the service
 * couldn't be reached). Films have no intro to skip.
 */
export async function skips(kind, id, season, episode) {
  if (kind === "movie") return { status: "none", segments: [] };
  return cached(`skips:${kind}:${id}:${season}:${episode}`, async () => {
    let segments;
    if (kind === "tv") {
      const show = await tmdb.series(id);
      segments = show.imdbId ? await seriesSkips(show.imdbId, season, episode) : [];
    } else {
      const show = await anilist.anime(id);
      segments = show.malId ? await animeSkips(show.malId, episode) : [];
    }
    // not remembered when the service was down: the next visit asks again
    if (segments === null) throw Object.assign(new Error("unavailable"), { unavailable: true });
    segments.sort((a, b) => a.start - b.start);
    return { status: segments.length ? "found" : "none", segments };
  }, { minutes: DAY }).catch((err) => {
    if (err.unavailable) return { status: "unavailable", segments: [] };
    throw err;
  });
}

// ---------------------------------------------------------------------------
// Subtitles

const SUBTITLE_FORMATS = new Set(["srt", "vtt"]);
const MAX_SUBTITLE_BYTES = 3 * 1024 * 1024;
// the old OpenSubtitles API's own name for clients without a registered one
const OPENSUBTITLES_AGENT = "TemporaryUserAgent";

/** A language as OpenSubtitles writes it: three letters (eng, fre, spa…). */
export function subtitleLanguage(value) {
  const lang = String(value ?? "eng").toLowerCase();
  if (!/^[a-z]{3}$/.test(lang)) throw new HttpError(400, "Language must be three letters, such as eng");
  return lang;
}

/** The download link's two parts, kept as the file's id: "<vrf>.<file>.<encoding>". */
function fileToken(row) {
  const match = /\/vrf-([0-9a-f]+)\/filead\/(\d+)\.gz$/i.exec(row.SubDownloadLink ?? "");
  if (!match) return null;
  const encoding = /^[A-Za-z0-9-]{1,20}$/.test(row.SubEncoding ?? "") ? row.SubEncoding : "UTF-8";
  return `${match[1]}.${match[2]}.${encoding}`;
}

/**
 * Subtitle files for a film or an episode in one language, the most downloaded
 * first. Anime aren't listed on OpenSubtitles by a number MovieNest has: for
 * them, only a file from this computer works.
 */
export async function findSubtitles(kind, id, season, episode, lang) {
  if (kind === "anime") return { supported: false, files: [] };
  const title = kind === "movie" ? await tmdb.movie(id) : await tmdb.series(id);
  const imdb = /^tt(\d+)$/.exec(title.imdbId ?? "")?.[1];
  if (!imdb) return { supported: true, files: [] };

  // the old API wants its parts in alphabetical order
  const path = kind === "movie"
    ? `/search/imdbid-${imdb}/sublanguageid-${lang}`
    : `/search/episode-${episode}/imdbid-${imdb}/season-${season}/sublanguageid-${lang}`;
  const rows = await cached(`subs:${path}`, async () => {
    const answer = await getJson(env.openSubtitlesUrl + path, { "User-Agent": OPENSUBTITLES_AGENT });
    if (!answer || answer.status >= 500 || answer.status === 429) {
      throw new HttpError(502, "OpenSubtitles could not be reached. Try again in a moment, or load a subtitle file from this computer.");
    }
    return Array.isArray(answer.body) ? answer.body : [];
  }, { minutes: 6 * 60 });

  const seen = new Set();
  const files = rows
    .filter((r) => SUBTITLE_FORMATS.has(String(r.SubFormat).toLowerCase()) && r.SubBad !== "1")
    .filter((r) => kind === "movie" || (Number(r.SeriesSeason) === season && Number(r.SeriesEpisode) === episode))
    .map((r) => ({
      id: fileToken(r),
      name: String(r.SubFileName ?? "Subtitles").replace(/\.(srt|vtt)$/i, ""),
      language: r.LanguageName || lang,
      hearingImpaired: r.SubHearingImpaired === "1",
      // "forced" files only translate signs and foreign-language bits: almost nothing shows
      forced: r.SubForeignPartsOnly === "1" || /(^|[^a-z])forced([^a-z]|$)/i.test(String(r.SubFileName ?? "")),
      downloads: Number(r.SubDownloadsCnt) || 0,
    }))
    .filter((f) => f.id && !seen.has(f.id) && seen.add(f.id))
    // whole-dialogue files first, then the most downloaded
    .sort((a, b) => Number(a.forced) - Number(b.forced) || b.downloads - a.downloads)
    .slice(0, 20);
  return { supported: true, files };
}

/** OpenSubtitles' names for text encodings, as the browser's decoder knows them. */
function decoderLabel(encoding) {
  const e = String(encoding).toLowerCase();
  if (e === "ascii" || e === "utf-8" || e === "utf8") return "utf-8";
  const cp = /^cp(\d+)$/.exec(e);
  if (cp) return `windows-${cp[1]}`;
  return e;
}

/** Bytes to text: UTF-8 when they are, else the encoding OpenSubtitles gave. */
export function subtitleText(bytes, encoding = "UTF-8") {
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    try {
      text = new TextDecoder(decoderLabel(encoding)).decode(bytes);
    } catch {
      text = new TextDecoder("windows-1252").decode(bytes);
    }
  }
  return text.replace(/^﻿/, "");
}

/** One subtitle file's text (SRT or WebVTT), by the id findSubtitles gave it. */
export async function subtitleFile(token) {
  const match = /^([0-9a-f]{1,32})\.(\d{1,12})\.([A-Za-z0-9-]{1,20})$/i.exec(String(token ?? ""));
  if (!match) throw new HttpError(400, "That subtitle file is not valid");
  const [, vrf, fileId, encoding] = match;
  return cached(`subfile:${fileId}`, async () => {
    let res;
    try {
      res = await fetch(`${env.openSubtitlesDownloadUrl}/en/download/src-api/vrf-${vrf}/filead/${fileId}.gz`, {
        headers: { "User-Agent": OPENSUBTITLES_AGENT },
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new HttpError(502, "OpenSubtitles could not be reached. Try again in a moment.");
    }
    if (res.status === 404) throw new HttpError(404, "That subtitle file is no longer on OpenSubtitles. Choose another one.");
    if (!res.ok) throw new HttpError(502, `OpenSubtitles answered with an error (${res.status}). Try another file, or again in a moment.`);
    let bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length > MAX_SUBTITLE_BYTES) throw new HttpError(502, "That subtitle file is too large. Choose another one.");
    // gzip, unless the server already unpacked it
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
      try {
        bytes = gunzipSync(bytes, { maxOutputLength: MAX_SUBTITLE_BYTES });
      } catch {
        throw new HttpError(502, "That subtitle file could not be opened. Choose another one.");
      }
    }
    // a daily download limit answers with a web page instead of a file
    const text = subtitleText(bytes, encoding);
    if (/^\s*<(!doctype|html)/i.test(text)) throw new HttpError(503, "OpenSubtitles is refusing downloads right now (daily limit). Try later, or load a file from this computer.");
    return text;
  }, { minutes: DAY });
}
