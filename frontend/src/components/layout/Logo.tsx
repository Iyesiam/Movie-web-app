import Link from "next/link";
import { Clapperboard } from "lucide-react";
import { cn } from "@/lib/cn";

export function LogoMark({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <span className={cn("inline-flex items-center justify-center rounded-full bg-brand text-on-brand", size === "lg" ? "size-12" : "size-9")}>
      <Clapperboard className={size === "lg" ? "size-5" : "size-4"} aria-hidden />
    </span>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex shrink-0 items-center gap-2.5 rounded-full pr-2" aria-label="MovieNest home">
      <LogoMark />
      <span className="text-lg font-semibold tracking-tight text-ink">
        Movie<span className="text-brand">Nest</span>
      </span>
    </Link>
  );
}
