"use client";

import { useEffect } from "react";
import type { LucideIcon } from "lucide-react";
import { X } from "lucide-react";
import { Button } from "./Button";
import { IconCircle } from "./IconCircle";

/** Asks before something that can't be undone. Escape or a click outside cancels. */
export function Confirm({
  icon,
  title,
  message,
  confirmLabel,
  busy = false,
  onConfirm,
  onCancel,
}: {
  icon: LucideIcon;
  title: string;
  message: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !busy && onCancel();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [busy, onCancel]);

  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" className="fixed inset-0 z-50 flex animate-fade items-center justify-center bg-scrim p-4" onClick={() => !busy && onCancel()}>
      <div className="w-full max-w-md animate-pop rounded-card bg-surface p-6 shadow-pop" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <IconCircle icon={icon} size="xl" tone="danger" />
          <div className="flex-1">
            <h2 id="confirm-title" className="text-lg font-semibold tracking-tight text-ink">
              {title}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">{message}</p>
          </div>
          <button type="button" onClick={onCancel} disabled={busy} aria-label="Close" className="rounded-full">
            <IconCircle icon={X} size="md" />
          </button>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button icon={icon} busy={busy} onClick={onConfirm} className="bg-danger text-white hover:bg-danger/90">
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
