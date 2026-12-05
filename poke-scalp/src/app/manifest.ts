import type { MetadataRoute } from "next";

// Application installable (« Sur l'écran d'accueil ») : nom, icônes et couleurs de l'app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PokeScalp",
    short_name: "PokeScalp",
    description: "Gestion de stock et d'opérations Pokémon (scalp et collection)",
    start_url: "/main",
    display: "standalone",
    background_color: "#0b0c11",
    theme_color: "#0b0c11",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
