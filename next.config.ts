import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Trips became Events (Dec 17); old links and bookmarks still land.
  async redirects() {
    return [
      { source: "/trips", destination: "/events", permanent: true },
      { source: "/trips/:id", destination: "/events/:id", permanent: true },
      { source: "/review", destination: "/transactions", permanent: false },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
