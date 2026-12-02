"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, CalendarClock, Clapperboard, Film, Layers, Play, Ticket, Tv } from "lucide-react";
import { useApi } from "@/lib/useApi";
import type { TrailerItem, Trailers } from "@/lib/types";
import { KIND_LABEL, titleHref } from "@/lib/titles";
import { Badge, Chip } from "@/components/ui/Chip";
import { IconCircle } from "@/components/ui/IconCircle";
import { TrailerSkeleton } from "@/components/ui/Skeleton";
import { LoadError } from "@/components/ui/States";
import { KIND_ICON } from "@/components/titles/TitleCard";
import { TrailerModal } from "@/components/titles/DetailParts";
import { TmdbNotice } from "@/components/titles/TmdbNotice";

const KINDS = [
  { id: "all", label: "All", icon: Clapperboard },
  { id: "movie", label: "Movies", icon: Film },
  { id: "tv", label: "Series", icon: Tv },
] as const;
type KindFilter = (typeof KINDS)[number]["id"];

// Just out: still only in cinemas (films), or out at home in HD (films, and series, which stream or air)
const STATUSES = [
  { id: "any", label: "Any", icon: Layers },
  { id: "cinemas", label: "In cinemas", icon: Ticket },
  { id: "hd", label: "Out in HD", icon: BadgeCheck },
] as const;
type StatusFilter = (typeof STATUSES)[number]["id"];

const shortDate = (day: string) => {
  const d = new Date(`${day}T12:00:00`);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(undefined, {
    weekday: sameYear ? "short" : undefined,
    day: "numeric",
    month: "short",
    year: sameYear ? undefined : "numeric",
  });
};

function TrailerCard({ item: t, onPlay }: { item: TrailerItem; onPlay: () => void }) {
  const picture = t.backdrop ?? t.poster;
  return (
    <div className="group">
      <button
        type="button"
        onClick={onPlay}
        aria-label={`Play the ${t.title} trailer`}
        className="mn-on-picture relative block aspect-video w-full overflow-hidden rounded-[18px] bg-night shadow-card transition-transform active:scale-[0.99]"
      >
        {picture && (
          <Image
            src={picture}
            alt=""
            fill
            sizes="(min-width: 1536px) 24vw, (min-width: 1024px) 32vw, (min-width: 640px) 48vw, 100vw"
            className="object-cover opacity-90 transition-transform duration-500 group-hover:scale-[1.04]"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-black/20" />
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="rounded-full bg-black/40 p-1.5 backdrop-blur-md transition-transform group-hover:scale-110">
            <IconCircle icon={Play} size="2xl" tone="surface" />
          </span>
        </span>
        <span className="absolute inset-x-2 top-2 flex flex-wrap justify-between gap-1">
          <Badge icon={KIND_ICON[t.kind]} tone="glass">
            {KIND_LABEL[t.kind]}
          </Badge>
          {t.home?.inCinemas ? (
            <Badge icon={Ticket} tone="warning">
              In cinemas
            </Badge>
          ) : t.home?.available ? (
            <Badge icon={BadgeCheck} tone="success">
              Out in HD
            </Badge>
          ) : null}
        </span>
        <span className="absolute inset-x-3 bottom-2.5 line-clamp-1 text-left text-xs font-medium text-white/85">{t.trailer.name}</span>
        <span className="absolute inset-0 rounded-[18px] ring-1 ring-black/5 ring-inset transition-colors group-hover:ring-2 group-hover:ring-brand" />
      </button>
      <Link href={titleHref(t)} className="mt-2.5 line-clamp-1 text-sm font-semibold text-ink hover:text-brand-strong">
        {t.title}
      </Link>
      <p className="text-xs text-muted">{[t.date ? `Out ${shortDate(t.date)}` : "Date to come", t.genres.slice(0, 2).join(", ")].filter(Boolean).join(" · ")}</p>
    </div>
  );
}

function Section({
  icon,
  title,
  items,
  empty,
  onPlay,
  filters,
}: {
  icon: typeof Film;
  title: string;
  items: TrailerItem[];
  empty: string;
  onPlay: (t: TrailerItem) => void;
  filters?: React.ReactNode;
}) {
  return (
    <section className="animate-rise">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <IconCircle icon={icon} size="lg" tone="brand" />
        <h2 className="text-xl font-semibold tracking-tight text-ink">{title}</h2>
        {items.length > 0 && <span className="text-sm text-muted tabular-nums">{items.length}</span>}
        {filters && <div className="flex w-full flex-wrap gap-2 sm:ml-auto sm:w-auto">{filters}</div>}
      </div>
      {items.length === 0 ? (
        <p className="rounded-panel bg-surface px-5 py-4 text-sm text-muted shadow-card">{empty}</p>
      ) : (
        <div className="mn-stagger grid gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {items.map((t) => (
            <TrailerCard key={`${t.kind}-${t.id}`} item={t} onPlay={() => onPlay(t)} />
          ))}
        </div>
      )}
    </section>
  );
}

export default function TrailersPage() {
  const data = useApi<Trailers>("/catalog/trailers");
  const [kind, setKind] = useState<KindFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("any");
  const [playing, setPlaying] = useState<TrailerItem | null>(null);

  useEffect(() => {
    document.title = "Trailers · MovieNest";
  }, []);

  const pick = (items: TrailerItem[]) => (kind === "all" ? items : items.filter((t) => t.kind === kind));
  const what = kind === "movie" ? "films" : kind === "tv" ? "series" : "films or series";
  const justOut = (items: TrailerItem[]) => pick(items).filter((t) => (status === "cinemas" ? Boolean(t.home?.inCinemas) : status === "hd" ? Boolean(t.home?.available) : true));
  const justOutEmpty =
    status === "cinemas"
      ? kind === "tv"
        ? "Series don't go to cinemas: they stream or air on TV. Choose Out in HD or Any."
        : "No film from the past three months is still only in cinemas."
      : status === "hd"
        ? `No ${what} from the past three months are out in HD yet.`
        : `No trailers for ${what} that came out in the past three months.`;

  return (
    <div className="space-y-8">
      <header className="animate-rise">
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Trailers</h1>
        <p className="mt-1 text-[15px] text-muted">What&rsquo;s coming in the next three months, and what came out in the past three.</p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {KINDS.map((k) => (
          <Chip key={k.id} icon={k.icon} active={kind === k.id} onClick={() => setKind(k.id)}>
            {k.label}
          </Chip>
        ))}
      </div>

      {data.loading ? (
        <TrailerSkeleton />
      ) : data.error || !data.data ? (
        <LoadError message={data.error ?? "Nothing came back."} onRetry={data.reload} />
      ) : !data.data.tmdbConfigured ? (
        <TmdbNotice />
      ) : (
        <>
          <Section
            icon={CalendarClock}
            title="Coming soon"
            items={pick(data.data.upcoming)}
            empty={`No trailers yet for ${what} coming in the next three months.`}
            onPlay={setPlaying}
          />
          <Section
            icon={Ticket}
            title="Just out"
            items={justOut(data.data.released)}
            empty={justOutEmpty}
            onPlay={setPlaying}
            filters={STATUSES.map((st) => (
              <Chip key={st.id} icon={st.icon} active={status === st.id} onClick={() => setStatus(st.id)}>
                {st.label}
              </Chip>
            ))}
          />
        </>
      )}

      {playing && <TrailerModal trailer={playing.trailer} title={playing.title} onClose={() => setPlaying(null)} />}
    </div>
  );
}
