import { cn } from "@/lib/cn";

/*
 * Loading placeholders shaped like what is coming, so the page does not jump
 * when it arrives. One shimmer (.mn-skeleton) everywhere; screen readers hear
 * the label once.
 */

export function Bone({ className }: { className?: string }) {
  return <div className={cn("mn-skeleton rounded-full", className)} aria-hidden />;
}

function Busy({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-label={`${label}…`} className={cn("animate-fade", className)}>
      {children}
    </div>
  );
}

export function PosterBones() {
  return (
    <div>
      <div className="mn-skeleton aspect-[2/3] rounded-[18px]" />
      <Bone className="mt-3 h-4 w-3/4" />
      <Bone className="mt-2 h-3 w-1/3" />
    </div>
  );
}

export function RowSkeleton({ title = true }: { title?: boolean }) {
  return (
    <div>
      {title && <Bone className="mb-4 h-6 w-48" />}
      <div className="flex gap-4 overflow-hidden">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="w-36 shrink-0 sm:w-44">
            <PosterBones />
          </div>
        ))}
      </div>
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <Busy label="Loading what's on" className="space-y-10">
      <div className="mn-skeleton h-[62vh] min-h-[420px] rounded-card" />
      <RowSkeleton />
      <RowSkeleton />
    </Busy>
  );
}

export function GridSkeleton({ count = 18, label = "Loading titles" }: { count?: number; label?: string }) {
  return (
    <Busy label={label} className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {Array.from({ length: count }, (_, i) => (
        <PosterBones key={i} />
      ))}
    </Busy>
  );
}

export function DetailSkeleton() {
  return (
    <Busy label="Loading the title" className="space-y-8">
      <div className="mn-skeleton h-[52vh] min-h-[380px] rounded-card" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 rounded-card bg-surface p-6 shadow-card lg:col-span-2">
          <Bone className="h-5 w-40" />
          <Bone className="h-4 w-full" />
          <Bone className="h-4 w-full" />
          <Bone className="h-4 w-2/3" />
        </div>
        <div className="space-y-3 rounded-card bg-surface p-6 shadow-card">
          <Bone className="h-5 w-32" />
          <Bone className="h-10 w-full" />
          <Bone className="h-10 w-full" />
        </div>
      </div>
      <RowSkeleton />
    </Busy>
  );
}

export function PlayerSkeleton() {
  return (
    <Busy label="Loading the player" className="space-y-5">
      <div className="mn-skeleton aspect-video w-full rounded-card" />
      <Bone className="h-6 w-64" />
      <Bone className="h-4 w-40" />
    </Busy>
  );
}

/** Wide trailer cards: a 16:9 picture and two lines. */
export function TrailerSkeleton({ count = 8 }: { count?: number }) {
  return (
    <Busy label="Finding trailers" className="space-y-4">
      <Bone className="h-7 w-44" />
      <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {Array.from({ length: count }, (_, i) => (
          <div key={i}>
            <div className="mn-skeleton aspect-video rounded-[18px]" />
            <Bone className="mt-3 h-4 w-2/3" />
            <Bone className="mt-2 h-3 w-1/3" />
          </div>
        ))}
      </div>
    </Busy>
  );
}

export function DashboardSkeleton() {
  return (
    <Busy label="Loading your numbers" className="grid gap-4 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="mn-skeleton h-32 rounded-card" />
      ))}
      <div className="mn-skeleton h-80 rounded-card lg:col-span-3" />
      <div className="mn-skeleton h-80 rounded-card" />
    </Busy>
  );
}
