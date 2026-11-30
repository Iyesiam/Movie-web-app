"use client";

import { use } from "react";
import { WatchView } from "@/components/player/WatchView";

export default function WatchEpisode({ params }: { params: Promise<{ id: string; season: string; episode: string }> }) {
  const { id, season, episode } = use(params);
  return <WatchView key={`${id}-${season}-${episode}`} kind="tv" id={Number(id)} season={Number(season)} episode={Number(episode)} />;
}
