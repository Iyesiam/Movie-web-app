import { Suspense } from "react";
import { BrowsePage } from "@/components/titles/BrowsePage";
import { GridSkeleton } from "@/components/ui/Skeleton";

export default function Page() {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <BrowsePage kind="tv" intro="Shows to binge, season by season." />
    </Suspense>
  );
}
