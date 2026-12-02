"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CalendarDays, ChevronRight, Clock, ExternalLink, Film, Play, Star, UserRound, X } from "lucide-react";
import type { Person, Providers, Title, Trailer } from "@/lib/types";
import { KIND_LABEL } from "@/lib/titles";
import { Badge } from "@/components/ui/Chip";
import { Button, ButtonLink } from "@/components/ui/Button";
import { IconCircle } from "@/components/ui/IconCircle";
import { KIND_ICON } from "./TitleCard";
import { ListButton } from "./ListButton";
import { useSession } from "@/components/layout/AuthProvider";

/** The top of a title's page: its picture, name, facts and the main buttons. */
export function DetailHero({
  title: t,
  facts,
  playHref,
  playLabel,
  inList,
  onListChange,
  trailer,
  notice,
}: {
  title: Title;
  facts: { icon: typeof Clock; text: string }[];
  playHref: string | null;
  playLabel: string;
  inList: boolean;
  onListChange: (v: boolean) => void;
  trailer: Trailer;
  /** a line under the buttons, such as why there is no Play */
  notice?: React.ReactNode;
}) {
  const [showTrailer, setShowTrailer] = useState(false);
  const { user } = useSession();
  return (
    <section className="mn-on-picture relative min-h-[52vh] overflow-hidden rounded-card bg-night">
      {(t.backdrop || t.poster) && <Image src={(t.backdrop || t.poster)!} alt="" fill priority sizes="100vw" className="object-cover opacity-90" />}
      <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/60 to-black/10" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
      <div className="relative flex animate-rise flex-col gap-6 p-6 sm:flex-row sm:items-end sm:p-10 lg:min-h-[52vh]">
        {t.poster && (
          <div className="relative hidden aspect-[2/3] w-52 shrink-0 overflow-hidden rounded-[20px] shadow-pop sm:block">
            <Image src={t.poster} alt={`${t.title} poster`} fill sizes="208px" className="object-cover" />
          </div>
        )}
        <div className="max-w-3xl">
          <div className="flex flex-wrap gap-2">
            <Badge icon={KIND_ICON[t.kind]} tone="glass">
              {KIND_LABEL[t.kind]}
            </Badge>
            {t.rating && (
              <Badge icon={Star} tone="glass">
                {t.rating.toFixed(1)}
              </Badge>
            )}
            {facts.map((f) => (
              <Badge key={f.text} icon={f.icon} tone="glass">
                {f.text}
              </Badge>
            ))}
          </div>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">{t.title}</h1>
          {t.genres.length > 0 && <p className="mt-2 text-sm text-white/70">{t.genres.join(" · ")}</p>}
          <p className="mt-4 line-clamp-5 max-w-2xl text-[15px] leading-relaxed whitespace-pre-line text-white/85">{t.overview || "No summary yet."}</p>
          <div className="mt-6 flex flex-wrap items-start gap-2">
            {playHref && (
              <ButtonLink href={playHref} icon={Play} size="lg">
                {playLabel}
              </ButtonLink>
            )}
            {trailer && (
              <Button icon={Film} variant="glass" size="lg" onClick={() => setShowTrailer(true)}>
                Trailer
              </Button>
            )}
            {user.role !== "guest" && <ListButton title={t} inList={inList} onChange={onListChange} />}
          </div>
          {notice}
        </div>
      </div>
      {showTrailer && trailer && <TrailerModal trailer={trailer} title={t.title} onClose={() => setShowTrailer(false)} />}
    </section>
  );
}

/** A YouTube trailer over the page; a click outside or the X closes it. */
export function TrailerModal({ trailer, title, onClose }: { trailer: NonNullable<Trailer>; title: string; onClose: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={`${title} trailer`} className="fixed inset-0 z-50 flex animate-fade items-center justify-center bg-scrim p-4" onClick={onClose}>
      <div className="w-full max-w-5xl animate-pop" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="truncate font-semibold text-white">{trailer.name}</p>
          <button type="button" onClick={onClose} aria-label="Close the trailer" className="rounded-full">
            <IconCircle icon={X} size="xl" tone="surface" />
          </button>
        </div>
        <div className="aspect-video overflow-hidden rounded-card bg-night shadow-pop">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${trailer.key}?autoplay=1&rel=0`}
            title={`${title}: ${trailer.name}`}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            className="size-full"
          />
        </div>
      </div>
    </div>
  );
}

export function Card({ icon, title, children, className }: { icon: typeof Clock; title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`animate-rise rounded-card bg-surface p-6 shadow-card ${className ?? ""}`}>
      <div className="mb-4 flex items-center gap-3">
        <IconCircle icon={icon} size="lg" tone="brand" />
        <h2 className="text-lg font-semibold tracking-tight text-ink">{title}</h2>
      </div>
      {children}
    </section>
  );
}

/** The people in a title: an actor (or an anime character's voice actor) opens their page and filmography. */
export function CastList({ cast }: { cast: Person[] }) {
  if (cast.length === 0) return <p className="text-sm text-muted">No cast listed yet.</p>;
  return (
    <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2 xl:grid-cols-3">
      {cast.map((p) => {
        const inner = (
          <>
            <span className="relative size-12 shrink-0 overflow-hidden rounded-full bg-subtle">
              {p.photo ? <Image src={p.photo} alt="" fill sizes="48px" className="object-cover" /> : <UserRound className="m-auto mt-3.5 size-5 text-faint" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">{p.name}</span>
              <span className="block truncate text-xs text-muted">{p.role}</span>
            </span>
            {p.person && <IconCircle icon={ChevronRight} size="sm" className="opacity-0 transition-opacity group-hover:opacity-100" />}
          </>
        );
        return (
          <li key={`${p.name}-${p.role}`}>
            {p.person ? (
              <Link href={`/people/${p.person.source}/${p.person.id}`} className="group flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-subtle">
                {inner}
              </Link>
            ) : (
              <div className="flex items-center gap-3 p-2">{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function FactList({ facts }: { facts: { label: string; value: string | null | undefined }[] }) {
  const shown = facts.filter((f) => f.value);
  return (
    <dl className="divide-y divide-line">
      {shown.map((f) => (
        <div key={f.label} className="flex justify-between gap-4 py-2.5 text-sm">
          <dt className="text-muted">{f.label}</dt>
          <dd className="text-right font-medium text-ink">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** "Where to watch" in the country set on the server (TMDB_REGION). */
export function WhereToWatch({ providers }: { providers: Providers }) {
  const groups = providers ? ([["Streaming", providers.stream], ["Rent", providers.rent], ["Buy", providers.buy]] as const).filter(([, list]) => list.length) : [];
  if (!providers || groups.length === 0) return <p className="text-sm text-muted">Not offered by any service in your country right now.</p>;
  return (
    <div className="space-y-4">
      {groups.map(([label, list]) => (
        <div key={label}>
          <p className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">{label}</p>
          <div className="flex flex-wrap gap-2">
            {list.map((p) => (
              <span key={p.name} className="inline-flex items-center gap-2 rounded-full bg-subtle py-1 pr-3 pl-1 text-sm font-medium text-ink-2">
                {p.logo && (
                  <span className="relative size-6 overflow-hidden rounded-full">
                    <Image src={p.logo} alt="" fill sizes="24px" className="object-cover" />
                  </span>
                )}
                {p.name}
              </span>
            ))}
          </div>
        </div>
      ))}
      {providers.link && (
        <a href={providers.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline">
          <IconCircle icon={ExternalLink} size="sm" tone="brand" />
          See all on TMDB
        </a>
      )}
    </div>
  );
}

export const FACT_ICONS = { CalendarDays, Clock };
