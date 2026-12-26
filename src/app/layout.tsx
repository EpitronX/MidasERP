import type { Metadata } from "next";
import { Bebas_Neue, Fraunces } from "next/font/google";
import { cookies } from "next/headers";
import BarreNavigation from "@/components/barre-navigation";
import SuiviErreursClient from "@/components/suivi-erreurs-client";
import { verifierJetonSession } from "@/lib/auth";
import { themeActuel } from "@/lib/theme";
import "./globals.css";

// Police d'affiche (D3 : titres distincts, corps de texte en system-ui) :
// utilisée uniquement via --font-affiche, jamais sur le texte courant.
const policeAffiche = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-affiche",
  display: "swap",
});

// Police d'affiche propre à la vitrine créative (D7) : un serif distinct
// (Fraunces), utilisé uniquement via --police-affiche dans le scope
// body:has(main.vitrine--creatif), jamais sur le reste de l'application.
const policeAfficheCreatif = Fraunces({
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-affiche-creatif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MIDAS ERP",
  description: "Plateforme de gestion pour associations de spectacle vivant",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(magasinCookies.get("session")?.value ?? "");
  const theme = await themeActuel();

  return (
    <html lang="fr" data-theme={theme} className={`${policeAffiche.variable} ${policeAfficheCreatif.variable}`}>
      <body>
        {session && <BarreNavigation role={session.role} theme={theme} />}
        {session ? (
          <SuiviErreursClient>{children}</SuiviErreursClient>
        ) : (
          children
        )}
      </body>
    </html>
  );
}
