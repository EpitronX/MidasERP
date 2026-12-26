import type { Metadata } from "next";
import { Bebas_Neue } from "next/font/google";
import { cookies } from "next/headers";
import BarreNavigation from "@/components/barre-navigation";
import { verifierJetonSession } from "@/lib/auth";
import "./globals.css";

// Police d'affiche (D3 : titres distincts, corps de texte en system-ui) :
// utilisée uniquement via --font-affiche, jamais sur le texte courant.
const policeAffiche = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-affiche",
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

  return (
    <html lang="fr" className={policeAffiche.variable}>
      <body>
        {session && <BarreNavigation role={session.role} />}
        {children}
      </body>
    </html>
  );
}
