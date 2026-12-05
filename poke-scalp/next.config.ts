import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  // Logos des extensions et photos des cartes (TCGdex), photos des produits scellés (TCGplayer),
  // affichés sans passer par l'optimiseur d'images.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "assets.tcgdex.net", pathname: "/**" },
      { protocol: "https", hostname: "tcgplayer-cdn.tcgplayer.com", pathname: "/product/**" },
    ],
  },
  partialPrefetching: true,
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
