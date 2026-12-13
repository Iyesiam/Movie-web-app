# MovieNest

A personal movie room, for one person on one computer: movies and series from
TMDB, anime from AniList, played through the vidy.st player. Keeps your list,
remembers where you are in each series, and shows what you watch on a dashboard.

Not meant to be published: it runs on this computer and, for the household, on
the home Wi-Fi only. Pages tell search engines to stay away.

## The household

- **Owner**: the first account, made at `/setup` on the computer MovieNest runs
  on (never from another device). Runs Settings → Household.
- **Roommates**: the owner adds them (name, email, a password) and can give one a
  new password or remove them, list and history included. Each has their own My
  list, Continue watching and dashboard.
- **Making their own account**: with "Let people at home make their own
  account" on, the sign-in page shows **Create your account**. They choose their
  name, email and password and type the household code: the home Wi-Fi password
  (Settings picks the network this Mac has saved; macOS asks the owner to allow
  reading it) or a code the owner types. Only a hash of the code is kept. They
  become members like the ones the owner adds. Update it when the Wi-Fi password
  changes; switch it off any time.
- **Forgot password?** (on the sign-in page): with the household code on, people
  give their email and the code, type a new password twice, see it confirmed,
  and are signed in; their other devices are signed out. The owner can do this
  only on the computer itself. Locked out with the code off: on that computer,
  `cd backend && npm run reset-password` sets anyone's password. The owner can
  also give a member a new password in Settings.
- **Visitors**: with "Let visitors watch as guests" on, the sign-in page shows
  **Continue as guest**. Guests browse and watch; nothing is saved, and they
  have no list or dashboard. Their visit lasts 12 hours; switching guest access
  off signs every guest out.
