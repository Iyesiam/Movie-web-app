"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, CornerDownLeft, History, Search, SearchX, Star, UserRound, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { query } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { NAV } from "@/lib/nav";
import { fold } from "@/lib/text";
import { KIND_LABEL, titleHref } from "@/lib/titles";
import type { SearchResult } from "@/lib/types";
import { KIND_ICON } from "@/components/titles/TitleCard";
import { IconCircle } from "@/components/ui/IconCircle";
import { Bone } from "@/components/ui/Skeleton";
import { useSession } from "./AuthProvider";

const RECENT_KEY = "mn-recent-searches";
const PER_GROUP = 5;

function readRecent(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((x) => typeof x === "string").slice(0, 6) : [];
  } catch {
    return [];
  }
}

function saveRecent(q: string) {
  try {
    const list = [q, ...readRecent().filter((x) => fold(x) !== fold(q))].slice(0, 6);
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    /* private window: recent searches just aren't kept */
  }
}

/** One line in the list: where it goes and how it looks. */
type Row = {
  key: string;
  href: string;
  label: string;
  detail?: string;
  icon: LucideIcon;
  image?: string | null;
  round?: boolean;
  /** remember the typed words when this is opened */
  remember?: boolean;
};

type Group = { label: string; rows: Row[] };

/** The search box in the top bar: looks like a search field, opens the search window. */
export function SearchTrigger({ onOpen, compact = false }: { onOpen: () => void; compact?: boolean }) {
  const pathname = usePathname();
  const q = useSearchParams().get("q");
  const [mac, setMac] = useState(true);
  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform)), []);

  if (compact)
    return (
      <button type="button" onClick={onOpen} aria-label="Search" aria-haspopup="dialog" className="ml-auto rounded-full md:hidden">
        <IconCircle icon={Search} size="xl" />
      </button>
    );

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className="group flex h-11 w-full items-center gap-2 rounded-full bg-subtle pr-2 pl-2 text-left text-sm text-muted ring-1 ring-transparent transition hover:ring-line active:scale-[0.99]"
    >
      <IconCircle icon={Search} size="md" tone="surface" />
      <span className="flex-1 truncate">{pathname === "/search" && q ? <span className="text-ink">{q}</span> : "Search movies, series, anime, people"}</span>
      <kbd className="hidden rounded-full bg-surface px-2 py-0.5 font-sans text-[11px] font-semibold text-ink-2 shadow-card lg:inline">{mac ? "⌘ K" : "Ctrl K"}</kbd>
    </button>
  );
}

/**
 * The search window, like the Mac's Spotlight: in the middle of the screen over a
 * blurred page, one box that finds pages, movies, series, anime and people as you
 * type. Arrows move, Enter opens, Escape closes.
 */
