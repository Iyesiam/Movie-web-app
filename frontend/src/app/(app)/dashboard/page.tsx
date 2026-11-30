"use client";

import { useEffect, useState } from "react";
import { BarChart3, Bookmark, CalendarDays, Clapperboard, Film, Layers, Sparkles, Table2, Tags, Tv } from "lucide-react";
import { useApi } from "@/lib/useApi";
import { UserRoundX } from "lucide-react";
import { useSession } from "@/components/layout/AuthProvider";
import type { Kind, Stats } from "@/lib/types";
import { KIND_PLURAL } from "@/lib/titles";
import { cn } from "@/lib/cn";
import { ButtonLink } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { IconCircle } from "@/components/ui/IconCircle";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, LoadError } from "@/components/ui/States";
import { Card } from "@/components/titles/DetailParts";

const KINDS: { kind: Kind; icon: typeof Film; fill: string }[] = [
  { kind: "movie", icon: Film, fill: "bg-series-movie" },
  { kind: "tv", icon: Tv, fill: "bg-series-tv" },
  { kind: "anime", icon: Sparkles, fill: "bg-series-anime" },
];

const monthName = (key: string, style: "short" | "long" = "short") =>
  new Date(`${key}-01T00:00:00Z`).toLocaleDateString(undefined, { month: style, year: style === "long" ? "numeric" : undefined, timeZone: "UTC" });

function Tile({ icon, label, value, hint }: { icon: typeof Film; label: string; value: number; hint: string }) {
  return (
    <div className="rounded-card bg-surface p-5 shadow-card">
      <div className="flex items-center gap-2.5">
        <IconCircle icon={icon} size="lg" tone="brand" />
        <p className="text-sm font-medium text-muted">{label}</p>
      </div>
      <p className="mt-4 text-4xl font-semibold tracking-tight text-ink tabular-nums">{value.toLocaleString()}</p>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </div>
  );
}

