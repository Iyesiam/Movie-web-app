"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import type { Home, Progress } from "@/lib/types";
import { Hero } from "@/components/titles/Hero";
import { TitleRow } from "@/components/titles/TitleRow";
import { ContinueRow } from "@/components/titles/ContinueRow";
import { TmdbNotice } from "@/components/titles/TmdbNotice";
import { HomeSkeleton } from "@/components/ui/Skeleton";
import { LoadError } from "@/components/ui/States";

export default function HomePage() {
  const home = useApi<Home>("/catalog/home");
  const [progress, setProgress] = useState<Progress[]>([]);

  useEffect(() => {
    document.title = "MovieNest";
    api<{ items: Progress[] }>("/library/progress")
      .then((r) => setProgress(r.items))
      .catch(() => undefined);
  }, []);

  if (home.loading) return <HomeSkeleton />;
  if (home.error || !home.data) return <LoadError message={home.error ?? "Nothing came back."} onRetry={home.reload} />;

  const { hero, rows, tmdbConfigured } = home.data;
  return (
    <div className="space-y-10">
      <Hero slides={hero} />
      {!tmdbConfigured && <TmdbNotice />}
      <ContinueRow items={progress} onHide={(p) => setProgress((list) => list.filter((x) => !(x.kind === p.kind && x.id === p.id)))} />
      {rows.map((row) => (
        <TitleRow key={row.key} title={row.title} items={row.items} href={row.href} showKind={row.key === "trending"} />
      ))}
    </div>
  );
}
