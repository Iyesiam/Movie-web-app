"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { Title } from "@/lib/types";
import { IconCircle } from "@/components/ui/IconCircle";
import { TitleCard } from "./TitleCard";

/** A titled row of posters that scrolls sideways, with arrows on wide screens. */
export function TitleRow({ title, items, href, showKind = false }: { title: string; items: Title[]; href?: string | null; showKind?: boolean }) {
  const scroller = useRef<HTMLDivElement>(null);
  const scroll = (dir: 1 | -1) => scroller.current?.scrollBy({ left: dir * scroller.current.clientWidth * 0.85, behavior: "smooth" });

  return (
    <section className="animate-rise">
      <div className="mb-3 flex items-center gap-2">
        <h2 className="text-xl font-semibold tracking-tight text-ink">{title}</h2>
        {href && (
          <Link href={href} className="ml-1 flex items-center gap-1 rounded-full py-1 pr-1 pl-2.5 text-sm font-medium text-muted hover:bg-subtle hover:text-ink">
            See all
            <IconCircle icon={ArrowRight} size="sm" tone="subtle" />
          </Link>
        )}
        <div className="ml-auto hidden gap-1.5 md:flex">
          <button type="button" onClick={() => scroll(-1)} aria-label={`Scroll ${title} back`} className="rounded-full transition-transform active:scale-95">
            <IconCircle icon={ChevronLeft} size="lg" tone="surface" />
          </button>
          <button type="button" onClick={() => scroll(1)} aria-label={`Scroll ${title} on`} className="rounded-full transition-transform active:scale-95">
            <IconCircle icon={ChevronRight} size="lg" tone="surface" />
          </button>
        </div>
      </div>
      <div ref={scroller} className="mn-row -mx-3 flex scroll-px-3 gap-4 overflow-x-auto px-3 pb-2 sm:-mx-5 sm:scroll-px-5 sm:px-5">
        {items.map((t) => (
          <div key={`${t.kind}-${t.id}`} className="w-36 shrink-0 sm:w-44">
            <TitleCard title={t} showKind={showKind} />
          </div>
        ))}
      </div>
    </section>
  );
}