/** Plays per month, stacked by kind. Hover a month for its numbers; or read it as a table. */
function MonthsChart({ months }: { months: Stats["months"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const max = Math.max(1, ...months.map((m) => m.movie + m.tv + m.anime));
  // a few round gridlines up to the busiest month
  const step = Math.max(1, Math.ceil(max / 4));
  const top = step * 4;

  return (
    <Card icon={BarChart3} title="Plays by month" className="lg:col-span-3">
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        {KINDS.map((k) => (
          <span key={k.kind} className="inline-flex items-center gap-1.5 text-sm text-ink-2">
            <span className={cn("size-2.5 rounded-full", k.fill)} aria-hidden />
            {KIND_PLURAL[k.kind]}
          </span>
        ))}
        <div className="ml-auto flex gap-2">
          <Chip icon={BarChart3} active={!table} onClick={() => setTable(false)}>
            Chart
          </Chip>
          <Chip icon={Table2} active={table} onClick={() => setTable(true)}>
            Table
          </Chip>
        </div>
      </div>

      {table ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted">
                <th className="py-2 font-medium">Month</th>
                {KINDS.map((k) => (
                  <th key={k.kind} className="py-2 text-right font-medium">
                    {KIND_PLURAL[k.kind]}
                  </th>
                ))}
                <th className="py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {months.map((m) => (
                <tr key={m.month}>
                  <td className="py-2 text-ink">{monthName(m.month, "long")}</td>
                  <td className="py-2 text-right text-ink-2 tabular-nums">{m.movie}</td>
                  <td className="py-2 text-right text-ink-2 tabular-nums">{m.tv}</td>
                  <td className="py-2 text-right text-ink-2 tabular-nums">{m.anime}</td>
                  <td className="py-2 text-right font-semibold text-ink tabular-nums">{m.movie + m.tv + m.anime}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative pl-8">
          {/* recessive gridlines and their values */}
          <div className="absolute inset-y-0 right-0 left-8 flex flex-col-reverse justify-between pb-6" aria-hidden>
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="relative border-t border-line/70">
                <span className="absolute -top-2 -left-8 w-6 text-right text-[11px] text-faint tabular-nums">{i * step}</span>
              </div>
            ))}
          </div>
          <div className="relative flex h-64 items-end gap-1.5 pb-6 sm:gap-3" role="img" aria-label="Plays per month for the last twelve months, by kind. Switch to Table for the numbers.">
            {months.map((m, i) => {
              const total = m.movie + m.tv + m.anime;
              return (
                <div
                  key={m.month}
                  className="group relative flex h-full flex-1 flex-col justify-end"
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                >
                  {/* the stack: anime on top of series on top of movies, 2px gaps between */}
                  <div className="flex flex-col-reverse gap-[2px]" style={{ height: `${(total / top) * 100}%` }}>
                    {KINDS.map((k) => {
                      const value = m[k.kind];
                      if (!value) return null;
                      return <div key={k.kind} className={cn("w-full first:rounded-b-none last:rounded-t-[4px]", k.fill, hover !== null && hover !== i && "opacity-40")} style={{ flexGrow: value }} />;
                    })}
                  </div>
                  <span className="absolute top-full left-1/2 mt-1.5 -translate-x-1/2 text-[11px] text-muted">{monthName(m.month)}</span>
                  {hover === i && (
                    <div className={cn("absolute bottom-full z-10 mb-2 w-44 animate-pop rounded-panel bg-surface p-3 shadow-pop", i > 8 ? "right-0" : i < 3 ? "left-0" : "left-1/2 -translate-x-1/2")}>
                      <p className="text-xs font-semibold text-ink">{monthName(m.month, "long")}</p>
                      {KINDS.map((k) => (
                        <p key={k.kind} className="mt-1 flex items-center justify-between gap-2 text-xs text-ink-2">
                          <span className="inline-flex items-center gap-1.5">
                            <span className={cn("size-2 rounded-full", k.fill)} aria-hidden />
                            {KIND_PLURAL[k.kind]}
                          </span>
                          <span className="tabular-nums">{m[k.kind]}</span>
                        </p>
                      ))}
                      <p className="mt-1.5 flex justify-between border-t border-line pt-1.5 text-xs font-semibold text-ink">
                        <span>Total</span>
                        <span className="tabular-nums">{total}</span>
                      </p>
                    </div>
                  )}
                  {/* a hit area as tall as the chart, so empty months can be hovered too */}
                  <span className="absolute inset-0" />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}

function DashboardPageContent() {
  const stats = useApi<Stats>("/library/stats");

  useEffect(() => {
    document.title = "Dashboard · MovieNest";
  }, []);

  return (
    <div className="space-y-6">
      <header className="animate-rise">
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Dashboard</h1>
        <p className="mt-1 text-[15px] text-muted">What you watch, month by month.</p>
      </header>

      {stats.loading ? (
        <DashboardSkeleton />
      ) : stats.error || !stats.data ? (
        <LoadError message={stats.error ?? "Nothing came back."} onRetry={stats.reload} />
      ) : stats.data.plays === 0 ? (
        <EmptyState
          icon={Clapperboard}
          title="Nothing watched yet"
          message="Once you play a movie or an episode, your months, favourite genres and totals show up here."
          action={
            <ButtonLink href="/" icon={Clapperboard}>
              Find something to watch
            </ButtonLink>
          }
        />
      ) : (
        <>
          <div className="mn-stagger grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Tile icon={Clapperboard} label="Plays" value={stats.data.plays} hint="Movies and episodes opened" />
            <Tile icon={Layers} label="Titles" value={stats.data.titles} hint="Different movies, series and anime" />
            <Tile icon={CalendarDays} label="Last 7 days" value={stats.data.lastWeek} hint="Plays this past week" />
            <Tile icon={Bookmark} label="On my list" value={stats.data.listed} hint="Saved for later" />
          </div>

          <div className="grid gap-6 lg:grid-cols-4">
            <MonthsChart months={stats.data.months} />
            <Card icon={Tags} title="Top genres">
              {stats.data.genres.length === 0 ? (
                <p className="text-sm text-muted">No genres yet.</p>
              ) : (
                <ul className="space-y-3">
                  {stats.data.genres.map((g) => (
                    <li key={g.name}>
                      <div className="flex justify-between text-sm">
                        <span className="font-medium text-ink">{g.name}</span>
                        <span className="text-muted tabular-nums">{g.plays}</span>
                      </div>
                      <div className="mt-1.5 h-2 rounded-full bg-subtle">
                        <div className="h-full rounded-full bg-brand" style={{ width: `${(g.plays / stats.data!.genres[0].plays) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="mn-stagger grid gap-4 sm:grid-cols-3">
            {KINDS.map((k) => {
              const row = stats.data!.byKind.find((b) => b.kind === k.kind)!;
              return (
                <div key={k.kind} className="flex items-center gap-4 rounded-card bg-surface p-5 shadow-card">
                  <IconCircle icon={k.icon} size="2xl" />
                  <div>
                    <p className="text-sm font-medium text-muted">{KIND_PLURAL[k.kind]}</p>
                    <p className="text-lg font-semibold text-ink">
                      {row.plays === 0 ? "None yet" : `${row.plays} play${row.plays === 1 ? "" : "s"} · ${row.titles} title${row.titles === 1 ? "" : "s"}`}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/** Guests keep nothing, so they have no list or numbers. */
export default function DashboardPage() {
  const { user } = useSession();
  if (user.role === "guest")
    return (
      <EmptyState
        icon={UserRoundX}
        title="Guests don’t have a dashboard"
        message="Nothing is saved while you're a guest. Ask for an account to keep a list and pick up where you left off."
      />
    );
  return <DashboardPageContent />;
}
