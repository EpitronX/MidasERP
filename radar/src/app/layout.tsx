import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Radar des plateaux — réseau MIDAS",
  description:
    "Les dates de comedy clubs et plateaux d'Alsace, de Lorraine et alentours, sur une carte et une liste publiques.",
};

export default function RacineLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", color: "#1a1a1a" }}>
        {children}
      </body>
    </html>
  );
}
