import type { MetadataRoute } from "next";

// Makes the app installable. The home-screen icon opens straight into the Add panel (Colby, Dec 4).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Budget",
    short_name: "Budget",
    start_url: "/?add=1",
    display: "standalone",
    // The manifest can't follow the colour scheme, so the launch screen uses the dark canvas (--canvas, dark):
    // a navy flash reads fine before a light page, a white one glares before a dark page. The page's own
    // theme-color meta (layout.tsx) then tints per scheme.
    background_color: "#121a2e",
    theme_color: "#121a2e",
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png" }],
  };
}