- **Home Wi-Fi only**: other devices open **http://movienest.local** (announced on
  the home Wi-Fi by `ops/run-name.sh`), or the number address shown in Settings
  for TVs that don't open `.local` names. The backend lets them in only from a
  home-network address and only while this computer is connected to the router
  set in `HOME_ROUTER_MAC`, so on a café's Wi-Fi nobody else gets in, not even
  to a sign-in page. This computer always can, wherever it is, and away from home
  `ops/run-name-here.sh` keeps http://movienest.local working on it alone (registered
  on its own loopback, never announced to the network it is on). `frontend/server.mjs` records each device's real address
  for these checks (a device can't claim to be this computer).

- **Home**: big slides of what's trending, changing every 3 seconds, Continue watching, and rows
  of trending, popular and top rated movies, series and anime.
- **New**: what came out today, yesterday or this week (this computer's time
  zone): new episodes of the series and anime you follow first (your list and
  Continue watching), then other new episodes and new films. Filter by country.
  An episode opens straight in the player.
- **Movies, Series, Anime**: sort (popular, top rated, newest), filter by genre,
  year and country of origin (only Korean, say), and "Show more". Filters live in the address, so Back keeps them.
- **Search**: one box for all three.
- **A title's page**: picture, summary, rating, trailer, cast, details, where to
  watch it in your country (TMDB), similar titles. Click someone in the cast for
  their page: biography and filmography (best known first, or newest). For
  anime, each character's voice actor opens theirs (AniList). Series get a season picker
  and episode list; long anime (One Piece) get numbered episodes in blocks of 100.
- **Player** (`/watch/...`): the vidy.st player in the accent colour, with the
  next and previous episode, across seasons. Opening an episode moves Continue
  watching to it and counts it on the dashboard (a reload within 30 minutes is
  not counted twice). Under the player:
  - **Skip intro / recap / credits**: a button on the video while they play, or
    skipped by themselves (a switch). Times come from introdb.app (series, by IMDb
    id) and AniSkip (anime, by MyAnimeList id); films have none. Neither player
    can be told to jump, so a skip reloads it at the end of the part skipped; the
    credits' button goes to the next episode.
  - **MovieNest subtitles**: found on OpenSubtitles by IMDb id (films, series) in a
    chosen language, or an .srt / .vtt file from the computer (the only way for
    anime). MovieNest draws them over the video from the player's own clock, so
    they can be moved **Earlier** / **Later** by half a second, or lined up with
    **I hear it now** on the next line. The timing is remembered per title. Use
    MovieNest's **Full screen** button to keep them (and Skip) on screen.
  - **Player**: vidy.st or VidLink, remembered per title. For anime, VidLink also
    has the **English dub** (falling back to subtitled when there is none).
- **My list**, **Dashboard** (plays, titles, last 7 days, plays by month as a
  chart or a table, top genres) and **Settings** (light / dark / like my Mac,
  accent colour, whether TMDB is connected).

The player's addresses:

| What | Address |
| --- | --- |
| Movie | `https://www.vidy.st/movie/{tmdbId}?color=DC2626` |
| Series episode | `https://www.vidy.st/tv/{tmdbId}/{season}/{episode}?color=…&nextEpisode=true&episodeSelector=true` |
| Anime episode | `https://www.vidy.st/anime/{anilistId}/{episode}?color=…&nextEpisode=true&episodeSelector=true` |
| VidLink movie / episode | `https://vidlink.pro/movie/{tmdbId}` · `https://vidlink.pro/tv/{tmdbId}/{season}/{episode}` |
| VidLink anime | `https://vidlink.pro/anime/{malId}/{episode}/{sub or dub}?fallback=true` |

A start second is `progress=` on vidy.st and `startAt=` on VidLink.

shown in an iframe with `allow="encrypted-media; autoplay *; fullscreen *"`.
The players refuse to run inside a sandbox, so their ads can open tabs: close them,
and never install anything it offers.

## Running it

Needs Node 22 and MySQL 8 or later.

```bash
# backend (API on http://localhost:5080)
cd backend
cp .env.example .env      # then fill in the database settings and TMDB_TOKEN
npm install
npm run dev               # creates the database and its tables on the first start

# frontend (the site on http://localhost:3020)
cd frontend
cp .env.example .env.local
npm install
npm run dev               # or, for the household (faster): npm run build && npm start
```

Open http://localhost (or http://localhost:3020 with `npm run dev` before PORT=80): the first time it asks you to make your account.

**TMDB key**: on themoviedb.org, Settings → API, create a key for personal,
non-commercial use, and put the **API Read Access Token** after `TMDB_TOKEN=` in
`backend/.env`; restart the backend. Until then anime works and movies and
series show what to do.

## Running by itself at home

`bash ops/install.sh` (once) makes macOS run MovieNest whenever this Mac is on
the home Wi-Fi, with nobody starting anything:

- a watcher (`ops/watch.sh`) runs at login, every minute and whenever the network
  changes. It keeps MySQL, the API and the website running wherever the Mac is
  (on this Mac, MovieNest works anywhere), and announces `movienest.local` only
  on the home router's network (`HOME_ROUTER_MAC`); anywhere else the name is
  registered for this Mac alone, so the same address works on it everywhere.
- launchd restarts the API or the website if either stops. The website is
  rebuilt first when the code changed since the last build.
- `bash ops/status.sh` shows what is running; logs are in
  `~/Library/Logs/MovieNest/`. `bash ops/uninstall.sh` removes it all.
- The Mac must be awake for others to watch. While it is on the home Wi-Fi,
  plugged in or on battery, the watcher keeps it from sleeping by itself
  (`ops/run-awake.sh`, macOS's `caffeinate`; the screen still turns off). Away
  from home it sleeps as usual. A closed lid still sleeps a MacBook, so leave it open.
- After moving the project or changing Node version, run `bash ops/install.sh` again.

## Settings

Every setting is in `backend/.env.example` and `frontend/.env.example`, with what
it does. Secrets (the database password, the TMDB token) live only in the `.env`
files, which git ignores.

## How it is built

- `backend/`: Node + Express + MySQL. `src/services/tmdb.js` and `anilist.js`
  turn both sources into the same "title" shape and keep answers for
  `CACHE_MINUTES`; the TMDB token never reaches the browser. Database changes
  are numbered files in `migrations/`, applied once each when the server starts;
  never edit one that has run, add the next number.
- `frontend/`: Next.js 15 + TypeScript + Tailwind v4, DM Sans. The browser only
  talks to `/api`, which Next forwards to the backend, so the session cookie
  stays first-party. Colours are theme tokens in `src/app/globals.css`.
- The 2023 static version is kept in `legacy/`.

## Checks

```bash
cd backend && npm test        # 28 integration tests on a separate movienest_test database,
                              # against a fake TMDB and AniList (no internet or key needed)
cd frontend && npm run typecheck && npm run lint && npm run build
```

Film and series data from [TMDB](https://www.themoviedb.org); this product uses
the TMDB API but is not endorsed or certified by TMDB. Anime data from
[AniList](https://anilist.co).
