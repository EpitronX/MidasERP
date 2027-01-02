import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import BarreNavigation from "@/components/barre-navigation";
import SuiviErreursClient from "@/components/suivi-erreurs-client";
import InstallateurPwa from "@/components/installateur-pwa";
import { verifierJetonSession } from "@/lib/auth";
import { db } from "@/db";
import { preferencesAffichage } from "@/db/schema-metier";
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

  let classesAccessibilite = "";
  if (session) {
    const [prefs] = await db
      .select()
      .from(preferencesAffichage)
      .where(eq(preferencesAffichage.utilisateurId, session.userId));
    classesAccessibilite = [
      prefs?.policeDyslexie && "a11y-dyslexie",
      prefs?.paletteDaltonisme && "a11y-daltonisme",
    ]
      .filter(Boolean)
      .join(" ");
  }

  return (
    <html lang="fr">
      <body className={classesAccessibilite || undefined}>
        {session && <BarreNavigation role={session.role} />}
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
