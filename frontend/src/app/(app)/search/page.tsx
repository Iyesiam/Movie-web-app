"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { SearchX } from "lucide-react";
import { query } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import type { SearchResult } from "@/lib/types";
import { TitleGrid } from "@/components/titles/TitleCard";
import { GridSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, LoadError } from "@/components/ui/States";

function Results() {
  const q = useSearchParams().get("q")?.trim() ?? "";
  const result = useApi<SearchResult>(q ? `/catalog/search${query({ q })}` : null);

  useEffect(() => {
    document.title = q ? `“${q}” · MovieNest` : "Search · MovieNest";
  }, [q]);

  if (!q) return <EmptyState icon={SearchX} title="Search for something" message="Type a movie, series or anime in the search box above." />;
  if (result.loading) return <GridSkeleton label="Searching" />;
  if (result.error || !result.data) return <LoadError message={result.error ?? "Nothing came back."} onRetry={result.reload} />;

  const { movies, series, anime } = result.data;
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
          {groups.length ? groups.map((g) => `${g.items.length} ${g.label.toLowerCase()}`).join(", ") : "Nothing found"}
          {!result.data.tmdbConfigured && " · movies and series need the TMDB key"}
        </p>
      </header>
      {groups.length === 0 ? (
        <EmptyState icon={SearchX} title={`Nothing called “${q}”`} message="Check the spelling, or try the original title or fewer words." />
      ) : (
        groups.map((g) => (
          <section key={g.label}>
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-ink">{g.label}</h2>
            <TitleGrid items={g.items} />
          </section>
        ))
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <Results />
    </Suspense>
  );
}
