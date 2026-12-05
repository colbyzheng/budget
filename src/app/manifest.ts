import type { MetadataRoute } from "next";

// Makes the app installable. The home-screen icon opens straight into the Add panel (Colby, Dec 4).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Budget",
    short_name: "Budget",
    start_url: "/?add=1",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#18181b",
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png" }],
  };
}
