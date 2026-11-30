import { KeyRound } from "lucide-react";
import { IconCircle } from "@/components/ui/IconCircle";

/** Shown until the TMDB key is in backend/.env: anime works, movies and series wait for it. */
export function TmdbNotice() {
  return (
    <div className="flex animate-rise flex-col gap-4 rounded-card bg-surface p-6 shadow-card sm:flex-row sm:items-center">
      <IconCircle icon={KeyRound} size="2xl" tone="warning" />
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-ink">Movies and series are waiting for your TMDB key</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          Anime works already. On themoviedb.org go to Settings → API, copy the <strong className="text-ink-2">API Read Access Token</strong>, put it after{" "}
          <code className="rounded bg-subtle px-1.5 py-0.5 text-ink-2">TMDB_TOKEN=</code> in <code className="rounded bg-subtle px-1.5 py-0.5 text-ink-2">backend/.env</code>, and restart the server.
        </p>
      </div>
    </div>
  );
}
