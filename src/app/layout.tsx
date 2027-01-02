import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import BarreNavigation from "@/components/barre-navigation";
import SuiviErreursClient from "@/components/suivi-erreurs-client";
import SuiviUxClient from "@/components/suivi-ux-client";
import InstallateurPwa from "@/components/installateur-pwa";
import BoutonFeedback from "@/components/bouton-feedback";
import BanniereConsentementSuivi from "@/components/banniere-consentement-suivi";
import { verifierJetonSession } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "MIDAS ERP",
  description: "Plateforme de gestion pour associations de spectacle vivant",
  colorScheme: "dark light",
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
  // PG-01 (V4.5-B) : meta OpenGraph/Twitter — icône trackée (fallback sûr, logo binaire absent).
  // TODO: Remplacer par /brand/logo-midas-vert.png dès dépôt du binaire public/brand/ (branding V4.5-B).
  // Limitation : OG recommande 1200x630 ; pas d'asset dédié disponible → backlog "OG image dédiée".
  openGraph: {
    title: "MIDAS ERP",
    description: "Plateforme de gestion pour associations de spectacle vivant",
    siteName: "MIDAS ERP",
    images: [
      {
        url: "/icons/icon-dark-512.png",
        alt: "MIDAS ERP",
        width: 512,
        height: 512,
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "MIDAS ERP",
    description: "Plateforme de gestion pour associations de spectacle vivant",
    images: ["/icons/icon-dark-512.png"],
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

  return (
    <html lang="fr" data-theme="dark">
      <body>
        <a href="#contenu" className="skip-link">
          Aller au contenu
        </a>
        {session && <BarreNavigation role={session.role} />}
        {session && (
          <SuiviUxClient userId={session.userId} role={session.role} />
        )}
        {session && <InstallateurPwa />}
        {session && <BoutonFeedback />}
        <div id="contenu" tabIndex={-1}>
          {session ? (
            <SuiviErreursClient>{children}</SuiviErreursClient>
          ) : (
            children
          )}
        </div>
        {/* Consentement au suivi UX (P1-C08) : monté hors condition de session
            pour couvrir aussi les pages publiques (/login, /vitrine*, /widget…).
            Le tracker reste gateé côté lib tant que le choix n'est pas exprimé. */}
        <BanniereConsentementSuivi />
      </body>
    </html>
  );
}
