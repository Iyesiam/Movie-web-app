import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { IconCircle } from "./IconCircle";

const VARIANTS = {
  primary: "bg-brand text-on-brand hover:bg-brand-hover",
  secondary: "border border-line bg-surface text-ink hover:bg-subtle",
  ghost: "text-ink-2 hover:bg-subtle",
  /** on top of a picture: frosted, light in both modes */
  glass: "bg-white/15 text-white backdrop-blur-md hover:bg-white/25",
} as const;

type Common = { icon?: LucideIcon; variant?: keyof typeof VARIANTS; busy?: boolean; className?: string; children: React.ReactNode; size?: "md" | "lg" };

function classes(variant: keyof typeof VARIANTS, size: "md" | "lg", icon: boolean, className?: string) {
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-[background-color,transform,opacity] active:scale-[0.97] disabled:opacity-50 disabled:active:scale-100",
    size === "lg" ? "h-12 text-[15px]" : "h-10 text-sm",
    icon ? (size === "lg" ? "pr-6 pl-2" : "pr-4 pl-1.5") : "px-5",
    VARIANTS[variant],
    className,
  );
}

/** The one button: a pill, its icon in a circle. */
export function Button({ icon, variant = "primary", busy = false, size = "md", className, children, ...rest }: Common & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children">) {
  return (
    <button type="button" {...rest} disabled={rest.disabled || busy} className={classes(variant, size, Boolean(icon), className)}>
      {icon && <IconCircle icon={icon} size={size === "lg" ? "lg" : "md"} tone="inherit" spinning={busy} />}
      {children}
    </button>
  );
}

export function ButtonLink({ href, icon, variant = "primary", size = "md", className, children }: Common & { href: string }) {
  return (
    <Link href={href} className={classes(variant, size, Boolean(icon), className)}>
      {icon && <IconCircle icon={icon} size={size === "lg" ? "lg" : "md"} tone="inherit" />}
      {children}
    </Link>
  );
}
