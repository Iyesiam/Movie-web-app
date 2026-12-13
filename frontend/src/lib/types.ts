// The shapes the API answers with (backend/src/services/tmdb.js and anilist.js)

export type Kind = "movie" | "tv" | "anime";

export type Title = {
  kind: Kind;
  id: number;
  title: string;
  overview: string;
  poster: string | null;
  backdrop: string | null;
  year: number | null;
  rating: number | null;
  genres: string[];
  /** anime only: episodes out so far */
  episodes?: number | null;
  format?: string | null;
  color?: string | null;
};

export type PersonRef = { source: "tmdb" | "anilist"; id: number };
export type Person = { name: string; role: string; photo: string | null; person?: PersonRef | null };
export type Credit = Title & { role: string; episodeCount: number | null };
export type PersonDetails = {
  source: "tmdb" | "anilist";
  id: number;
  name: string;
  nativeName?: string | null;
  photo: string | null;
  biography: string;
  knownFor: string | null;
  birthday: string | null;
  deathday: string | null;
  placeOfBirth: string | null;
  credits: Credit[];
};
export type NewEpisode = { season: number | null; number: number; name: string | null; still: string | null; date: string };
/** films: "hd" out at home (plays), "cinema" opened in cinemas, not out at home yet (homeDate: when it will be, if known) */
export type NewTitle = Title & { episode?: NewEpisode; release?: "hd" | "cinema"; homeDate?: string | null };
export type NewReleases = {
  range: { name: "today" | "yesterday" | "week"; from: string; to: string };
  /** films out in HD cover the past three months, whatever the range */
  hdRange: { from: string; to: string };
  tmdbConfigured: boolean;
  following: NewTitle[];
  series: NewTitle[];
  anime: NewTitle[];
  movies: NewTitle[];
  cinemas: NewTitle[];
};
export type Country = { id: string; name: string };
export type Trailer = { key: string; name: string; published?: string | null } | null;
/** A film is played only once it is out at home (digital, disc or TV): before that only cinema recordings exist. */
export type HomeRelease = { available: boolean; inCinemas: boolean; cinemaDate: string | null; homeDate: string | null };
export type TrailerItem = Title & { date: string | null; trailer: NonNullable<Trailer>; home: HomeRelease | null };
export type Trailers = { tmdbConfigured: boolean; upcoming: TrailerItem[]; released: TrailerItem[] };
export type Provider = { name: string; logo: string | null };
export type Providers = { region: string; link: string | null; stream: Provider[]; rent: Provider[]; buy: Provider[] } | null;

export type MovieDetails = Title & {
  imdbId: string | null;
  tagline: string;
  releaseDate: string | null;
  runtime: number | null;
  voteCount: number;
  directors: string[];
  cast: Person[];
  trailer: Trailer;
  providers: Providers;
  home: HomeRelease;
  similar: Title[];
};

export type SeasonSummary = { number: number; name: string; episodeCount: number; airDate: string | null; poster: string | null };

export type SeriesDetails = Title & {
  imdbId: string | null;
  tagline: string;
  firstAirDate: string | null;
  status: string | null;
  episodeRuntime: number | null;
  voteCount: number;
  creators: string[];
  seasonCount: number;
  episodeCount: number | null;
  seasons: SeasonSummary[];
  cast: Person[];
  trailer: Trailer;
  providers: Providers;
  similar: Title[];
};

export type Episode = { number: number; name: string; overview?: string; still: string | null; airDate?: string | null; runtime?: number | null; rating?: number | null };
export type Season = { number: number; name: string; overview: string; episodes: Episode[] };

export type AnimeDetails = Title & {
  /** MyAnimeList's number for it, when AniList knows it */
  malId: number | null;
  totalEpisodes: number | null;
  status: string;
  duration: number | null;
  season: string | null;
  nextEpisode: { number: number; airsAt: string } | null;
  studios: string[];
  trailer: Trailer;
  episodeList: Episode[];
  cast: Person[];
  similar: Title[];
};

export type Row = { key: string; title: string; href: string | null; items: Title[] };
export type Home = { tmdbConfigured: boolean; hero: Title[]; rows: Row[] };
export type Genre = { id: number | string; name: string };
export type BrowsePage = { items: Title[]; page: number; pages: number; genres: Genre[]; countries: { id: string; name: string }[] };
/** A person found by search (TMDB): opens their page at /people/tmdb/:id */
export type PersonHit = { source: "tmdb" | "anilist"; id: number; name: string; photo: string | null; knownFor: string | null };
export type SearchResult = { query: string; tmdbConfigured: boolean; movies: Title[]; series: Title[]; anime: Title[]; people: PersonHit[] };

export type SavedTitle = Pick<Title, "kind" | "id" | "title" | "poster" | "backdrop"> & { year?: number | null; rating?: number | null; addedAt?: string };
export type Progress = SavedTitle & { season: number | null; episode: number | null; episodeCount: number | null; lastWatchedAt: string };
export type TitleState = { inList: boolean; progress: Omit<Progress, keyof SavedTitle> | null };

export type Stats = {
  plays: number;
  titles: number;
  lastWeek: number;
  listed: number;
  byKind: { kind: Kind; plays: number; titles: number }[];
  months: { month: string; movie: number; tv: number; anime: number }[];
  genres: { name: string; plays: number }[];
};

export type Role = "owner" | "member" | "guest";
export type User = { id: number; email: string | null; fullName: string; role: Role };
export type Member = { id: number; fullName: string; email: string; createdAt: string; lastSignInAt: string | null };
export type Household = { members: Member[]; guestAccess: boolean; selfSignup: { on: boolean; hint: string | null }; name: string; address: string | null; homeNetwork: { configured: boolean; onHomeNow: boolean } };
export type AuthStatus = { needsSetup: boolean; tmdbConfigured: boolean; guestAccess: boolean; selfSignup: boolean; joinHint: string | null; onThisComputer: boolean };

/** A part of an episode the player can jump past, in seconds. */
export type SkipSegment = { type: "intro" | "recap" | "credits"; start: number; end: number };
export type Skips = { status: "found" | "none" | "unavailable"; segments: SkipSegment[] };
