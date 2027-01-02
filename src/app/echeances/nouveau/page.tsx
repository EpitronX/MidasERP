import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import EcheanceForm from "../echeance-form";

export const dynamic = "force-dynamic";

export default async function NouvelleEcheancePage() {
  // Garde de rôle (défense en profondeur, même principe que /documents) :
  // création d'une échéance = droit `ecriture` sur `echeances`. Placée
  // AVANT toute requête : le formulaire n'est jamais rendu sans droit.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "echeances", "ecriture")) {
    redirect("/");
  }

  return (
    <main>
      <h1>Nouvelle échéance</h1>
      <EcheanceForm />
    </main>
  );
}
