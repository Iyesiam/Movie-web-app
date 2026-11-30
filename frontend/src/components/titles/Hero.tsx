"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Info, Play, Star } from "lucide-react";
import type { Title } from "@/lib/types";
import { KIND_LABEL, titleHref } from "@/lib/titles";
import { cn } from "@/lib/cn";
import { ButtonLink } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Chip";
import { KIND_ICON } from "./TitleCard";

/** Where "Play" goes straight away: a movie plays, a series or anime starts at episode 1. */
export function playHref(t: { kind: Title["kind"]; id: number }) {
  return t.kind === "movie" ? `/watch/movie/${t.id}` : t.kind === "tv" ? `/watch/tv/${t.id}/1/1` : `/watch/anime/${t.id}/1`;
}

/**
 * The home page's big slides: a trending title's picture, its words, Play and
 * More info. Turns every 3 seconds for everyone, "Reduce motion" included (a
 * soft fade, like the gallery's home slides); waits while the tab is hidden.
 */
export function Hero({ slides }: { slides: Title[] }) {
  const [index, setIndex] = useState(0);

  // restarts after a dot is clicked, so the chosen slide gets its full 3 seconds
  useEffect(() => {
    if (slides.length < 2) return;
    const timer = setInterval(() => {
      if (!document.hidden) setIndex((i) => (i + 1) % slides.length);
    }, 3000);
    return () => clearInterval(timer);
  }, [slides.length, index]);

  if (slides.length === 0) return null;
  const t = slides[index];

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Trending now"
      className="mn-on-picture mn-keep-motion relative h-[62vh] min-h-[440px] overflow-hidden rounded-card bg-night"
    >
      {slides.map((s, i) => (
        <Image
          key={`${s.kind}-${s.id}`}
          src={s.backdrop!}
          alt=""
          fill
          priority={i === 0}
          sizes="100vw"
          className={cn("object-cover transition-opacity duration-700", i === index ? "opacity-100" : "opacity-0")}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

      <div key={index} className="absolute inset-x-0 bottom-0 max-w-2xl animate-rise p-6 sm:p-10">
        <div className="flex flex-wrap gap-2">
          <Badge icon={KIND_ICON[t.kind]} tone="glass">
            {KIND_LABEL[t.kind]}
          </Badge>
          {t.rating && (
            <Badge icon={Star} tone="glass">
              {t.rating.toFixed(1)}
            </Badge>
          )}
          {t.year && <span className="inline-flex h-7 items-center rounded-full bg-black/45 px-3 text-xs font-semibold text-white backdrop-blur-md">{t.year}</span>}
        </div>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-6xl">{t.title}</h1>
        <p className="mt-3 line-clamp-3 text-[15px] leading-relaxed text-white/80 sm:text-base">{t.overview}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <ButtonLink href={playHref(t)} icon={Play} size="lg">
            Play
          </ButtonLink>
          <ButtonLink href={titleHref(t)} icon={Info} variant="glass" size="lg">
            More info
          </ButtonLink>
        </div>
      </div>

      <div className="absolute right-6 bottom-6 hidden gap-1.5 sm:flex" role="tablist" aria-label="Choose a slide">
        {slides.map((s, i) => (
          <button
            key={`${s.kind}-${s.id}`}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={s.title}
            onClick={() => setIndex(i)}
            className={cn("h-1.5 rounded-full transition-all", i === index ? "w-8 bg-white" : "w-3 bg-white/40 hover:bg-white/70")}
          />
        ))}
      </div>
    </section>
  );
}
