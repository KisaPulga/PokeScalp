import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PokeScalp",
  description: "Gestion de stock et d'opérations Pokémon (scalp et collection)",
  // Ajoutée à l'écran d'accueil de l'iPhone : s'ouvre en plein écran, comme une app (icône : app/apple-icon.png).
  appleWebApp: { capable: true, title: "PokeScalp", statusBarStyle: "black" },
};

export const viewport: Viewport = {
  themeColor: "#0b0c11",
  // Le contenu va jusqu'au bord de l'écran : la barre d'onglets se cale au-dessus de la barre d'accueil de l'iPhone.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
