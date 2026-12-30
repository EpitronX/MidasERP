import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifierJetonSession } from "@/lib/auth";
import ModerationModules from "./moderation-modules";

export const dynamic = "force-dynamic";

// Page interne (administrateur) : file de modération des soumissions de
// modules et des signalements, pour le store.midaserp. La barre de
// navigation masque déjà le lien pour les autres rôles (MATRICE dans
// src/lib/autorisation.ts : table `modules` = administrateur seul), mais
// on vérifie aussi ici, en défense en profondeur, qu'un accès direct à
// l'URL reste bloqué.
export default async function ModulesPage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || session.role !== "administrateur") {
    redirect("/");
  }

  return (
    <main>
      <h1>Store de modules — modération</h1>
      <ModerationModules />
    </main>
  );
}
