"use client";

import { use } from "react";
import { WatchView } from "@/components/player/WatchView";

export default function WatchMovie({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <WatchView kind="movie" id={Number(id)} />;
}
