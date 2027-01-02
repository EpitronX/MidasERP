import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import NouvelleCleForm from "./nouvelle-cle-form";

export const dynamic = "force-dynamic";

// Garde de rôle (défense en profondeur) : création d'une clé API = droit
// `ecriture` sur `clesApi` (administrateur seul, MATRICE
// src/lib/autorisation.ts). Placée AVANT tout rendu du formulaire.
export default async function NouvelleClePage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "clesApi", "ecriture")) {
    redirect("/");
  }

  return (
    <main>
      <h1>Nouvelle clé API</h1>
      <NouvelleCleForm />
    </main>
  );
}