export function SearchPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { user } = useSession();
  const [q, setQ] = useState(pathname === "/search" ? (params.get("q") ?? "") : "");
  const [typed, setTyped] = useState(q.trim());
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => setRecent(readRecent()), []);

  // ask the server after a short pause in the typing
  useEffect(() => {
    const timer = setTimeout(() => setTyped(q.trim()), 250);
    return () => clearTimeout(timer);
  }, [q]);
  const result = useApi<SearchResult>(typed.length >= 2 ? `/catalog/search${query({ q: typed })}` : null);
  const waiting = q.trim().length >= 2 && (q.trim() !== typed || result.loading);

  // the page behind stays still while the window is open
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);

  const pages = useMemo(() => NAV.filter((n) => user.role !== "guest" || n.guests !== false), [user.role]);

  const groups: Group[] = useMemo(() => {
    const text = q.trim();
    if (!text) {
      const out: Group[] = [];
      if (recent.length)
        out.push({ label: "Recent searches", rows: recent.map((r) => ({ key: `recent-${r}`, href: `/search?q=${encodeURIComponent(r)}`, label: r, icon: History, remember: true })) });
      out.push({ label: "Go to", rows: pages.map((p) => ({ key: `page-${p.href}`, href: p.href, label: p.label, icon: p.icon })) });
      return out;
    }
    const out: Group[] = [];
    const matchPages = pages.filter((p) => fold(p.label).startsWith(fold(text)));
    if (matchPages.length) out.push({ label: "Pages", rows: matchPages.map((p) => ({ key: `page-${p.href}`, href: p.href, label: p.label, icon: p.icon })) });
    const data = typed === text ? result.data : null;
    if (data) {
      const titles = (label: string, items: SearchResult["movies"]) =>
        items.length &&
        out.push({
          label,
          rows: items.slice(0, PER_GROUP).map((t) => ({
            key: `${t.kind}-${t.id}`,
            href: titleHref(t),
            label: t.title,
            detail: [KIND_LABEL[t.kind], t.year, t.rating ? `★ ${t.rating}` : null].filter(Boolean).join(" · "),
            icon: KIND_ICON[t.kind],
            image: t.poster,
            remember: true,
          })),
        });
      titles("Movies", data.movies);
      titles("Series", data.series);
      titles("Anime", data.anime);
      if (data.people?.length)
        out.push({
          label: "People",
          rows: data.people.slice(0, PER_GROUP).map((p) => ({
            key: `person-${p.source}-${p.id}`,
            href: `/people/${p.source}/${p.id}`,
            label: p.name,
            detail: p.knownFor ?? "Person",
            icon: UserRound,
            image: p.photo,
            round: true,
            remember: true,
          })),
        });
    }
    const found = data ? data.movies.length + data.series.length + data.anime.length + (data.people?.length ?? 0) : 0;
    if (text.length >= 2 && (!data || found > 0)) out.push({ label: "", rows: [{ key: "all", href: `/search?q=${encodeURIComponent(text)}`, label: `See all results for “${text}”`, icon: ArrowRight, remember: true }] });
    return out;
  }, [q, typed, result.data, recent, pages]);

  const rows = useMemo(() => groups.flatMap((g) => g.rows), [groups]);
  useEffect(() => setActive(0), [groups]);

  // keep the highlighted line in view
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const open = useCallback(
    (row: Row | undefined) => {
      if (!row) return;
      if (row.remember && q.trim()) saveRecent(row.key.startsWith("recent-") ? row.label : q.trim());
      router.push(row.href);
      onClose();
    },
    [q, router, onClose],
  );

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (rows.length ? (i + 1) % rows.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (rows.length ? (i - 1 + rows.length) % rows.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      // still waiting for results: Enter goes to the full results page
      if (waiting && q.trim()) open({ key: "all", href: `/search?q=${encodeURIComponent(q.trim())}`, label: q.trim(), icon: ArrowRight, remember: true });
      else open(rows[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  }

  const text = q.trim();
  const d = typed === text ? result.data : null;
  const hits = d ? d.movies.length + d.series.length + d.anime.length + (d.people?.length ?? 0) : 0;
  const nothing = text.length >= 2 && !waiting && !result.error && d && hits === 0;
  let index = -1;

  return (
    <div className="fixed inset-0 z-[60] flex animate-fade justify-center bg-scrim/60 px-3 pt-3 backdrop-blur-md sm:pt-[12vh]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="flex h-fit max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl animate-pop flex-col overflow-hidden rounded-[28px] bg-surface shadow-pop ring-1 ring-line sm:max-h-[72vh]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <IconCircle icon={Search} size="xl" tone="brand" spinning={waiting} />
          <input
            ref={inputRef}
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
            placeholder="Search movies, series, anime, people"
            aria-label="Search movies, series, anime and people"
            role="combobox"
            aria-expanded="true"
            aria-controls="search-results"
            aria-activedescendant={rows[active] ? `search-row-${active}` : undefined}
            className="h-12 min-w-0 flex-1 bg-transparent text-lg text-ink outline-none placeholder:text-faint"
          />
          {q && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                inputRef.current?.focus();
              }}
              aria-label="Clear the search"
              className="rounded-full"
            >
              <IconCircle icon={X} size="md" />
            </button>
          )}
          <button type="button" onClick={onClose} className="hidden rounded-full bg-subtle px-2.5 py-1 text-xs font-semibold text-ink-2 hover:bg-line sm:block">
            Esc
          </button>
          <button type="button" onClick={onClose} className="rounded-full px-1 text-sm font-semibold text-brand sm:hidden">
            Cancel
          </button>
        </div>

        <div ref={listRef} id="search-results" role="listbox" aria-label="Results" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
          {groups.map((g, gi) => (
            <div key={g.label || `group-${gi}`} className={cn(gi > 0 && "mt-2")}>
              {g.label && <p className="px-3 pt-2 pb-1 text-xs font-semibold tracking-wide text-faint uppercase">{g.label}</p>}
              {g.rows.map((row) => {
                index += 1;
                const i = index;
                const on = i === active;
                return (
                  <button
                    key={row.key}
                    type="button"
                    id={`search-row-${i}`}
                    data-index={i}
                    role="option"
                    aria-selected={on}
                    onMouseMove={() => active !== i && setActive(i)}
                    onClick={() => open(row)}
                    className={cn("flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left transition-colors", on ? "bg-brand-soft" : "hover:bg-subtle")}
                  >
                    {row.image !== undefined ? (
                      row.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={row.image} alt="" loading="lazy" className={cn("shrink-0 bg-subtle object-cover", row.round ? "size-10 rounded-full" : "h-14 w-10 rounded-lg")} />
                      ) : (
                        <span className={cn("flex shrink-0 items-center justify-center bg-subtle", row.round ? "size-10 rounded-full" : "h-14 w-10 rounded-lg")}>
                          <IconCircle icon={row.icon} size="sm" tone="surface" />
                        </span>
                      )
                    ) : (
                      <IconCircle icon={row.icon} size="lg" tone={on ? "brand" : "subtle"} />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate text-[15px] font-medium", on ? "text-brand-strong" : "text-ink")}>{row.label}</span>
                      {row.detail && <span className="block truncate text-xs text-muted">{row.detail}</span>}
                    </span>
                    {on && <IconCircle icon={CornerDownLeft} size="sm" tone="brand" className="hidden sm:flex" />}
                  </button>
                );
              })}
            </div>
          ))}

          {/* waiting: rows shaped like the results */}
          {waiting && !result.data && (
            <div role="status" aria-label="Searching…" className="space-y-1 p-1">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="flex items-center gap-3 px-1.5 py-2">
                  <div className="mn-skeleton h-14 w-10 rounded-lg" aria-hidden />
                  <div className="flex-1 space-y-2">
                    <Bone className="h-3.5 w-1/2" />
                    <Bone className="h-3 w-1/4" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {text.length === 1 && <p className="px-3 py-4 text-sm text-muted">Keep typing: two letters or more.</p>}

          {result.error && text.length >= 2 && !waiting && (
            <div className="flex items-center gap-3 px-3 py-4">
              <IconCircle icon={SearchX} size="lg" tone="danger" />
              <p className="flex-1 text-sm text-ink-2">{result.error}</p>
              <button type="button" onClick={result.reload} className="rounded-full bg-subtle px-3 py-1.5 text-sm font-semibold text-ink hover:bg-line">
                Try again
              </button>
            </div>
          )}

          {nothing && (
            <div className="flex flex-col items-center px-6 pt-6 pb-4 text-center">
              <IconCircle icon={SearchX} size="2xl" />
              <p className="mt-3 text-[15px] font-semibold text-ink">Nothing called “{text}”</p>
              <p className="mt-1 text-sm text-muted">Check the spelling, or try the original title or fewer words.</p>
            </div>
          )}
        </div>

        <div className="hidden items-center gap-4 border-t border-line px-4 py-2.5 text-xs text-muted sm:flex">
          <span className="flex items-center gap-1.5">
            <kbd className="rounded-md bg-subtle px-1.5 py-0.5 font-sans font-semibold text-ink-2">↑</kbd>
            <kbd className="rounded-md bg-subtle px-1.5 py-0.5 font-sans font-semibold text-ink-2">↓</kbd> to move
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="rounded-md bg-subtle px-1.5 py-0.5 font-sans font-semibold text-ink-2">Enter</kbd> to open
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="rounded-md bg-subtle px-1.5 py-0.5 font-sans font-semibold text-ink-2">Esc</kbd> to close
          </span>
          {result.data && !result.data.tmdbConfigured && (
            <span className="ml-auto flex items-center gap-1">
              <Star className="size-3" aria-hidden /> Movies and series need the TMDB key
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/** Opens the search window with ⌘K / Ctrl+K, or "/" when not typing somewhere. */
export function useSearchShortcut(open: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        open();
      } else if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        open();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
}
