import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { verifierJetonSession } from "@/lib/auth";
import ParametresOnglets from "./parametres-onglets";

export default async function ParametresLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(magasinCookies.get("session")?.value ?? "");

  // Écran réservé à l'administrateur : identité légale, fiscalité,
  // connecteurs de paiement et rôles de la structure.
  if (!session || session.role !== "administrateur") {
    redirect("/");
  }

  return (
    <main className="parametres">
      <h1>Paramètres</h1>
      <ParametresOnglets />
      <div className="parametres__contenu">{children}</div>
    </main>
  );
}
