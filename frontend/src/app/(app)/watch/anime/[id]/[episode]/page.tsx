"use client";

import { use } from "react";
import { WatchView } from "@/components/player/WatchView";

export default function WatchAnime({ params }: { params: Promise<{ id: string; episode: string }> }) {
  const { id, episode } = use(params);
  return <WatchView key={`${id}-${episode}`} kind="anime" id={Number(id)} episode={Number(episode)} />;
}
