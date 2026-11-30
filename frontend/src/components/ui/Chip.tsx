import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { IconCircle } from "./IconCircle";

/** A filter choice: a pill with its icon in a circle; filled when chosen. */
export function Chip({ icon, active, onClick, children }: { icon: LucideIcon; active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full pr-3.5 pl-1.5 text-sm font-medium transition-[background-color,transform] active:scale-[0.97]",
        active ? "bg-ink text-on-ink" : "bg-surface text-ink-2 shadow-card hover:bg-subtle",
      )}
    >
      <IconCircle icon={icon} size="sm" tone={active ? "inherit" : "subtle"} />
      {children}
    </button>
  );
}

/** A small label on a card or a header: an icon in a circle and a few words. */
const BADGE_TONES = {
  subtle: "bg-subtle text-ink-2",
  glass: "bg-black/45 text-white backdrop-blur-md",
  brand: "bg-brand-soft text-brand-strong",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
} as const;

export function Badge({ icon, children, tone = "subtle", className }: { icon: LucideIcon; children: React.ReactNode; tone?: keyof typeof BADGE_TONES; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1 rounded-full pr-2.5 pl-1 text-xs font-semibold",
        BADGE_TONES[tone],
        className,
      )}
    >
      <IconCircle icon={icon} size="xs" tone="inherit" />
      {children}
    </span>
  );
}
