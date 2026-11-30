import { Lock } from "lucide-react";
import { cn } from "@/lib/cn";

/** A switch: green on, grey off, a lock when it can't be changed. */
export function Toggle({ checked, onChange, label, description, disabled = false }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string; disabled?: boolean }) {
  return (
    <label className={cn("flex items-center justify-between gap-4", disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer")}>
      <span>
        <span className="block text-sm font-medium text-ink">{label}</span>
        {description && <span className="block text-xs text-muted">{description}</span>}
      </span>
      <span className="relative inline-flex shrink-0">
        <input type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span className={cn("h-7 w-12 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-focus-visible:ring-offset-2", checked ? "bg-success" : "bg-line")} />
        <span className={cn("absolute top-1 left-1 flex size-5 items-center justify-center rounded-full bg-white shadow transition-transform", checked && "translate-x-5")}>
          {disabled && <Lock className="size-3 text-muted" aria-hidden />}
        </span>
      </span>
    </label>
  );
}
