"use client";

import { useEffect, useMemo, useState } from "react";
import { Bookmark, Film, Layers, Sparkles, Tv } from "lucide-react";
import { useApi } from "@/lib/useApi";
import { UserRoundX } from "lucide-react";
import { useSession } from "@/components/layout/AuthProvider";
import type { Kind, SavedTitle, Title } from "@/lib/types";
import { KIND_PLURAL } from "@/lib/titles";
import { Chip } from "@/components/ui/Chip";
import { ButtonLink } from "@/components/ui/Button";
import { TitleGrid } from "@/components/titles/TitleCard";
import { GridSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, LoadError } from "@/components/ui/States";

const FILTERS: { id: Kind | "all"; label: string; icon: typeof Film }[] = [
  { id: "all", label: "Everything", icon: Layers },
  { id: "movie", label: "Movies", icon: Film },
  { id: "tv", label: "Series", icon: Tv },
  { id: "anime", label: "Anime", icon: Sparkles },
];

function MyListPageContent() {
  const list = useApi<{ items: SavedTitle[] }>("/library/watchlist");
  const [filter, setFilter] = useState<Kind | "all">("all");

  useEffect(() => {
    document.title = "My list · MovieNest";
  }, []);

  const items = useMemo(
    () =>
      (list.data?.items ?? [])
        .filter((t) => filter === "all" || t.kind === filter)
        .map((t): Title => ({ ...t, overview: "", genres: [], year: t.year ?? null, rating: t.rating ?? null })),
    [list.data, filter],
  );

  return (
    <div className="space-y-6">
      <header className="animate-rise">
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">My list</h1>
        <p className="mt-1 text-[15px] text-muted">Saved for later, newest first.</p>
      </header>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Chip key={f.id} icon={f.icon} active={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label}
            {list.data && <span className="ml-0.5 opacity-60 tabular-nums">{f.id === "all" ? list.data.items.length : list.data.items.filter((t) => t.kind === f.id).length}</span>}
          </Chip>
        ))}
      </div>
      {list.loading ? (
        <GridSkeleton count={12} />
      ) : list.error ? (
        <LoadError message={list.error} onRetry={list.reload} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title={filter === "all" ? "Your list is empty" : `No ${KIND_PLURAL[filter].toLowerCase()} on your list`}
          message="Press “My list” on any title to keep it here for later."
          action={
            <ButtonLink href="/" icon={Sparkles}>
              Browse what&rsquo;s on
            </ButtonLink>
          }
        />
      ) : (
        <TitleGrid items={items} showKind={filter === "all"} />
      )}
    </div>
  );
}

/** Guests keep nothing, so they have no list or numbers. */
export default function MyListPage() {
  const { user } = useSession();
  if (user.role === "guest")
    return (
      <EmptyState
        icon={UserRoundX}
        title="Guests don’t have a list"
        message="Nothing is saved while you're a guest. Ask for an account to keep a list and pick up where you left off."
      />
    );
  return <MyListPageContent />;
}
