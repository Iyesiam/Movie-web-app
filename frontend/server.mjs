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
// 0.0.0.0: reachable from phones and TVs on the home Wi-Fi (the backend refuses other networks)
const hostname = process.env.HOST || "0.0.0.0";

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();
await app.prepare();

http
  .createServer((req, res) => {
    req.headers["x-forwarded-for"] = req.socket.remoteAddress ?? "";
    delete req.headers["x-real-ip"];
    delete req.headers["forwarded"];
    handle(req, res);
  })
  .listen(port, hostname, () => {
    console.log(`MovieNest website on http://localhost:${port} (${dev ? "development" : "production"}), open to the home network`);
  });
