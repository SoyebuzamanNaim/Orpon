import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Orpon — Share resources. Build partnerships.",
    short_name: "Orpon",
    description:
      "Coordinate resources and community partnerships. Synthetic demonstration only.",
    start_url: "/explore",
    scope: "/",
    display: "standalone",
    background_color: "#faf8f1",
    theme_color: "#174c38",
    lang: "en",
    icons: [
      {
        src: "/icons/orpon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/orpon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/orpon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
