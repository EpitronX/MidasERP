import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import MouvementForm from "../mouvement-form";

export const dynamic = "force-dynamic";

export default async function NouveauMouvementPage() {
  // Garde de rôle (défense en profondeur, même principe que /documents) :
  // création d'un mouvement = droit `ecriture` sur `mouvements`. Placée
  // AVANT toute requête : le formulaire n'est jamais rendu sans droit.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "mouvements", "ecriture")) {
    redirect("/");
  }

  return (
    <main>
      <h1>Nouveau mouvement</h1>
      <MouvementForm />
    </main>
  );
}
