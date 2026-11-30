import type { NextConfig } from "next";

const API_URL = process.env.API_URL || "http://localhost:5080";

const nextConfig: NextConfig = {
  // The browser only ever talks to this origin. /api/* is forwarded to the
  // backend, so the session cookie is first-party and no CORS is involved.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/:path*` }];
  },
  images: {
    // posters come already sized from TMDB and AniList: no resizing here
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "image.tmdb.org" },
      { protocol: "https", hostname: "s4.anilist.co" },
      { protocol: "https", hostname: "img.anili.st" },
      { protocol: "https", hostname: "img1.ak.crunchyroll.com" },
    ],
  },
  devIndicators: false,
  poweredByHeader: false,
};

export default nextConfig;
