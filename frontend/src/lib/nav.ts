import { CalendarClock, Clapperboard, Film, House, LayoutDashboard, ListVideo, Sparkles, Tv } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; /** in the phone's tab bar */ tab: boolean; /** guests keep nothing, so no list or dashboard */ guests?: false };

export const NAV: NavItem[] = [
  { href: "/", label: "Home", icon: House, tab: true },
  { href: "/new", label: "New", icon: CalendarClock, tab: true },
  { href: "/movies", label: "Movies", icon: Film, tab: true },
  { href: "/series", label: "Series", icon: Tv, tab: true },
  { href: "/anime", label: "Anime", icon: Sparkles, tab: true },
  { href: "/my-list", label: "My list", icon: ListVideo, tab: false, guests: false },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, tab: false, guests: false },
];

/** Which nav item a page belongs to: a movie's page counts as Movies, and so on. */
export function activeHref(pathname: string): string {
  if (pathname === "/") return "/";
  if (pathname.startsWith("/movie") || pathname.startsWith("/watch/movie")) return "/movies";
  if (pathname.startsWith("/series") || pathname.startsWith("/watch/tv")) return "/series";
  if (pathname.startsWith("/anime") || pathname.startsWith("/watch/anime")) return "/anime";
  if (pathname.startsWith("/people")) return "";
  return NAV.find((n) => n.href !== "/" && pathname.startsWith(n.href))?.href ?? "";
}

export const APP_ICON = Clapperboard;
