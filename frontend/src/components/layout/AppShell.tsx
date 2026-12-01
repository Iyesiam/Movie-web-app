"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LogOut, Search, Settings, UserRound, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { NAV, activeHref } from "@/lib/nav";
import { IconCircle } from "@/components/ui/IconCircle";
import { Logo } from "./Logo";
import { useSession } from "./AuthProvider";

function SearchBox({ autoFocus = false, onDone }: { autoFocus?: boolean; onDone?: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname();
  const [q, setQ] = useState(pathname === "/search" ? (params.get("q") ?? "") : "");

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (!q.trim()) return;
        router.push(`/search?q=${encodeURIComponent(q.trim())}`);
        onDone?.();
      }}
      className="flex h-11 w-full items-center gap-1 rounded-full bg-subtle pr-2 pl-1.5 focus-within:ring-2 focus-within:ring-brand"
    >
      <IconCircle icon={Search} size="md" tone="surface" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        autoFocus={autoFocus}
        placeholder="Search movies, series, anime"
        aria-label="Search movies, series and anime"
        className="h-full min-w-0 flex-1 bg-transparent px-1.5 text-sm text-ink outline-none placeholder:text-faint"
      />
      {q && (
        <button type="button" onClick={() => setQ("")} aria-label="Clear the search" className="rounded-full">
          <IconCircle icon={X} size="sm" />
        </button>
      )}
    </form>
  );
}

function AccountMenu() {
  const { user, signOut } = useSession();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const initials = user.fullName.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const roleLabel = user.role === "owner" ? "Owner" : user.role === "member" ? "Household" : "Guest · nothing is saved";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Your account"
        className="flex size-11 items-center justify-center rounded-full bg-brand text-sm font-semibold text-on-brand transition-transform active:scale-95"
      >
        {initials || <UserRound className="size-4" />}
      </button>
      {open && (
        <div className="absolute top-full right-0 z-50 mt-2 w-64 animate-pop rounded-panel bg-surface p-2 shadow-pop">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold text-ink">{user.fullName}</p>
            <p className="truncate text-xs text-muted">{user.email ?? roleLabel}</p>
            {user.email && <p className="mt-0.5 text-xs font-medium text-brand">{roleLabel}</p>}
          </div>
          <div className="my-1 h-px bg-line" />
          <Link href="/settings" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-xl px-2 py-2 text-sm font-medium text-ink-2 hover:bg-subtle">
            <IconCircle icon={Settings} size="md" />
            Settings
          </Link>
          <button type="button" onClick={signOut} className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-sm font-medium text-ink-2 hover:bg-subtle">
            <IconCircle icon={LogOut} size="md" />
            {user.role === "guest" ? "Leave" : "Sign out"}
          </button>
        </div>
      )}
    </div>
  );
}

/** The frame around every page: a floating top bar, and on phones a floating tab bar. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useSession();
  const nav = NAV.filter((n) => user.role !== "guest" || n.guests !== false);
  const pathname = usePathname();
  const active = activeHref(pathname);
  const [searching, setSearching] = useState(false);

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-40 px-3 pt-3 sm:px-5">
        <div className="mx-auto flex h-16 max-w-[1500px] items-center gap-3 rounded-full bg-surface/85 px-2.5 shadow-card backdrop-blur-xl">
          <Logo />
          <nav aria-label="Main" className="ml-2 hidden items-center gap-1 lg:flex">
            {nav.map((item) => {
              const on = active === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "flex h-10 items-center gap-1.5 rounded-full pr-3.5 pl-1.5 text-sm font-medium transition-colors",
                    on ? "bg-ink text-on-ink" : "text-ink-2 hover:bg-subtle",
                  )}
                >
                  <IconCircle icon={item.icon} size="md" tone={on ? "inherit" : "subtle"} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto hidden w-full max-w-sm md:block">
            <SearchBox />
          </div>
          <button type="button" onClick={() => setSearching(true)} aria-label="Search" className="ml-auto rounded-full md:hidden">
            <IconCircle icon={Search} size="xl" />
          </button>
          {/* phones: My list and Dashboard live up here, the tab bar has the rest */}
          {user.role !== "guest" &&
            NAV.filter((n) => !n.tab).map((item) => (
              <Link key={item.href} href={item.href} aria-label={item.label} className="rounded-full lg:hidden">
                <IconCircle icon={item.icon} size="xl" tone={active === item.href ? "ink" : "subtle"} />
              </Link>
            ))}
          <AccountMenu />
        </div>
        {searching && (
          <div className="mx-auto mt-2 max-w-[1500px] animate-pop rounded-full bg-surface p-2 shadow-pop md:hidden">
            <SearchBox autoFocus onDone={() => setSearching(false)} />
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1500px] px-3 pt-5 pb-32 sm:px-5 lg:pb-16">{children}</main>

      <footer className="mx-auto hidden max-w-[1500px] px-5 pb-8 text-xs text-faint lg:block">
        Film and series data from TMDB; anime from AniList. This product uses the TMDB API but is not endorsed or certified by TMDB.
      </footer>

      {/* Phones: the floating pill tab bar */}
      <nav aria-label="Main" className="fixed inset-x-3 bottom-3 z-40 lg:hidden">
        <div className="mx-auto flex max-w-md items-center justify-between rounded-full bg-surface/90 p-1.5 shadow-pop backdrop-blur-xl">
          {nav.filter((n) => n.tab).map((item) => {
            const on = active === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={on ? "page" : undefined}
                className={cn("flex flex-1 flex-col items-center gap-0.5 rounded-full py-1.5 text-[11px] font-medium", on ? "text-brand" : "text-muted")}
              >
                <IconCircle icon={item.icon} size="md" tone={on ? "brand" : "subtle"} />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export function ShellSkeleton() {
  return (
    <div role="status" aria-label="Opening MovieNest…" className="min-h-dvh px-3 pt-3 sm:px-5">
      <div className="mx-auto h-16 max-w-[1500px] rounded-full bg-surface shadow-card" />
      <div className="mx-auto mt-5 max-w-[1500px] space-y-8">
        <div className="mn-skeleton h-[62vh] min-h-[420px] rounded-card" />
      </div>
    </div>
  );
}
