import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  // Logos et symboles des extensions (TCGdex), affichés sans passer par l'optimiseur d'images.
  images: {
    remotePatterns: [{ protocol: "https", hostname: "assets.tcgdex.net", pathname: "/**" }],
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
