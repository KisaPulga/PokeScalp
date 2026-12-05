import type { NextConfig } from "next";

// Photos des utilisateurs : liens signés vers le stockage Supabase du projet.
const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname : null;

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
      ...(supabaseHost
        ? [{ protocol: "https" as const, hostname: supabaseHost, pathname: "/storage/v1/object/sign/photos/**" }]
        : []),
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
