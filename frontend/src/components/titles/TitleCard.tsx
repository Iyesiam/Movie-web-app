import Link from "next/link";
import Image from "next/image";
import { Film, Sparkles, Star, Tv } from "lucide-react";
import type { Title } from "@/lib/types";
import { KIND_LABEL, titleHref } from "@/lib/titles";
import { Badge } from "@/components/ui/Chip";
import { IconCircle } from "@/components/ui/IconCircle";

export const KIND_ICON = { movie: Film, tv: Tv, anime: Sparkles } as const;

/** A poster that leads to the title's page. */
export function TitleCard({ title: t, showKind = false, priority = false }: { title: Title; showKind?: boolean; priority?: boolean }) {
  return (
    <Link href={titleHref(t)} className="group block rounded-[18px] focus-visible:outline-offset-4">
      <div className="relative aspect-[2/3] overflow-hidden rounded-[18px] bg-subtle shadow-card">
        {t.poster ? (
          <Image
            src={t.poster}
            alt=""
            fill
            sizes="(min-width: 1280px) 16vw, (min-width: 768px) 22vw, 45vw"
            priority={priority}
            className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <IconCircle icon={KIND_ICON[t.kind]} size="2xl" />
          </div>
        )}
        <div className="absolute inset-x-2 top-2 flex justify-between gap-1">
          {t.rating ? (
            <Badge icon={Star} tone="glass">
              {t.rating.toFixed(1)}
            </Badge>
          ) : (
            <span />
          )}
          {showKind && (
            <Badge icon={KIND_ICON[t.kind]} tone="glass">
              {KIND_LABEL[t.kind]}
            </Badge>
          )}
        </div>
        <div className="absolute inset-0 rounded-[18px] ring-1 ring-black/5 ring-inset transition-colors group-hover:ring-2 group-hover:ring-brand" />
      </div>
      <p className="mt-2.5 line-clamp-1 text-sm font-semibold text-ink">{t.title}</p>
      <p className="text-xs text-muted">
        {[t.year, t.kind === "anime" && t.episodes ? `${t.episodes} episode${t.episodes === 1 ? "" : "s"}` : null].filter(Boolean).join(" · ") || KIND_LABEL[t.kind]}
      </p>
    </Link>
  );
}

export function TitleGrid({ items, showKind = false }: { items: Title[]; showKind?: boolean }) {
  return (
    <div className="mn-stagger grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {items.map((t, i) => (
        <TitleCard key={`${t.kind}-${t.id}`} title={t} showKind={showKind} priority={i < 6} />
      ))}
    </div>
  );
}
