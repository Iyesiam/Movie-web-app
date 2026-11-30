"use client";

import Image from "next/image";
import Link from "next/link";
import { Play, X } from "lucide-react";
import { api } from "@/lib/api";
import type { Progress } from "@/lib/types";
import { KIND_LABEL, episodeLabel } from "@/lib/titles";
import { IconCircle } from "@/components/ui/IconCircle";

export function resumeHref(p: Pick<Progress, "kind" | "id" | "season" | "episode">) {
  if (p.kind === "movie") return `/watch/movie/${p.id}`;
  if (p.kind === "tv") return `/watch/tv/${p.id}/${p.season ?? 1}/${p.episode ?? 1}`;
  return `/watch/anime/${p.id}/${p.episode ?? 1}`;
}

/** "Continue watching": wide cards that go straight back into the player, each with a way off the row. */
export function ContinueRow({ items, onHide }: { items: Progress[]; onHide: (p: Progress) => void }) {
  if (items.length === 0) return null;
  return (
    <section className="animate-rise">
      <h2 className="mb-3 text-xl font-semibold tracking-tight text-ink">Continue watching</h2>
      <div className="mn-row -mx-3 flex scroll-px-3 gap-4 overflow-x-auto px-3 pb-2 sm:-mx-5 sm:scroll-px-5 sm:px-5">
        {items.map((p) => {
          const where = episodeLabel(p.season, p.episode);
          const share = p.episode && p.episodeCount ? Math.min(p.episode / p.episodeCount, 1) : null;
          return (
            <div key={`${p.kind}-${p.id}`} className="group relative w-72 shrink-0 sm:w-80">
              <Link href={resumeHref(p)} className="mn-on-picture relative block aspect-video overflow-hidden rounded-[18px] bg-night shadow-card">
                {(p.backdrop || p.poster) && <Image src={(p.backdrop || p.poster)!} alt="" fill sizes="320px" className="object-cover opacity-80 transition-transform duration-500 group-hover:scale-[1.04]" />}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 scale-90 opacity-0 transition-all group-hover:scale-100 group-hover:opacity-100">
                  <IconCircle icon={Play} size="2xl" className="bg-brand text-on-brand" />
                </span>
                <span className="absolute inset-x-3 bottom-3">
                  <span className="block truncate font-semibold text-white">{p.title}</span>
                  <span className="block text-xs text-white/75">{where ?? KIND_LABEL[p.kind]}</span>
                  {share !== null && (
                    <span className="mt-2 block h-1 overflow-hidden rounded-full bg-white/25">
                      <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.max(share * 100, 3)}%` }} />
                    </span>
                  )}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  onHide(p);
                  api(`/library/progress/${p.kind}/${p.id}`, { method: "DELETE" }).catch(() => undefined);
                }}
                aria-label={`Take ${p.title} off Continue watching`}
                className="absolute top-2 right-2 rounded-full opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
              >
                <IconCircle icon={X} size="lg" className="bg-black/55 text-white backdrop-blur-md" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
