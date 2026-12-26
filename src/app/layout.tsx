import type { Metadata } from "next";
import { cookies } from "next/headers";
import BarreNavigation from "@/components/barre-navigation";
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
  const connecte = Boolean(magasinCookies.get("session")?.value);

  return (
    <html lang="fr">
      <body>
        {connecte && <BarreNavigation />}
        {children}
      </body>
    </html>
  );
}
