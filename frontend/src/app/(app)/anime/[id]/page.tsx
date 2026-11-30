"use client";

import { use, useEffect } from "react";
import { notFound } from "next/navigation";
import { CalendarDays, Clock, Info, ListOrdered, Users } from "lucide-react";
import { useApi } from "@/lib/useApi";
import type { AnimeDetails } from "@/lib/types";
import { Card, CastList, DetailHero, FactList } from "@/components/titles/DetailParts";
import { EpisodeGrid, EpisodeList } from "@/components/titles/EpisodeList";
import { TitleRow } from "@/components/titles/TitleRow";
import { useTitleState } from "@/components/titles/useTitleState";
import { DetailSkeleton } from "@/components/ui/Skeleton";
import { EmptyState, LoadError } from "@/components/ui/States";

const STATUS: Record<string, string> = { FINISHED: "Finished", RELEASING: "Airing", NOT_YET_RELEASED: "Coming soon", CANCELLED: "Cancelled", HIATUS: "On break" };

export default function AnimePage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number(use(params).id);
  const valid = Number.isInteger(id) && id > 0;
  const anime = useApi<AnimeDetails>(valid ? `/catalog/anime/${id}` : null);
  const library = useTitleState("anime", id);

  useEffect(() => {
    if (anime.data) document.title = `${anime.data.title} · MovieNest`;
  }, [anime.data]);

  if (!valid || anime.status === 404) notFound();
  if (anime.loading || (!anime.data && !anime.error)) return <DetailSkeleton />;
  if (anime.error || !anime.data) return <LoadError message={anime.error ?? "Nothing came back."} onRetry={anime.reload} />;

  const a = anime.data;
  const p = library.progress;
  const hasEpisodes = a.episodeList.length > 0;
  const facts = [
    a.year && { icon: CalendarDays, text: String(a.year) },
    a.episodes && { icon: ListOrdered, text: `${a.episodes} episode${a.episodes === 1 ? "" : "s"}` },
    a.duration && { icon: Clock, text: `${a.duration} min` },
  ].filter(Boolean) as { icon: typeof Clock; text: string }[];

  return (
    <div className="space-y-8">
      <DetailHero
        title={a}
        facts={facts}
        playHref={hasEpisodes ? `/watch/anime/${a.id}/${p?.episode ?? 1}` : null}
        playLabel={p?.episode ? `Continue episode ${p.episode}` : "Play episode 1"}
        inList={library.inList}
        onListChange={library.setInList}
        trailer={a.trailer}
      />

      <Card icon={ListOrdered} title="Episodes">
        {a.nextEpisode && (
          <p className="mb-4 text-sm text-muted">
            Episode {a.nextEpisode.number} comes out {new Date(a.nextEpisode.airsAt).toLocaleString(undefined, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}.
          </p>
        )}
        {hasEpisodes && a.episodeList.length > 30 ? (
          <EpisodeGrid episodes={a.episodeList} hrefFor={(e) => `/watch/anime/${a.id}/${e.number}`} current={p?.episode} />
        ) : hasEpisodes ? (
          <EpisodeList episodes={a.episodeList} hrefFor={(e) => `/watch/anime/${a.id}/${e.number}`} current={p?.episode} />
        ) : (
          <EmptyState icon={ListOrdered} title="No episodes out yet" message="Come back once the first episode has aired." />
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card icon={Users} title="Characters" className="lg:col-span-2">
          <CastList cast={a.cast} />
        </Card>
        <Card icon={Info} title="Details">
          <FactList
            facts={[
              { label: "Status", value: STATUS[a.status] ?? a.status },
              { label: "Season", value: a.season },
              { label: "Format", value: a.format?.replace(/_/g, " ") },
              { label: "Episodes", value: a.totalEpisodes ? String(a.totalEpisodes) : a.status === "RELEASING" ? "Still airing" : null },
              { label: "Studio", value: a.studios.join(", ") },
            ]}
          />
        </Card>
      </div>
      {a.similar.length > 0 && <TitleRow title="If you liked this" items={a.similar} />}
    </div>
  );
}
