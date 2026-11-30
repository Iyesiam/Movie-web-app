import { Suspense } from "react";
import { BrowsePage } from "@/components/titles/BrowsePage";
import { GridSkeleton } from "@/components/ui/Skeleton";

export default function Page() {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <BrowsePage kind="anime" intro="From the classics to this season's episodes." />
    </Suspense>
  );
}
