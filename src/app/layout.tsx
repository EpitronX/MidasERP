import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "MIDAS ERP",
  description: "Plateforme de gestion pour associations de spectacle vivant",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
