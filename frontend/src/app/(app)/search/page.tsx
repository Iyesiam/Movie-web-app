"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { SearchX, UserRound } from "lucide-react";
import { query } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import type { PersonHit, SearchResult } from "@/lib/types";
import { IconCircle } from "@/components/ui/IconCircle";
import { TitleGrid } from "@/components/titles/TitleCard";
import { GridSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, LoadError } from "@/components/ui/States";

function Results() {
  const q = useSearchParams().get("q")?.trim() ?? "";
  const result = useApi<SearchResult>(q ? `/catalog/search${query({ q })}` : null);

  useEffect(() => {
    document.title = q ? `“${q}” · MovieNest` : "Search · MovieNest";
  }, [q]);

  if (!q) return <EmptyState icon={SearchX} title="Search for something" message="Click the search box above (or press ⌘K) and type a movie, series, anime or person." />;
  if (result.loading) return <GridSkeleton label="Searching" />;
  if (result.error || !result.data) return <LoadError message={result.error ?? "Nothing came back."} onRetry={result.reload} />;

  const { movies, series, anime } = result.data;
  const people = result.data.people ?? [];
  const groups = [
    { label: "Movies", items: movies },
    { label: "Series", items: series },
    { label: "Anime", items: anime },
  ].filter((g) => g.items.length > 0);

  return (
    <div className="space-y-10">
      <header className="animate-rise">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">Results for “{q}”</h1>
        <p className="mt-1 text-[15px] text-muted">
          {groups.length || people.length
            ? [...groups.map((g) => `${g.items.length} ${g.items.length === 1 && g.label === "Movies" ? "movie" : g.label.toLowerCase()}`), ...(people.length ? [`${people.length} ${people.length === 1 ? "person" : "people"}`] : [])].join(", ")
            : "Nothing found"}
          {!result.data.tmdbConfigured && " · movies and series need the TMDB key"}
        </p>
      </header>
      {groups.length === 0 && people.length === 0 ? (
        <EmptyState icon={SearchX} title={`Nothing called “${q}”`} message="Check the spelling, or try the original title or fewer words." />
      ) : (
        groups.map((g) => (
          <section key={g.label}>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-ink">{g.label}</h2>
            <TitleGrid items={g.items} />
          </section>
        ))
      )}
      {people.length > 0 && (
        <section>
          <h2 className="mb-4 text-xl font-semibold tracking-tight text-ink">People</h2>
          <PeopleGrid people={people} />
        </section>
      )}
    </div>
  );
}

function PeopleGrid({ people }: { people: PersonHit[] }) {
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {people.map((p) => (
        <li key={`${p.source}-${p.id}`}>
          <Link href={`/people/${p.source}/${p.id}`} className="flex items-center gap-3 rounded-2xl bg-surface p-2.5 shadow-card transition-colors hover:bg-subtle">
            {p.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.photo} alt="" loading="lazy" className="size-12 shrink-0 rounded-full bg-subtle object-cover" />
            ) : (
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-subtle">
                <IconCircle icon={UserRound} size="sm" tone="surface" />
              </span>
            )}
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-ink">{p.name}</span>
              <span className="block truncate text-xs text-muted">{p.knownFor ?? "Person"}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <Results />
    </Suspense>
  );
}
