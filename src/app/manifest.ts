import type { MetadataRoute } from "next";

/** Lets people install Meridian on their phone's home screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Meridian",
    short_name: "Meridian",
    description: "Leads, quotes and invoices for small businesses.",
    start_url: "/organizations",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#16130f",
    theme_color: "#16130f",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
