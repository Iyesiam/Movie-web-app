import { HttpError } from "./http.js";

/** Trimmed text between min and max characters, or a 400 naming the field. */
export function text(value, label, { min = 1, max = 255 } = {}) {
  const result = typeof value === "string" ? value.trim() : "";
  if (result.length < min) throw new HttpError(400, min === 1 ? `${label} is required` : `${label} must be at least ${min} characters`);
  if (result.length > max) throw new HttpError(400, `${label} must be ${max} characters or fewer`);
  return result;
}

export function email(value) {
  const result = text(value, "Email", { max: 191 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) throw new HttpError(400, "Enter a valid email address");
  return result;
}

/** A whole number in [min, max]. Empty gives `fallback` when one is given (even undefined), else a 400. */
export function int(value, label, options = {}) {
  const { min = 1, max = 2 ** 31 - 1, fallback } = options;
  if ((value === undefined || value === null || value === "") && Object.hasOwn(options, "fallback")) return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) throw new HttpError(400, `${label} must be a whole number from ${min} to ${max}`);
  return number;
}

export const KINDS = ["movie", "tv", "anime"];

export function kind(value) {
  if (!KINDS.includes(value)) throw new HttpError(400, "Kind must be movie, tv or anime");
  return value;
}
