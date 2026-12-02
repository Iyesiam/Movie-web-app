"use client";

import { use, useEffect } from "react";
import { notFound } from "next/navigation";
import { CalendarDays, Clock, Info, MonitorPlay, Users } from "lucide-react";
import { useApi } from "@/lib/useApi";
import type { MovieDetails } from "@/lib/types";
import { runtime } from "@/lib/titles";
import { Card, CastList, DetailHero, FactList, WhereToWatch } from "@/components/titles/DetailParts";
import { HomeReleaseNote } from "@/components/titles/HomeRelease";
import { TitleRow } from "@/components/titles/TitleRow";
import { useTitleState } from "@/components/titles/useTitleState";
import { DetailSkeleton } from "@/components/ui/Skeleton";
import { LoadError } from "@/components/ui/States";

export default function MoviePage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number(use(params).id);
  const movie = useApi<MovieDetails>(Number.isInteger(id) && id > 0 ? `/catalog/movie/${id}` : null);
  const library = useTitleState("movie", id);

  useEffect(() => {
    if (movie.data) document.title = `${movie.data.title} · MovieNest`;
  }, [movie.data]);

  if (!Number.isInteger(id) || id <= 0 || movie.status === 404) notFound();
  if (movie.loading || (!movie.data && !movie.error)) return <DetailSkeleton />;
  if (movie.error || !movie.data) return <LoadError message={movie.error ?? "Nothing came back."} onRetry={movie.reload} />;

  const m = movie.data;
  const facts = [m.year && { icon: CalendarDays, text: String(m.year) }, runtime(m.runtime) && { icon: Clock, text: runtime(m.runtime)! }].filter(Boolean) as { icon: typeof Clock; text: string }[];

  return (
    <div className="space-y-8">
      <DetailHero
        title={m}
        facts={facts}
        // only once it's out at home in HD: no cinema recordings
        playHref={m.home.available ? `/watch/movie/${m.id}` : null}
        playLabel={library.progress ? "Play again" : "Play"}
        inList={library.inList}
        onListChange={library.setInList}
        trailer={m.trailer}
        notice={!m.home.available && <HomeReleaseNote home={m.home} />}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card icon={Users} title="Cast" className="lg:col-span-2">
          <CastList cast={m.cast} />
        </Card>
        <div className="space-y-6">
          <Card icon={Info} title="Details">
            {m.tagline && <p className="mb-3 text-sm text-ink-2 italic">“{m.tagline}”</p>}
            <FactList
              facts={[
                { label: "Released", value: m.releaseDate ? new Date(m.releaseDate).toLocaleDateString(undefined, { dateStyle: "long" }) : null },
                { label: "Runtime", value: runtime(m.runtime) },
                { label: m.directors.length > 1 ? "Directors" : "Director", value: m.directors.join(", ") },
                { label: "Votes on TMDB", value: m.voteCount ? m.voteCount.toLocaleString() : null },
              ]}
            />
          </Card>
          <Card icon={MonitorPlay} title="Where to watch">
            <WhereToWatch providers={m.providers} />
          </Card>
        </div>
      </div>
      {m.similar.length > 0 && <TitleRow title="If you liked this" items={m.similar} />}
    </div>
  );
}
