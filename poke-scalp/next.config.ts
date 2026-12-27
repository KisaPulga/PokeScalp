import type { NextConfig } from "next";

// Photos des utilisateurs : liens signés vers le stockage Supabase du projet.
const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : null;
const supabaseHost = supabaseOrigin ? new URL(supabaseOrigin).hostname : null;

// En-têtes de sécurité de toutes les pages. Les scripts intégrés sont permis ('unsafe-inline') : Next.js en place dans
// les pages préparées à l'avance, où un code à usage unique (nonce) est impossible. Tout le reste est limité au site,
// aux deux catalogues de photos et au stockage Supabase.
const DEV = process.env.NODE_ENV === "development";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${DEV ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://assets.tcgdex.net https://tcgplayer-cdn.tcgplayer.com${supabaseOrigin ? ` ${supabaseOrigin}` : ""}`,
  "font-src 'self'",
  `connect-src 'self'${DEV ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const EN_TETES = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    // Vercel garde cette mémoire d'une mise en ligne à l'autre et ressortait l'ancien globals.css
    // (V1.13.0 : boutons sans fond, anciennes couleurs). Chaque mise en ligne repart donc de zéro.
    turbopackFileSystemCacheForBuild: false,
  },
  cacheComponents: true,
  // Pages personnelles gardées dans la mémoire du navigateur (jamais sur le serveur) : voir src/server/lectures.ts.
  // 5 minutes : le minimum pour que Next.js prépare une page entière avant le clic.
  cacheLife: { session: { stale: 300, revalidate: 300, expire: 3600 } },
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
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: EN_TETES }],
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
