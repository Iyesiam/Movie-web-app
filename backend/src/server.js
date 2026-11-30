// Database changes first: apply any migrations not yet run (migrations/*.sql,
// once each, in order), so code that needs a new table never meets a database
// without it. A failing migration stops the start, with its error.
import { migrate } from "./db/migrate.js";
import { env } from "./config/env.js";

const applied = await migrate((line) => console.log(`database: ${line}`));
if (applied) console.log(`database: applied ${applied} migration(s) to ${env.db.name}`);

const { default: app } = await import("./app.js");

app.listen(env.port, "127.0.0.1", () => {
  console.log(`MovieNest API listening on http://localhost:${env.port} (${env.nodeEnv})`);
  if (!env.tmdb.token) console.log("TMDB_TOKEN is not set: anime works, movies and series wait for the key (see .env.example)");
});
