import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { APPEARANCE_SCRIPT } from "@/lib/appearance";
import "./globals.css";

const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans", display: "swap" });

export const metadata: Metadata = {
  title: { default: "MovieNest", template: "%s · MovieNest" },
  description: "Movies, series and anime: find something to watch, keep your list, pick up where you left off.",
  // personal and local: never in search engines
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0e0c10" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The script below sets data-theme and data-accent before React hydrates
    <html lang="en" className={dmSans.variable} data-theme="dark" data-accent="crimson" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_SCRIPT }} />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
