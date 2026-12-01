"use client";

import { use, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowDownWideNarrow, CalendarClock, Clapperboard, Film, Layers, MapPin, Sparkles, Star, Tv, UserRound } from "lucide-react";
import { useApi } from "@/lib/useApi";
import type { Credit, Kind, PersonDetails } from "@/lib/types";
import { cn } from "@/lib/cn";
import { Badge, Chip } from "@/components/ui/Chip";
import { IconCircle } from "@/components/ui/IconCircle";
import { DetailSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, LoadError } from "@/components/ui/States";
import { TitleCard } from "@/components/titles/TitleCard";
import { TitleRow } from "@/components/titles/TitleRow";

const KINDS: { id: Kind | "all"; label: string; icon: typeof Film }[] = [
  { id: "all", label: "Everything", icon: Layers },
  { id: "movie", label: "Movies", icon: Film },
  { id: "tv", label: "Series", icon: Tv },
  { id: "anime", label: "Anime", icon: Sparkles },
];

const longDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });

function age(birthday: string, until?: string | null) {
  const from = new Date(`${birthday}T12:00:00`);
  const to = until ? new Date(`${until}T12:00:00`) : new Date();
  let years = to.getFullYear() - from.getFullYear();
  if (to < new Date(to.getFullYear(), from.getMonth(), from.getDate())) years -= 1;
  return years;
}

/** An actor, director or voice actor: who they are, what they're known for, and everything they're in. */
export default function PersonPage({ params }: { params: Promise<{ source: string; id: string }> }) {
  const { source, id: rawId } = use(params);
  const id = Number(rawId);
  const valid = (source === "tmdb" || source === "anilist") && Number.isInteger(id) && id > 0;
  const person = useApi<PersonDetails>(valid ? `/catalog/${source === "tmdb" ? "person" : "staff"}/${id}` : null);
  const [kind, setKind] = useState<Kind | "all">("all");
  const [order, setOrder] = useState<"known" | "newest">("known");
  const [fullBio, setFullBio] = useState(false);

  useEffect(() => {
    if (person.data) document.title = `${person.data.name} · MovieNest`;
  }, [person.data]);

  const credits = useMemo(() => {
    const list = (person.data?.credits ?? []).filter((c) => kind === "all" || c.kind === kind);
    return order === "newest" ? [...list].sort((a, b) => (b.year ?? 0) - (a.year ?? 0)) : list;
  }, [person.data, kind, order]);

  if (!valid || person.status === 404) notFound();
  if (person.loading || (!person.data && !person.error)) return <DetailSkeleton />;
  if (person.error || !person.data) return <LoadError message={person.error ?? "Nothing came back."} onRetry={person.reload} />;

  const p = person.data;
  // the "known for" row: their most rated real roles (cameos are listed last by the server)
  const knownFor = p.credits.filter((c) => !/^(self|himself|herself)/i.test(c.role)).slice(0, 12);
  const kindsPresent = KINDS.filter((k) => k.id === "all" || p.credits.some((c) => c.kind === k.id));
  const bio = p.biography.trim();

  return (
    <div className="space-y-8">
      <section className="flex animate-rise flex-col gap-6 rounded-card bg-surface p-6 shadow-card sm:flex-row sm:p-8">
        <div className="relative aspect-[2/3] w-40 shrink-0 self-center overflow-hidden rounded-[20px] bg-subtle shadow-card sm:w-52 sm:self-start">
          {p.photo ? <Image src={p.photo} alt={p.name} fill priority sizes="208px" className="object-cover" /> : <UserRound className="m-auto mt-20 size-10 text-faint" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-2">
            {p.knownFor && (
              <Badge icon={Clapperboard} tone="brand">
                {p.knownFor}
              </Badge>
            )}
            <Badge icon={Star}>{p.credits.length} titles</Badge>
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{p.name}</h1>
          {p.nativeName && <p className="mt-1 text-sm text-muted">{p.nativeName}</p>}
          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {p.birthday && (
              <div className="flex items-center gap-2">
                <IconCircle icon={CalendarClock} size="sm" />
                <dt className="sr-only">Born</dt>
                <dd className="text-ink-2">
                  Born {longDate(p.birthday)}
                  {!p.deathday && p.birthday.length === 10 && ` · ${age(p.birthday)} years old`}
                </dd>
              </div>
            )}
            {p.deathday && (
              <div className="flex items-center gap-2">
                <IconCircle icon={CalendarClock} size="sm" />
                <dt className="sr-only">Died</dt>
                <dd className="text-ink-2">Died {longDate(p.deathday)}</dd>
              </div>
            )}
            {p.placeOfBirth && (
              <div className="flex items-center gap-2">
                <IconCircle icon={MapPin} size="sm" />
                <dt className="sr-only">From</dt>
                <dd className="text-ink-2">{p.placeOfBirth}</dd>
              </div>
            )}
          </dl>
          {bio ? (
            <div className="mt-5">
              <p className={cn("max-w-3xl text-[15px] leading-relaxed whitespace-pre-line text-ink-2", !fullBio && "line-clamp-5")}>{bio}</p>
              {bio.length > 420 && (
                <button type="button" onClick={() => setFullBio((v) => !v)} className="mt-2 text-sm font-medium text-brand hover:underline">
                  {fullBio ? "Show less" : "Read more"}
                </button>
              )}
            </div>
          ) : (
            <p className="mt-5 text-sm text-muted">No biography yet.</p>
          )}
        </div>
      </section>

      {knownFor.length > 0 && <TitleRow title="Known for" items={knownFor} showKind={kindsPresent.length > 2} />}

      <section className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-2 text-xl font-semibold tracking-tight text-ink">Filmography</h2>
          {kindsPresent.length > 2 &&
            kindsPresent.map((k) => (
              <Chip key={k.id} icon={k.icon} active={kind === k.id} onClick={() => setKind(k.id)}>
                {k.label}
              </Chip>
            ))}
          <Chip icon={ArrowDownWideNarrow} active={order === "newest"} onClick={() => setOrder((o) => (o === "known" ? "newest" : "known"))}>
            {order === "newest" ? "Newest first" : "Best known first"}
          </Chip>
        </div>
        {credits.length === 0 ? (
          <EmptyState icon={Film} title="Nothing here" message="No titles of this kind." />
        ) : (
          <div className="mn-stagger grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {credits.map((c: Credit) => (
              <div key={`${c.kind}-${c.id}`}>
                <TitleCard title={c} showKind={kind === "all" && kindsPresent.length > 2} />
                {c.role && <p className="mt-0.5 line-clamp-2 text-xs text-ink-2">as {c.role}</p>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
