"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { savedFields } from "@/lib/titles";
import type { Title } from "@/lib/types";
import { Button } from "@/components/ui/Button";

/** Adds a title to My list, or takes it off. Shows the answer at once and goes back if the server says no. */
export function ListButton({ title, inList, onChange, variant = "glass", size = "lg" }: { title: Title; inList: boolean; onChange: (inList: boolean) => void; variant?: "glass" | "secondary"; size?: "md" | "lg" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setError(null);
    onChange(!inList);
    try {
      if (inList) await api(`/library/watchlist/${title.kind}/${title.id}`, { method: "DELETE" });
      else await api("/library/watchlist", { method: "POST", body: savedFields(title) });
    } catch (err) {
      onChange(inList);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col">
      <Button icon={inList ? Check : Plus} variant={variant} size={size} busy={busy} onClick={toggle} aria-pressed={inList}>
        {inList ? "On my list" : "My list"}
      </Button>
      {error && <span className="mt-1 text-xs text-danger">{error}</span>}
    </span>
  );
}
