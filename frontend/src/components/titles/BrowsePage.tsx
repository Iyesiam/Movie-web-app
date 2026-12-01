"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarClock, Flame, Plus, Shapes, Star, Tag, X } from "lucide-react";
import { api, errorMessage, query } from "@/lib/api";
import type { BrowsePage as Page, Kind, Title } from "@/lib/types";
import { KIND_PLURAL } from "@/lib/titles";
import { Chip } from "@/components/ui/Chip";
import { SearchSelect } from "@/components/ui/SearchSelect";
import { Button } from "@/components/ui/Button";
import { IconCircle } from "@/components/ui/IconCircle";
import { GridSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, LoadError } from "@/components/ui/States";
import { TitleGrid } from "./TitleCard";
import { TmdbNotice } from "./TmdbNotice";
import { CountrySelect } from "./CountrySelect";
import { useSession } from "@/components/layout/AuthProvider";

const SORTS = [
  { id: "popular", label: "Popular", icon: Flame },
  { id: "rating", label: "Top rated", icon: Star },
  { id: "newest", label: "Newest", icon: CalendarClock },
] as const;

const ENDPOINT: Record<Kind, string> = { movie: "/catalog/movies", tv: "/catalog/series", anime: "/catalog/anime" };

/** Movies, Series and Anime: filters in the address (so Back keeps them), pages added with "Show more". */
export function BrowsePage({ kind, intro }: { kind: Kind; intro: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { tmdbConfigured } = useSession();
  const sort = params.get("sort") ?? "popular";
  const genre = params.get("genre") ?? "";
  const year = params.get("year") ?? "";
  const country = params.get("country") ?? "";

  const [items, setItems] = useState<Title[]>([]);
  const [meta, setMeta] = useState<Omit<Page, "items"> | null>(null);
  const [state, setState] = useState<{ loading: boolean; more: boolean; error: string | null }>({ loading: true, more: false, error: null });
  const [attempt, setAttempt] = useState(0);

  const years = useMemo(() => {
    const now = new Date().getFullYear();
    return Array.from({ length: now - 1969 }, (_, i) => now - i);
  }, []);

  function set(next: Record<string, string>) {
    const merged = { sort, genre, year, country, ...next };
    router.replace(`${pathname}${query({ sort: merged.sort === "popular" ? "" : merged.sort, genre: merged.genre, year: merged.year, country: merged.country })}`, { scroll: false });
  }

  useEffect(() => {
    document.title = `${KIND_PLURAL[kind]} · MovieNest`;
    if (kind !== "anime" && !tmdbConfigured) return;
    let live = true;
    setState({ loading: true, more: false, error: null });
    api<Page>(`${ENDPOINT[kind]}${query({ sort, genre, year, country })}`)
      .then((page) => {
        if (!live) return;
        setItems(page.items);
        setMeta(page);
        setState({ loading: false, more: false, error: null });
      })
      .catch((err) => live && setState({ loading: false, more: false, error: errorMessage(err) }));
    return () => {
      live = false;
    };
  }, [kind, sort, genre, year, country, attempt, tmdbConfigured]);

  async function showMore() {
    if (!meta) return;
    setState((s) => ({ ...s, more: true }));
    try {
      const page = await api<Page>(`${ENDPOINT[kind]}${query({ sort, genre, year, country, page: meta.page + 1 })}`);
      // a title that moved between pages while browsing is shown once
      setItems((list) => [...list, ...page.items.filter((t) => !list.some((x) => x.id === t.id))]);
      setMeta(page);
      setState((s) => ({ ...s, more: false }));
    } catch (err) {
      setState((s) => ({ ...s, more: false, error: errorMessage(err) }));
    }
  }

  const genreName = meta?.genres.find((g) => String(g.id) === genre)?.name;
  const countryName = meta?.countries.find((c) => c.id === country)?.name;

  return (
    <div className="space-y-6">
      <header className="animate-rise">
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{KIND_PLURAL[kind]}</h1>
        <p className="mt-1 text-[15px] text-muted">{intro}</p>
      </header>

      {kind !== "anime" && !tmdbConfigured ? (
        <TmdbNotice />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {SORTS.map((s) => (
              <Chip key={s.id} icon={s.icon} active={sort === s.id} onClick={() => set({ sort: s.id })}>
                {s.label}
              </Chip>
            ))}
            <SearchSelect
              options={[{ value: "", label: "Any year" }, ...years.map((y) => ({ value: String(y), label: String(y) }))]}
              value={year}
              onChange={(y) => set({ year: y })}
              label="Year"
              icon={CalendarClock}
              pill
              className="w-40"
            />
            {meta && <CountrySelect countries={meta.countries} value={country} onChange={(c) => set({ country: c })} />}
            {(sort !== "popular" || genre || year || country) && (
              <button
                type="button"
                onClick={() => set({ sort: "popular", genre: "", year: "", country: "" })}
                className="inline-flex h-9 items-center gap-1.5 rounded-full pr-3.5 pl-1.5 text-sm font-medium text-muted transition-colors hover:bg-subtle hover:text-ink"
              >
                <IconCircle icon={X} size="sm" />
                Clear filters
              </button>
            )}
          </div>

          {meta && meta.genres.length > 0 && (
            <div className="mn-row -mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:-mx-5 sm:px-5">
              <Chip icon={Shapes} active={!genre} onClick={() => set({ genre: "" })}>
                All genres
              </Chip>
              {meta.genres.map((g) => (
                <Chip key={g.id} icon={Tag} active={genre === String(g.id)} onClick={() => set({ genre: String(g.id) })}>
                  {g.name}
                </Chip>
              ))}
            </div>
          )}

          {state.loading ? (
            <GridSkeleton />
          ) : state.error && items.length === 0 ? (
            <LoadError message={state.error} onRetry={() => setAttempt((n) => n + 1)} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={Tag}
              title={`No ${KIND_PLURAL[kind].toLowerCase()} match`}
              message={`Nothing${genreName ? ` in ${genreName}` : ""}${countryName ? ` from ${countryName}` : ""}${year ? ` in ${year}` : ""}. Try another year, genre or country.`}
            />
          ) : (
            <>
              <TitleGrid items={items} />
              {state.error && <p className="text-center text-sm text-danger">{state.error}</p>}
              {meta && meta.page < meta.pages && (
                <div className="flex justify-center pt-2">
                  <Button icon={Plus} variant="secondary" size="lg" busy={state.more} onClick={showMore}>
                    Show more
                  </Button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
