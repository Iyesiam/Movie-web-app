import type { LucideIcon } from "lucide-react";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { IconCircle } from "./IconCircle";
import { Button } from "./Button";

/** Nothing to show yet, said in words, with the next step. */
export function EmptyState({ icon, title, message, action }: { icon: LucideIcon; title: string; message: string; action?: React.ReactNode }) {
  return (
    <div className="flex animate-rise flex-col items-center rounded-card bg-surface px-6 py-14 text-center shadow-card">
      <IconCircle icon={icon} size="2xl" tone="brand" />
      <h2 className="mt-5 text-xl font-semibold tracking-tight text-ink">{title}</h2>
      <p className="mt-2 max-w-md text-[15px] leading-relaxed text-muted">{message}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/** A part of the page that could not load, with a way to try again. */
export function LoadError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex animate-rise flex-col items-center rounded-card bg-surface px-6 py-12 text-center shadow-card">
      <IconCircle icon={TriangleAlert} size="2xl" tone="danger" />
      <h2 className="mt-5 text-xl font-semibold tracking-tight text-ink">This could not be loaded</h2>
      <p className="mt-2 max-w-md text-[15px] leading-relaxed text-muted">{message}</p>
      {onRetry && (
        <Button icon={RotateCcw} variant="secondary" className="mt-6" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
