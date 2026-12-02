import { CalendarClock, Ticket } from "lucide-react";
import type { HomeRelease } from "@/lib/types";
import { IconCircle } from "@/components/ui/IconCircle";

const longDate = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });

/**
 * Why a film doesn't play yet. While it is only in cinemas, the copies going
 * round are camera recordings; the app waits for the home (digital) release,
 * when a proper full-HD copy exists.
 */
export function homeReleaseWords(home: HomeRelease) {
  const when = home.homeDate ? ` on ${longDate(home.homeDate)}` : "";
  if (home.inCinemas)
    return {
      icon: Ticket,
      title: "Still in cinemas",
      message: `For now only camera recordings from the cinema exist, so it doesn't play here. It comes in full HD with its home release${when || ", usually one to three months after the cinema"}.`,
    };
  const out = home.cinemaDate ?? home.homeDate;
  return {
    icon: CalendarClock,
    title: out ? `Out ${longDate(out)}` : "Not out yet",
    message: `It plays here once it's out at home in full HD${when}.`,
  };
}

/** Under the buttons on a film's page, over its picture. */
export function HomeReleaseNote({ home }: { home: HomeRelease }) {
  const w = homeReleaseWords(home);
  return (
    <div className="mt-4 flex max-w-xl items-start gap-3 rounded-panel bg-black/45 p-3 pr-4 backdrop-blur-md">
      <IconCircle icon={w.icon} size="lg" tone="warning" />
      <div>
        <p className="text-sm font-semibold text-white">{w.title}</p>
        <p className="mt-0.5 text-sm leading-relaxed text-white/75">{w.message}</p>
      </div>
    </div>
  );
}
