"use client";

import { use, useEffect, useState } from "react";
import { notFound } from "next/navigation";
import { CalendarDays, Info, Layers, ListOrdered, MonitorPlay, Users } from "lucide-react";
import { useApi } from "@/lib/useApi";
import type { Season, SeriesDetails } from "@/lib/types";
import { runtime } from "@/lib/titles";
import { Chip } from "@/components/ui/Chip";
import { Card, CastList, DetailHero, FactList, WhereToWatch } from "@/components/titles/DetailParts";
import { EpisodeList } from "@/components/titles/EpisodeList";
import { TitleRow } from "@/components/titles/TitleRow";
import { useTitleState } from "@/components/titles/useTitleState";
import { Bone, DetailSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, LoadError } from "@/components/ui/States";

export default function SeriesPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number(use(params).id);
  const valid = Number.isInteger(id) && id > 0;
  const series = useApi<SeriesDetails>(valid ? `/catalog/tv/${id}` : null);
  const library = useTitleState("tv", id);
  const [chosen, setChosen] = useState<number | null>(null);

  // the season you are in, else the first
  const seasonNumber = chosen ?? library.progress?.season ?? series.data?.seasons[0]?.number ?? null;
  const season = useApi<Season>(valid && seasonNumber !== null ? `/catalog/tv/${id}/season/${seasonNumber}` : null);

  useEffect(() => {
    if (series.data) document.title = `${series.data.title} · MovieNest`;
  }, [series.data]);

  if (!valid || series.status === 404) notFound();
  if (series.loading || (!series.data && !series.error)) return <DetailSkeleton />;
  if (series.error || !series.data) return <LoadError message={series.error ?? "Nothing came back."} onRetry={series.reload} />;

  const s = series.data;
  const p = library.progress;
  const playHref = p ? `/watch/tv/${s.id}/${p.season ?? 1}/${p.episode ?? 1}` : s.seasons.length ? `/watch/tv/${s.id}/${s.seasons[0].number}/1` : null;
  const facts = [
    s.year && { icon: CalendarDays, text: String(s.year) },
    { icon: Layers, text: `${s.seasonCount} season${s.seasonCount === 1 ? "" : "s"}` },
  ].filter(Boolean) as { icon: typeof Layers; text: string }[];

  return (
    <div className="space-y-8">
      <DetailHero
        title={s}
        facts={facts}
        playHref={playHref}
        playLabel={p ? `Continue S${p.season} · E${p.episode}` : "Play S1 · E1"}
        inList={library.inList}
        onListChange={library.setInList}
        trailer={s.trailer}
      />

      <Card icon={ListOrdered} title="Episodes">
        {s.seasons.length === 0 ? (
          <EmptyState icon={ListOrdered} title="No episodes yet" message="This series hasn't aired any episodes." />
        ) : (
          <>
            <div className="mn-row -mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1">
              {s.seasons.map((x) => (
                <Chip key={x.number} icon={Layers} active={x.number === seasonNumber} onClick={() => setChosen(x.number)}>
                  {x.name}
                </Chip>
              ))}
            </div>
            {season.loading ? (
              <div className="grid gap-3 md:grid-cols-2" role="status" aria-label="Loading the episodes…">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="flex gap-3 p-2">
                    <div className="mn-skeleton aspect-video w-36 rounded-xl sm:w-44" />
                    <div className="flex-1 space-y-2 py-1">
                      <Bone className="h-3 w-20" />
                      <Bone className="h-4 w-3/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : season.error || !season.data ? (
              <LoadError message={season.error ?? "Nothing came back."} onRetry={season.reload} />
            ) : (
              <EpisodeList
                episodes={season.data.episodes}
                hrefFor={(e) => `/watch/tv/${s.id}/${seasonNumber}/${e.number}`}
                current={p?.season === seasonNumber ? p.episode : null}
              />
            )}
          </>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card icon={Users} title="Cast" className="lg:col-span-2">
          <CastList cast={s.cast} />
        </Card>
        <div className="space-y-6">
          <Card icon={Info} title="Details">
            <FactList
              facts={[
                { label: "First aired", value: s.firstAirDate ? new Date(s.firstAirDate).toLocaleDateString(undefined, { dateStyle: "long" }) : null },
                { label: "Status", value: s.status },
                { label: "Episodes", value: s.episodeCount ? String(s.episodeCount) : null },
                { label: "Episode length", value: runtime(s.episodeRuntime) },
                { label: "Created by", value: s.creators.join(", ") },
              ]}
            />
          </Card>
          <Card icon={MonitorPlay} title="Where to watch">
            <WhereToWatch providers={s.providers} />
          </Card>
        </div>
      </div>
      {s.similar.length > 0 && <TitleRow title="If you liked this" items={s.similar} />}
    </div>
  );
}
