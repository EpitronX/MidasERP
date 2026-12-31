import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import FinancementForm from "../financement-form";

export const dynamic = "force-dynamic";

export default async function NouveauFinancementPage() {
  // Garde de rôle (défense en profondeur, même principe que /documents) :
  // création d'un financement = droit `ecriture` sur `financements`. Placée
  // AVANT toute requête : le formulaire n'est jamais rendu sans droit.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "financements", "ecriture")
  ) {
    redirect("/");
  }

  return (
    <main>
      <h1>Nouveau financement</h1>
      <FinancementForm />
    </main>
  );
}
