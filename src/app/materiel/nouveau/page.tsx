import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import MaterielForm from "../materiel-form";

export const dynamic = "force-dynamic";

export default async function NouveauMaterielPage() {
  // Garde de rôle (défense en profondeur, même principe que /documents) :
  // création de matériel = droit `ecriture` sur `materiel`. Placée AVANT
  // toute requête : le formulaire n'est jamais rendu sans droit.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "materiel", "ecriture")) {
    redirect("/");
  }

  return (
    <main>
      <h1>Nouveau matériel</h1>
      <MaterielForm />
    </main>
  );
}
