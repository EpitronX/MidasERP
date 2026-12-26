import type { Metadata } from "next";
import { cookies } from "next/headers";
import BarreNavigation from "@/components/barre-navigation";
import SuiviErreursClient from "@/components/suivi-erreurs-client";
import { verifierJetonSession } from "@/lib/auth";
import "./globals.css";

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

  return (
    <html lang="fr">
      <body>
        {session && <BarreNavigation role={session.role} />}
        {session ? (
          <SuiviErreursClient>{children}</SuiviErreursClient>
        ) : (
          children
        )}
      </body>
    </html>
  );
}
