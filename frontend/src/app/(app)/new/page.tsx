"use client";

import { Suspense, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BadgeCheck, CalendarClock, CalendarRange, Clapperboard, Film, Heart, History, Layers, Play, Sparkles, Ticket, Tv } from "lucide-react";
import { query } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import type { NewReleases, NewTitle } from "@/lib/types";
import { KIND_LABEL, titleHref } from "@/lib/titles";
import { Badge, Chip } from "@/components/ui/Chip";
import { IconCircle } from "@/components/ui/IconCircle";
import { GridSkeleton } from "@/components/ui/Skeleton";
import { LoadError } from "@/components/ui/States";
import { CountrySelect, NEW_PAGE_COUNTRIES } from "@/components/titles/CountrySelect";
import { KIND_ICON } from "@/components/titles/TitleCard";
import { TmdbNotice } from "@/components/titles/TmdbNotice";
import { useSession } from "@/components/layout/AuthProvider";

const RANGES = [
  { id: "today", label: "Today", icon: CalendarClock },
  { id: "yesterday", label: "Yesterday", icon: History },
  { id: "week", label: "This week", icon: CalendarRange },
] as const;

const KINDS = [
  { id: "all", label: "All", icon: Clapperboard },
  { id: "movie", label: "Movies", icon: Film },
  { id: "tv", label: "Series", icon: Tv },
  { id: "anime", label: "Anime", icon: Sparkles },
] as const;
type KindFilter = (typeof KINDS)[number]["id"];

// Films still only in cinemas, or out at home in HD (series and anime episodes are out at home: they stream or air)
const STATUSES = [
  { id: "any", label: "Any", icon: Layers },
  { id: "hd", label: "Out in HD", icon: BadgeCheck },
  { id: "cinemas", label: "In cinemas", icon: Ticket },
] as const;
type StatusFilter = (typeof STATUSES)[number]["id"];

const shortDate = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** An episode goes straight to the player; a film to its page. */
function hrefFor(t: NewTitle) {
  if (t.kind === "tv" && t.episode) return `/watch/tv/${t.id}/${t.episode.season ?? 1}/${t.episode.number}`;
  if (t.kind === "anime" && t.episode) return `/watch/anime/${t.id}/${t.episode.number}`;
  return titleHref(t);
}

function whatsNew(t: NewTitle) {
  if (!t.episode) return t.release === "cinema" ? "In cinemas" : "Out in HD";
  return t.episode.season != null ? `S${t.episode.season} · E${t.episode.number}` : `Episode ${t.episode.number}`;
}

function NewCard({ title: t }: { title: NewTitle }) {
  const label = whatsNew(t);
  return (
    <Link href={hrefFor(t)} className="group block rounded-[18px]">
      <div className="mn-on-picture relative aspect-[2/3] overflow-hidden rounded-[18px] bg-subtle shadow-card">
        {t.poster ? (
          <Image src={t.poster} alt="" fill sizes="(min-width: 1280px) 16vw, (min-width: 768px) 22vw, 45vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
        ) : (
          <div className="flex h-full items-center justify-center">
            <IconCircle icon={KIND_ICON[t.kind]} size="2xl" />
          </div>
        )}
        <div className="absolute inset-x-2 top-2 flex justify-between gap-1">
          <Badge icon={t.episode ? Play : t.release === "cinema" ? Ticket : BadgeCheck} tone={t.episode ? "brand" : t.release === "cinema" ? "warning" : "success"}>
            {label}
          </Badge>
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-3 pt-10">
          {t.episode?.name && <p className="line-clamp-1 text-xs font-medium text-white/85">{t.episode.name}</p>}
          {t.release === "hd" && t.homeDate && <p className="line-clamp-1 text-xs font-medium text-white/85">In HD since {shortDate(t.homeDate)}</p>}
          {t.release === "cinema" && <p className="line-clamp-1 text-xs font-medium text-white/85">{t.homeDate ? `In HD from ${shortDate(t.homeDate)}` : "HD date not known yet"}</p>}
        </div>
        <div className="absolute inset-0 rounded-[18px] ring-1 ring-black/5 ring-inset transition-colors group-hover:ring-2 group-hover:ring-brand" />
      </div>
      <p className="mt-2.5 line-clamp-1 text-sm font-semibold text-ink">{t.title}</p>
      <p className="text-xs text-muted">{[KIND_LABEL[t.kind], t.year].filter(Boolean).join(" · ")}</p>
    </Link>
  );
}

function Section({ icon, title, items, empty }: { icon: typeof Film; title: string; items: NewTitle[]; empty: string }) {
  return (
    <section className="animate-rise">
      <div className="mb-4 flex items-center gap-3">
        <IconCircle icon={icon} size="lg" tone="brand" />
        <h2 className="text-xl font-semibold tracking-tight text-ink">{title}</h2>
        {items.length > 0 && <span className="text-sm text-muted tabular-nums">{items.length}</span>}
      </div>
      {items.length === 0 ? (
        <p className="rounded-panel bg-surface px-5 py-4 text-sm text-muted shadow-card">{empty}</p>
      ) : (
        <div className="mn-stagger grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {items.map((t) => (
            <NewCard key={`${t.kind}-${t.id}`} title={t} />
          ))}
        </div>
      )}
    </section>
  );
}

function NewPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { user } = useSession();
  const range = (RANGES.find((r) => r.id === params.get("range"))?.id ?? "today") as NewReleases["range"]["name"];
  const country = params.get("country") ?? "";
  const kind = (KINDS.find((k) => k.id === params.get("kind"))?.id ?? "all") as KindFilter;
  const status = (STATUSES.find((st) => st.id === params.get("status"))?.id ?? "any") as StatusFilter;
  const data = useApi<NewReleases>(`/catalog/new${query({ range, country })}`);

  useEffect(() => {
    document.title = "New · MovieNest";
  }, []);

  const set = (next: { range?: string; country?: string; kind?: string; status?: string }) => {
    const m = { range, country, kind, status, ...next };
    router.replace(
      `${pathname}${query({ range: m.range === "today" ? "" : m.range, country: m.country, kind: m.kind === "all" ? "" : m.kind, status: m.status === "any" ? "" : m.status })}`,
      { scroll: false },
    );
  };
  // which titles and sections the kind and status filters leave
  const kindOk = (k: NewTitle["kind"]) => kind === "all" || kind === k;
  const statusOk = (t: NewTitle) => status === "any" || (status === "cinemas" ? t.release === "cinema" : t.release !== "cinema");
  const shows = (k: NewTitle["kind"], release: "hd" | "cinema" = "hd") => kindOk(k) && (status === "any" || (status === "cinemas") === (release === "cinema"));
  const from = country ? " from that country" : "";

  const when = range === "today" ? "today" : range === "yesterday" ? "yesterday" : "this week";
  const dates =
    data.data &&
    (data.data.range.from === data.data.range.to
      ? new Date(`${data.data.range.from}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })
      : `${new Date(`${data.data.range.from}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" })} – ${new Date(`${data.data.range.to}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`);

  return (
    <div className="space-y-8">
      <header className="animate-rise">
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">New</h1>
        <p className="mt-1 text-[15px] text-muted">What came out {when}{dates ? ` · ${dates}` : ""}: new episodes of series and anime, and films that opened in cinemas (those play once they&rsquo;re out in HD). Films out at home in full HD cover the past three months.</p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {RANGES.map((r) => (
          <Chip key={r.id} icon={r.icon} active={range === r.id} onClick={() => set({ range: r.id })}>
            {r.label}
          </Chip>
        ))}
        <CountrySelect countries={NEW_PAGE_COUNTRIES} value={country} onChange={(c) => set({ country: c })} />
      </div>
      <div className="-mt-4 flex flex-wrap items-center gap-2">
        {KINDS.map((k) => (
          <Chip key={k.id} icon={k.icon} active={kind === k.id} onClick={() => set({ kind: k.id })}>
            {k.label}
          </Chip>
        ))}
        <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden />
        {STATUSES.map((st) => (
          <Chip key={st.id} icon={st.icon} active={status === st.id} onClick={() => set({ status: st.id })}>
            {st.label}
          </Chip>
        ))}
      </div>

      {data.loading ? (
        <GridSkeleton count={12} label="Finding what's new" />
      ) : data.error || !data.data ? (
        <LoadError message={data.error ?? "Nothing came back."} onRetry={data.reload} />
      ) : (
        <>
          {!data.data.tmdbConfigured && <TmdbNotice />}
          {status === "cinemas" && kind !== "all" && kind !== "movie" ? (
            <p className="rounded-panel bg-surface px-5 py-4 text-sm text-muted shadow-card">
              {kind === "tv" ? "Series" : "Anime"} don&rsquo;t open in cinemas: new episodes stream or air on TV. Choose Out in HD or Any to see them.
            </p>
          ) : (
            <>
              {user.role !== "guest" && (
                <Section
                  icon={Heart}
                  title="From your list"
                  items={data.data.following.filter((t) => kindOk(t.kind) && statusOk(t))}
                  empty={`Nothing new ${when} from your list or Continue watching that matches. Add titles to My list and what's new from them shows up here first.`}
                />
              )}
              {shows("tv") && <Section icon={Tv} title="New episodes" items={data.data.series} empty={`No new series episodes ${when}${from}.`} />}
              {shows("anime") && <Section icon={Sparkles} title="Anime episodes" items={data.data.anime} empty={`No new anime episodes ${when}${from}.`} />}
              {shows("movie") && (
                <Section icon={BadgeCheck} title="Films out in HD · past 3 months" items={data.data.movies} empty={`No films came out at home in HD in the past three months${from}.`} />
              )}
              {shows("movie", "cinema") && (
                <Section
                  icon={Ticket}
                  title="In cinemas"
                  items={data.data.cinemas ?? []}
                  empty={`No films opened in cinemas ${when}${from}. Try This week.`}
                />
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<GridSkeleton count={12} />}>
      <NewPage />
    </Suspense>
  );
}
