// Appearance settings: colour mode and accent. Kept in this browser's
// localStorage and applied as data attributes on <html>; the colours
// themselves are defined in app/globals.css.

export const MODES = ["light", "dark", "system"] as const;
export type Mode = (typeof MODES)[number];

export const ACCENTS = [
  // red first: the player's own colour, and the default
  { id: "crimson", name: "Red", hex: "DC2626" },
  { id: "ocean", name: "Blue", hex: "2563EB" },
  { id: "violet", name: "Violet", hex: "7C4DDB" },
  { id: "jade", name: "Jade", hex: "0F8A6A" },
  { id: "rose", name: "Rose", hex: "DB2777" },
  { id: "ochre", name: "Ochre", hex: "D99A12" },
] as const;
export type Accent = (typeof ACCENTS)[number]["id"];

export type Appearance = { mode: Mode; accent: Accent };

export const DEFAULT_APPEARANCE: Appearance = { mode: "dark", accent: "crimson" };
export const APPEARANCE_KEY = "movienest:appearance";

export function accentHex(accent: Accent): string {
  return ACCENTS.find((a) => a.id === accent)?.hex ?? ACCENTS[0].hex;
}

export function readAppearance(): Appearance {
  try {
    const saved = JSON.parse(localStorage.getItem(APPEARANCE_KEY) ?? "{}");
    return {
      mode: MODES.includes(saved.mode) ? saved.mode : DEFAULT_APPEARANCE.mode,
      accent: ACCENTS.some((a) => a.id === saved.accent) ? saved.accent : DEFAULT_APPEARANCE.accent,
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

/** Sets the attributes on <html>. Returns true if the result is dark. */
export function applyAppearance({ mode, accent }: Appearance): boolean {
  const dark = mode === "dark" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.dataset.accent = accent;
  return dark;
}

/**
 * Runs in <head> before the first paint so a saved mode or accent never
 * flashes the default. Must stay in step with readAppearance / applyAppearance.
 */
export const APPEARANCE_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(APPEARANCE_KEY)})||"{}");var m=s.mode||${JSON.stringify(DEFAULT_APPEARANCE.mode)};var d=m==="dark"||(m==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.dataset.theme=d?"dark":"light";r.dataset.accent=s.accent||${JSON.stringify(DEFAULT_APPEARANCE.accent)};}catch(e){}})();`;
