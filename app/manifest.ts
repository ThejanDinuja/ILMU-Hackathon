import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FreshKeep — Smart Food Waste Tracker",
    short_name: "FreshKeep",
    description:
      "Track kitchen expiry dates, rescue soon-to-expire ingredients with AI recipes, and cut food waste.",
    start_url: "/",
    display: "standalone",
    background_color: "#fafafa",
    theme_color: "#059669",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}