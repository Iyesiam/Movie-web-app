// Subtitles that MovieNest draws over the player: read from SRT or WebVTT text,
// shown by the player's clock plus an offset (positive: later, negative: earlier).

export type Cue = { start: number; end: number; lines: string[] };

export type SubtitleFile = { id: string; name: string; language: string; hearingImpaired: boolean; forced?: boolean; downloads: number };
export type SubtitleSearch = { supported: boolean; files: SubtitleFile[] };

/** The languages offered, as OpenSubtitles names them. */
export const SUBTITLE_LANGUAGES = [
  { value: "eng", label: "English" },
  { value: "fre", label: "French" },
  { value: "spa", label: "Spanish" },
  { value: "por", label: "Portuguese" },
  { value: "pob", label: "Portuguese (Brazil)" },
  { value: "ger", label: "German" },
  { value: "ita", label: "Italian" },
  { value: "dut", label: "Dutch" },
  { value: "ara", label: "Arabic" },
  { value: "swa", label: "Swahili" },
  { value: "tur", label: "Turkish" },
  { value: "rus", label: "Russian" },
  { value: "jpn", label: "Japanese" },
  { value: "kor", label: "Korean" },
  { value: "chi", label: "Chinese" },
] as const;

// lines that are adverts for the subtitle sites, not dialogue
const ADVERT = /opensubtitles|osdb\.link|become vip member|watch online movies|subtitles for any video|addic7ed\.com|subscene/i;

/** "00:01:02,500" or "01:02.500" (or with a dot) in seconds; null when it isn't a time. */
function seconds(stamp: string): number | null {
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{1,2})[,.](\d{1,3})$/.exec(stamp.trim());
  if (!m) return null;
  const [, h = "0", min, s, ms] = m;
  return Number(h) * 3600 + Number(min) * 60 + Number(s) + Number(ms.padEnd(3, "0")) / 1000;
}

/** Text without markup: <i>, <font>, {\an8} and the like. */
function plain(line: string): string {
  return line
    .replace(/<[^>]+>/g, "")
    .replace(/\{\\[^}]*\}/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .trim();
}

/** The cues of an SRT or WebVTT file, in time order, adverts left out. */
export function parseSubtitles(text: string): Cue[] {
  const cues: Cue[] = [];
  const blocks = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n").split(/\n{2,}/);
  for (const block of blocks) {
    const rows = block.split("\n");
    const at = rows.findIndex((r) => r.includes("-->"));
    if (at === -1) continue;
    const [from, rest = ""] = rows[at].split("-->");
    const start = seconds(from);
    // WebVTT may put settings after the end time ("00:01.000 align:start")
    const end = seconds(rest.trim().split(/\s+/)[0] ?? "");
    if (start === null || end === null || end <= start) continue;
    const lines = rows.slice(at + 1).map(plain).filter(Boolean);
    if (lines.length === 0 || lines.some((l) => ADVERT.test(l))) continue;
    cues.push({ start, end, lines });
  }
  return cues.sort((a, b) => a.start - b.start);
}

/** The cue on screen at `time` (already shifted by the offset), if any. */
export function cueAt(cues: Cue[], time: number): Cue | null {
  // binary search for the last cue starting at or before `time`
  let lo = 0;
  let hi = cues.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].start <= time) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  // overlapping cues: look back a few for one still showing
  for (let i = found; i >= 0 && i >= found - 3; i--) if (cues[i].end > time) return cues[i];
  return null;
}

/** The first cue that starts after `time`. */
export function nextCue(cues: Cue[], time: number): Cue | null {
  return cues.find((c) => c.start > time) ?? null;
}

/** One subtitle file's text from the server. */
export async function fetchSubtitleText(id: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`/api/playback/subtitles/file/${encodeURIComponent(id)}`, { credentials: "same-origin" });
  } catch {
    throw new Error("Cannot reach the server. Check your connection and try again.");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.message ?? "That subtitle file could not be loaded. Choose another one.");
  }
  return res.text();
}

/** "+1.5 s" / "−0.5 s" / "0 s", for the timing control. */
export function offsetWords(offset: number): string {
  const rounded = Math.round(offset * 10) / 10;
  if (rounded === 0) return "In sync as loaded";
  return `${Math.abs(rounded).toFixed(1)} s ${rounded > 0 ? "later" : "earlier"}`;
}
