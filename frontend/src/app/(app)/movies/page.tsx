import { Suspense } from "react";
import { BrowsePage } from "@/components/titles/BrowsePage";
import { GridSkeleton } from "@/components/ui/Skeleton";

export default function Page() {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <BrowsePage kind="movie" intro="Films from every year, filtered your way." />
    </Suspense>
  );
}
