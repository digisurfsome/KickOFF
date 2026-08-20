// app/manifest.ts — PWA web app manifest. Install-to-home-screen only:
// no service worker, no offline caching, no push notifications in v1.
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kickoff",
    short_name: "Kickoff",
    description:
      "Turn a project intake into every document the build pipeline needs.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#2563eb",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
