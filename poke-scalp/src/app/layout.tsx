import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { SCRIPT_THEME } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PokeScalp",
  description: "Gestion de stock et d'opérations Pokémon (scalp et collection)",
  // Ajoutée à l'écran d'accueil de l'iPhone : s'ouvre en plein écran, comme une app (icône : app/apple-icon.png).
  appleWebApp: { capable: true, title: "PokeScalp", statusBarStyle: "black" },
};

export const viewport: Viewport = {
  // Le contenu va jusqu'au bord de l'écran : la barre d'onglets se cale au-dessus de la barre d'accueil de l'iPhone.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} dark h-full antialiased`}
      // Le script ci-dessous ajoute data-theme avant que React ne démarre.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_THEME }} />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
