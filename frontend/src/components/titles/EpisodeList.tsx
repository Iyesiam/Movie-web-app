"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Eye, Layers, Play } from "lucide-react";
import type { Episode } from "@/lib/types";
import { cn } from "@/lib/cn";
import { runtime } from "@/lib/titles";
import { Badge, Chip } from "@/components/ui/Chip";
import { IconCircle } from "@/components/ui/IconCircle";

/** Episodes as rows with their picture; the one you are on is marked. */
export function EpisodeList({ episodes, hrefFor, current }: { episodes: Episode[]; hrefFor: (e: Episode) => string; current?: number | null }) {
  return (
    <ol className="mn-stagger grid gap-3 md:grid-cols-2">
      {episodes.map((e) => {
        const here = current === e.number;
        return (
          <li key={e.number}>
            <Link
              href={hrefFor(e)}
              className={cn("group flex gap-3 rounded-panel p-2 transition-colors hover:bg-subtle", here && "bg-brand-soft hover:bg-brand-soft")}
            >
              <span className="relative aspect-video w-36 shrink-0 overflow-hidden rounded-xl bg-subtle sm:w-44">
                {e.still ? (
                  <Image src={e.still} alt="" fill sizes="176px" className="object-cover" />
                ) : (
                  <span className="flex h-full items-center justify-center text-2xl font-semibold text-faint">{e.number}</span>
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity group-hover:opacity-100">
                  <IconCircle icon={Play} size="xl" className="bg-brand text-on-brand" />
                </span>
              </span>
              <span className="min-w-0 py-1">
                <span className="block text-xs font-semibold text-muted">
                  Episode {e.number}
                  {e.runtime ? ` · ${runtime(e.runtime)}` : ""}
                </span>
                <span className="mt-0.5 line-clamp-1 block font-semibold text-ink">{e.name}</span>
                {e.overview && <span className="mt-1 line-clamp-2 block text-xs leading-relaxed text-muted">{e.overview}</span>}
                {here && (
                  <Badge icon={Eye} tone="brand" className="mt-2">
                    Watching
                  </Badge>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Long-running shows (One Piece has over a thousand episodes): numbered tiles in
 * blocks of 100, opening on the block you are in. Names show on hover where known.
 */
export function EpisodeGrid({ episodes, hrefFor, current }: { episodes: Episode[]; hrefFor: (e: Episode) => string; current?: number | null }) {
  const BLOCK = 100;
  const blocks = Math.ceil(episodes.length / BLOCK);
  const [block, setBlock] = useState(() => (current ? Math.min(Math.floor((current - 1) / BLOCK), blocks - 1) : 0));
  const shown = episodes.slice(block * BLOCK, (block + 1) * BLOCK);

  return (
    <div>
      {blocks > 1 && (
        <div className="mn-row -mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
          {Array.from({ length: blocks }, (_, i) => (
            <Chip key={i} icon={Layers} active={i === block} onClick={() => setBlock(i)}>
              {i * BLOCK + 1}–{Math.min((i + 1) * BLOCK, episodes.length)}
            </Chip>
          ))}
        </div>
      )}
      <ol className="grid grid-cols-[repeat(auto-fill,minmax(3.75rem,1fr))] gap-2">
        {shown.map((e) => (
          <li key={e.number}>
            <Link
              href={hrefFor(e)}
              title={/^Episode \d+$/.test(e.name) ? undefined : e.name}
              aria-label={`Episode ${e.number}${/^Episode \d+$/.test(e.name) ? "" : `: ${e.name}`}${current === e.number ? " (watching)" : ""}`}
              className={cn(
                "flex h-11 items-center justify-center rounded-xl text-sm font-semibold tabular-nums transition-[background-color,transform] active:scale-95",
                current === e.number ? "bg-brand text-on-brand" : "bg-subtle text-ink-2 hover:bg-brand-soft hover:text-brand-strong",
              )}
            >
              {e.number}
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
