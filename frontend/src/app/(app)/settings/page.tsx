"use client";

import { useEffect } from "react";
import { Check, KeyRound, Monitor, Moon, Palette, Sun, UserRound } from "lucide-react";
import { ACCENTS } from "@/lib/appearance";
import type { Mode } from "@/lib/appearance";
import { cn } from "@/lib/cn";
import { useTheme } from "@/components/theme/ThemeProvider";
import { useSession } from "@/components/layout/AuthProvider";
import { Card, FactList } from "@/components/titles/DetailParts";
import { Household } from "@/components/settings/Household";
import { Chip } from "@/components/ui/Chip";
import { Badge } from "@/components/ui/Chip";

const MODES: { id: Mode; label: string; icon: typeof Sun }[] = [
  { id: "dark", label: "Dark", icon: Moon },
  { id: "light", label: "Light", icon: Sun },
  { id: "system", label: "Like my Mac", icon: Monitor },
];

export default function SettingsPage() {
  const theme = useTheme();
  const { user, tmdbConfigured } = useSession();

  useEffect(() => {
    document.title = "Settings · MovieNest";
  }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="animate-rise">
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Settings</h1>
        <p className="mt-1 text-[15px] text-muted">How MovieNest looks on this device, and who can use it.</p>
      </header>

      <Card icon={Palette} title="Appearance">
        <p className="mb-2 text-sm font-medium text-ink-2">Mode</p>
        <div className="flex flex-wrap gap-2">
          {MODES.map((m) => (
            <Chip key={m.id} icon={m.icon} active={theme.mode === m.id} onClick={() => theme.setMode(m.id)}>
              {m.label}
            </Chip>
          ))}
        </div>
        <p className="mt-6 mb-2 text-sm font-medium text-ink-2">Accent colour (the player uses it too)</p>
        <div className="flex flex-wrap gap-3">
          {ACCENTS.map((a) => (
            <button
              key={a.id}
              type="button"
              data-accent={a.id}
              onClick={() => theme.setAccent(a.id)}
              aria-pressed={theme.accent === a.id}
              className={cn("flex items-center gap-2 rounded-full py-1.5 pr-4 pl-1.5 text-sm font-medium transition-colors", theme.accent === a.id ? "bg-ink text-on-ink" : "bg-subtle text-ink-2 hover:bg-line")}
            >
              <span className="flex size-7 items-center justify-center rounded-full bg-brand text-on-brand">{theme.accent === a.id && <Check className="size-3.5" aria-hidden />}</span>
              {a.name}
            </button>
          ))}
        </div>
      </Card>

      {user.role === "owner" && <Household />}

      {user.role !== "guest" && (
      <Card icon={KeyRound} title="Sources">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-ink">Movies and series (TMDB)</span>
            {tmdbConfigured ? (
              <Badge icon={Check} tone="success">
                Connected
              </Badge>
            ) : (
              <Badge icon={KeyRound} tone="warning">
                Key missing
              </Badge>
            )}
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-ink">Anime (AniList)</span>
            <Badge icon={Check} tone="success">
              No key needed
            </Badge>
          </div>
          {!tmdbConfigured && (
            <p className="text-sm text-muted">
              Put your TMDB API Read Access Token after <code className="rounded bg-subtle px-1.5 py-0.5">TMDB_TOKEN=</code> in <code className="rounded bg-subtle px-1.5 py-0.5">backend/.env</code>, then restart the server.
            </p>
          )}
        </div>
      </Card>

      )}

      {user.role !== "guest" && (
        <Card icon={UserRound} title="Account">
          <FactList
            facts={[
              { label: "Name", value: user.fullName },
              { label: "Email", value: user.email },
              { label: "Role", value: user.role === "owner" ? "Owner (runs the household)" : "Household member" },
            ]}
          />
        </Card>
      )}
    </div>
  );
}
