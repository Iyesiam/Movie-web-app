import { HttpError } from "../utils/http.js";

export function notFound(req, res) {
  res.status(404).json({ message: "Not found" });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message });
  if (err?.type === "entity.parse.failed") return res.status(400).json({ message: "Request body is not valid JSON" });
  if (err?.type === "entity.too.large") return res.status(413).json({ message: "The request is too large" });
  if (err?.code === "ER_DUP_ENTRY" && /uq_users_email/.test(err.message)) return res.status(409).json({ message: "Someone in the household already uses this email" });
  console.error(err);
  res.status(500).json({ message: "Internal server error" });
}
