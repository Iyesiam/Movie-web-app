// Serves the website on the home network. It is the one place that knows which
// device sent a request (the socket's address), so it writes that into
// X-Forwarded-For, replacing anything the device claimed, before Next forwards
// /api/* to the backend. The backend's "home Wi-Fi only" and "set up on this
// computer only" checks rely on it. Run with `npm run dev` or `npm start`.
import http from "node:http";
import next from "next";
import nextEnv from "@next/env";

const dev = process.env.NODE_ENV !== "production";
// .env.local, read now so PORT and HOST below can come from it
nextEnv.loadEnvConfig(process.cwd(), dev);
const port = Number(process.env.PORT || 3020);
// 0.0.0.0: reachable from phones and TVs on the home Wi-Fi (other networks are refused below)
const hostname = process.env.HOST || "0.0.0.0";

const API_URL = process.env.API_URL || "http://localhost:5080";

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();
await app.prepare();

const isLoopback = (ip) => ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1";
const isPrivate = (ip) => {
  const m = /^(?:::ffff:)?(\d+)\.(\d+)\.\d+\.\d+$/.exec(ip);
  if (m) return m[1] === "10" || (m[1] === "192" && m[2] === "168") || (m[1] === "172" && +m[2] >= 16 && +m[2] <= 31);
  return /^(fe80:|fc|fd)/i.test(ip);
};

// Whether this computer is on the home Wi-Fi, asked of the API at most every 15 seconds
let home = { at: 0, value: false };
async function atHome() {
  if (Date.now() - home.at < 15_000) return home.value;
  const value = await fetch(`${API_URL}/health/network`, { signal: AbortSignal.timeout(3000) })
    .then((r) => r.json())
    .then((b) => b.home === true)
    .catch(() => false);
  home = { at: Date.now(), value };
  return value;
}

// What another device gets when this computer is not at home: nothing of the app at all
const AWAY_PAGE = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Not available</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0e0c10;color:#a39ca8;font:15px system-ui,sans-serif">Not available on this network.</body></html>`;

http
  .createServer(async (req, res) => {
    const ip = req.socket.remoteAddress ?? "";
    // This computer always gets in, wherever it is. Others only from a home address while it is at home.
    if (!isLoopback(ip) && !(isPrivate(ip) && (await atHome()))) {
      res.writeHead(403, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      return res.end(AWAY_PAGE);
    }
    req.headers["x-forwarded-for"] = ip;
    delete req.headers["x-real-ip"];
    delete req.headers["forwarded"];
    handle(req, res);
  })
  .listen(port, hostname, () => {
    console.log(`MovieNest website on http://localhost${port === 80 ? "" : `:${port}`} (${dev ? "development" : "production"}), open to the home network`);
  });
