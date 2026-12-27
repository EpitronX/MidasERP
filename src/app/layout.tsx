import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import BarreNavigation from "@/components/barre-navigation";
import SuiviErreursClient from "@/components/suivi-erreurs-client";
import InstallateurPwa from "@/components/installateur-pwa";
import BandeauMaintenance from "@/components/bandeau-maintenance";
import BandeauImpersonation from "@/components/bandeau-impersonation";
import { verifierJetonSession, verifierJetonImpersonation } from "@/lib/auth";
import { db } from "@/db";
import { utilisateurs } from "@/db/schema-metier";
import { eq } from "drizzle-orm";
import "./globals.css";

export const metadata: Metadata = {
  title: "MIDAS ERP",
  description: "Plateforme de gestion pour associations de spectacle vivant",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/favicon-32.png", sizes: "32x32", type: "image/png" }],
    apple: [
      { url: "/icons/apple-touch-icon-light.png" },
      {
        url: "/icons/apple-touch-icon-dark.png",
        media: "(prefers-color-scheme: dark)",
      },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "MIDAS ERP",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1F2937",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(magasinCookies.get("session")?.value ?? "");
  const impersonation = verifierJetonImpersonation(
    magasinCookies.get("impersonation")?.value ?? "",
  );

  const utilisateurCible = impersonation
    ? (
        await db
          .select({ nom: utilisateurs.nom })
          .from(utilisateurs)
          .where(eq(utilisateurs.id, impersonation.utilisateurCibleId))
          .limit(1)
      )[0]
    : null;

  // Pendant une usurpation, la navigation et les droits affichés sont ceux
  // de l'utilisateur usurpé (choix D5 du 27/12/2026) : c'est le but, voir
  // réellement sa session.
  const roleAffiche = impersonation?.role ?? session?.role;

  return (
    <html lang="fr">
      <body>
        {session && roleAffiche && <BarreNavigation role={roleAffiche} />}
        {impersonation && utilisateurCible && (
          <BandeauImpersonation nomUtilisateurCible={utilisateurCible.nom} />
        )}
        {session && <BandeauMaintenance />}
        {session && <InstallateurPwa />}
        {session ? (
          <SuiviErreursClient>{children}</SuiviErreursClient>
        ) : (
          children
        )}
      </body>
    </html>
  );
}
